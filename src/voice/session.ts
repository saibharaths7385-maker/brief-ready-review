/**
 * Recording session controller.
 *
 * Owns the state machine for one dictation: idle → requesting permission →
 * listening ⇄ paused → stopped, with `cancel` throwing the audio away and
 * `restart` beginning a clean session. Everything the panel needs is derived
 * here rather than in React, so the lifecycle is testable without a DOM and the
 * same guarantees (text is never lost, mic tracks are always released, no
 * restart loop) hold wherever it is mounted.
 */
import { interpretSpeech, summariseInterpretations, type SpeechInterpretation } from './normalize';
import type {
  SpeechResult, TranscriptVersion, VoiceError, VoiceProvider, VoiceProviderId, VoiceStatus,
} from './types';

export type AppendMode = 'replace' | 'append';

export interface VoiceSessionOptions {
  provider: VoiceProvider;
  language: string;
  /** Where recognised text goes: overwrite the draft or add to it. */
  appendMode: AppendMode;
  /** Text already in the editor, used for append and for the confirmation. */
  existingText?: string;
  /** Asked before an append overwrites nothing; recorded for the UI. */
  confirmAppend?: (existing: string) => boolean;
  /** Clock injection so tests are deterministic. */
  now?: () => Date;
  /** Called whenever microphone ownership changes (true = held). */
  onMicrophoneChange?: (held: boolean) => void;
  /**
   * How long `stop()` waits for a provider's last final results before closing
   * the transcript. Real recognisers emit a final segment after `stop()`; if the
   * session closed immediately those words were lost. Bounded, never infinite.
   */
  settleTimeoutMs?: number;
}

/** Final-results window used when the caller does not specify one. */
export const DEFAULT_SETTLE_MS = 800;

/** Errors that mean recognition never really started. */
const STARTUP_FAILURES = new Set<VoiceError['code']>([
  'permission-denied', 'no-microphone', 'unsupported-browser', 'not-allowed', 'provider-unavailable',
]);

export interface VoiceSessionState {
  status: VoiceStatus;
  /** Recognised text for the current session (final segments only, joined). */
  transcript: string;
  /** Text still being refined by the provider. Never used for analysis. */
  interim: string;
  versions: TranscriptVersion[];
  error?: VoiceError;
  /** Seconds since the session started (excludes paused time). */
  durationSeconds: number;
  /** Provider confidence of the last final segment, when supplied. */
  confidence?: number;
  provider: VoiceProviderId;
  language: string;
}

const FINAL_JOIN = ' ';

function joinText(left: string, right: string): string {
  if (!left) return right.trim();
  if (!right) return left;
  return `${left.replace(/\s+$/, '')}${FINAL_JOIN}${right.replace(/^\s+/, '')}`;
}

export class VoiceSession {
  private state: VoiceSessionState;
  private options: VoiceSessionOptions;
  private startedAt = 0;
  private pausedAt = 0;
  private accumulatedMs = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private listeners: Array<(state: VoiceSessionState) => void> = [];
  private versionSeq = 0;
  private stopRequested = false;
  /** Raw words heard after the reviewer's last correction. */
  private postEditRaw = '';
  /** Resolver for the stop() settle window, set while stopping. */
  private settleResolve: (() => void) | null = null;
  /**
   * Attempt counter. `start()`, `resume()` and `stop()` are asynchronous, so a
   * cancel can land while a provider call is still in flight. Each of them
   * captures this number and refuses to publish anything once it has changed —
   * that is what stops a cancelled recording from flipping back to "Listening"
   * or "Stopped".
   */
  private generation = 0;

  constructor(options: VoiceSessionOptions) {
    this.options = options;
    this.wireProvider();
    this.state = {
      status: 'idle',
      transcript: '',
      interim: '',
      versions: [],
      durationSeconds: 0,
      provider: options.provider.id,
      language: options.language,
    };
  }

  getState(): VoiceSessionState {
    return { ...this.state, versions: [...this.state.versions] };
  }

  subscribe(listener: (state: VoiceSessionState) => void): () => void {
    this.listeners.push(listener);
    return () => { this.listeners = this.listeners.filter((l) => l !== listener); };
  }

  private publish(patch: Partial<VoiceSessionState>): void {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener(this.getState());
  }

  private wireProvider(): void {
    const { provider } = this.options;
    provider.onResult((result: SpeechResult) => this.handleResult(result));
    provider.onError((error: VoiceError) => this.handleError(error));
    provider.onEnd(() => this.handleEnd());
  }

  private now(): Date {
    return this.options.now ? this.options.now() : new Date();
  }

  private elapsedSeconds(): number {
    const running = this.state.status === 'listening' && this.startedAt
      ? this.now().getTime() - this.startedAt
      : 0;
    return Math.floor((this.accumulatedMs + running) / 1000);
  }

  private startTimer(): void {
    this.stopTimer();
    this.timer = setInterval(() => {
      this.publish({ durationSeconds: this.elapsedSeconds() });
    }, 1000);
  }

  private stopTimer(): void {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
  }

  /**
   * Begin (or continue) a recording.
   *
   * Continuing keeps text already recognised in this session: a reviewer who
   * says "stop, actually…" and resumes must not lose the first half of the
   * sentence. `restart()` is the way to start from nothing.
   */
  async start(): Promise<void> {
    if (this.state.status === 'listening' || this.state.status === 'requesting-permission') return;
    const generation = ++this.generation;
    this.publish({ status: 'requesting-permission', error: undefined, interim: '' });
    this.stopRequested = false;
    this.accumulatedMs = 0;
    this.startedAt = 0;
    this.options.onMicrophoneChange?.(true);
    const accepted = await this.options.provider.start({
      language: this.options.language,
      continuous: true,
      interimResults: true,
    });
    /* Cancelled, or failed, while the provider was starting: nothing to keep. */
    if (generation !== this.generation || this.state.status === 'error') {
      this.options.provider.abort();
      this.stopTimer();
      this.options.onMicrophoneChange?.(false);
      return;
    }
    if (accepted === false) {
      /* R4: recognition did not start, so the UI must not say "Listening". */
      this.stopTimer();
      this.options.onMicrophoneChange?.(false);
      this.publish({
        status: 'error',
        interim: '',
        error: this.state.error ?? {
          code: 'provider-unavailable',
          message: 'Speech recognition could not start. Type or paste the request instead, or try again.',
          recoverable: true,
        },
      });
      return;
    }
    this.startedAt = this.now().getTime();
    this.publish({ status: 'listening', durationSeconds: 0 });
    this.startTimer();
  }

  /** Freeze recognition but keep the microphone state that the provider owns. */
  pause(): void {
    if (this.state.status !== 'listening') return;
    this.accumulatedMs += this.now().getTime() - this.startedAt;
    this.startedAt = 0;
    this.options.provider.stop();
    this.stopTimer();
    this.publish({ status: 'paused', durationSeconds: Math.floor(this.accumulatedMs / 1000) });
  }

  /** Resume after a pause without discarding recognised text. */
  async resume(): Promise<void> {
    if (this.state.status !== 'paused') return;
    const generation = this.generation;
    const accepted = await this.options.provider.start({
      language: this.options.language,
      continuous: true,
      interimResults: true,
    });
    /* Cancelled (or failed) while resuming: the provider may have started, so
       it is aborted and the session is left exactly as the cancel left it. */
    if (generation !== this.generation || (this.state.status as VoiceStatus) === 'error') {
      this.options.provider.abort();
      this.options.onMicrophoneChange?.(false);
      return;
    }
    if (accepted === false) {
      this.options.onMicrophoneChange?.(false);
      this.publish({
        status: 'error',
        error: this.state.error ?? {
          code: 'provider-unavailable',
          message: 'Recording could not be resumed. The text you already have is kept.',
          recoverable: true,
        },
      });
      return;
    }
    this.startedAt = this.now().getTime();
    this.publish({ status: 'listening' });
    this.startTimer();
  }

  /**
   * Finish the recording and keep the transcript.
   *
   * R2: recognisers deliver their final segment *after* stop() is called, so the
   * session stays in `stopping` until the provider signals end or the settle
   * window expires — then it closes. Nothing heard before the window closes is
   * discarded.
   */
  async stop(): Promise<void> {
    if (this.state.status !== 'listening' && this.state.status !== 'paused') return;
    const generation = this.generation;
    this.stopRequested = true;
    if (this.state.status === 'listening' && this.startedAt) {
      this.accumulatedMs += this.now().getTime() - this.startedAt;
      this.startedAt = 0;
    }
    this.stopTimer();
    this.publish({ status: 'stopping' });
    const settleMs = this.options.settleTimeoutMs ?? DEFAULT_SETTLE_MS;
    const settled = new Promise<void>((resolve) => { this.settleResolve = resolve; });
    this.options.provider.stop();
    if (settleMs > 0) {
      await Promise.race([settled, new Promise<void>((resolve) => setTimeout(resolve, settleMs))]);
    }
    this.settleResolve = null;
    /* Cancelled while waiting for the last words: the session is already idle and
       must not be resurrected as "Stopped". */
    if (generation !== this.generation) return;
    this.options.onMicrophoneChange?.(false);
    this.finaliseVersion();
    this.publish({
      status: 'stopped',
      interim: '',
      durationSeconds: Math.floor(this.accumulatedMs / 1000),
    });
  }

  /** Discard the current recording: no version is created, no text is kept. */
  cancel(): void {
    /* Invalidate anything still awaiting the provider (start, resume, stop). */
    this.generation += 1;
    this.stopRequested = true;
    this.stopTimer();
    this.settleResolve?.();
    this.settleResolve = null;
    this.options.provider.abort();
    this.options.onMicrophoneChange?.(false);
    /* R3: everything this session produced is thrown away, including the
       version list — a cancelled attempt must never be recoverable through
       `approvedText()` or leak into the next recording. */
    this.postEditRaw = '';
    this.publish({ status: 'idle', transcript: '', interim: '', versions: [], error: undefined, durationSeconds: 0, confidence: undefined });
    this.accumulatedMs = 0;
    this.startedAt = 0;
  }

  /** Throw away the current attempt and start a clean one. */
  async restart(): Promise<void> {
    this.cancel();
    await this.start();
  }

  /**
   * Reviewer edits: never mutate the raw recognition, only `corrected`.
   * A version is created on first edit so a correction made *while* speaking is
   * not lost when the session stops.
   */
  editTranscript(corrected: string): void {
    const text = this.state.transcript.trim();
    if (!text && !corrected.trim()) return;
    const versions = [...this.state.versions];
    let latest = versions[versions.length - 1];
    if (!latest || latest.recognized.trim() !== text) {
      this.versionSeq += 1;
      latest = {
        id: `v${this.versionSeq}`,
        at: this.now().toISOString(),
        recognized: text,
        corrected: text,
        provider: this.options.provider.id,
        language: this.options.language,
        edited: false,
      };
      versions.push(latest);
    }
    const updated: TranscriptVersion = {
      ...latest,
      corrected,
      edited: corrected.trim() !== latest.recognized.trim(),
    };
    /* The reviewer is correcting the whole text as it now stands, so anything
       heard after the previous correction is folded into this one. */
    this.postEditRaw = '';
    delete updated.postEditRecognition;
    this.publish({
      versions: [...versions.slice(0, -1), updated],
      transcript: corrected,
    });
  }

  /** Create a new version when the reviewer resumes speaking after editing. */
  private finaliseVersion(): void {
    const text = this.state.transcript.trim();
    if (!text) return;
    const latest = this.state.versions[this.state.versions.length - 1];
    /* A version the reviewer has already corrected is never overwritten. */
    if (latest && latest.edited) return;
    if (latest && latest.recognized.trim() === text) return;
    this.versionSeq += 1;
    const version: TranscriptVersion = {
      id: `v${this.versionSeq}`,
      at: this.now().toISOString(),
      recognized: text,
      corrected: text,
      provider: this.options.provider.id,
      language: this.options.language,
      edited: false,
      ...(this.state.durationSeconds ? { durationSeconds: this.state.durationSeconds } : {}),
      ...(this.state.confidence !== undefined ? { confidence: this.state.confidence } : {}),
    };
    this.publish({ versions: [...this.state.versions, version] });
  }

  private handleResult(result: SpeechResult): void {
    /* R3: events from a cancelled or failed session are stale — dropping them is
       what stops a cancelled recording's words appearing in the next one. */
    if (this.state.status === 'idle' || this.state.status === 'error' || this.state.status === 'unsupported') return;
    const patch: Partial<VoiceSessionState> = {};
    if (result.interim) patch.interim = result.interim;
    if (result.final) {
      patch.transcript = joinText(this.state.transcript, result.final);
      patch.interim = '';
      if (result.confidence !== undefined) patch.confidence = result.confidence;
      /* R1: an edited version stays edited; the new words are appended verbatim
         and recorded separately instead of replacing the reviewer's work. */
      const versions = [...this.state.versions];
      const latest = versions[versions.length - 1];
      if (latest && latest.edited) {
        this.postEditRaw = joinText(this.postEditRaw, result.final);
        versions[versions.length - 1] = { ...latest, postEditRecognition: this.postEditRaw };
        patch.versions = versions;
      }
    }
    if (Object.keys(patch).length) this.publish(patch);
  }

  private handleError(error: VoiceError): void {
    /* R4: a startup failure (permission refused, no microphone, unsupported)
       arriving just after start() means recognition is NOT running, even though
       the provider accepted the call. Text already recognised is kept. */
    /* A failure that arrives before the provider has confirmed recognition
       cannot be a mid-sentence problem: nothing has been heard yet. Treating
       every such error as a startup failure is why a network or vendor error
       can no longer be followed by "Listening". */
    const startupFailure = this.state.status === 'requesting-permission'
      || (STARTUP_FAILURES.has(error.code)
        && (this.state.status === 'listening' || this.state.status === 'stopping'));
    const endsSession = !error.recoverable || startupFailure;
    this.publish({ error, ...(endsSession ? { status: 'error' as VoiceStatus } : {}) });
    if (endsSession) {
      this.stopTimer();
      this.settleResolve?.();
      this.settleResolve = null;
      this.options.onMicrophoneChange?.(false);
      this.finaliseVersion();
      this.publish({ status: 'error', interim: '' });
    }
  }

  private handleEnd(): void {
    if (this.stopRequested) {
      /* The provider finished delivering its last segment; stop() closes. */
      this.settleResolve?.();
      return;
    }
    if (this.state.status === 'listening') {
      this.stopTimer();
      this.finaliseVersion();
      this.options.onMicrophoneChange?.(false);
      this.publish({ status: 'stopped', interim: '', durationSeconds: this.elapsedSeconds() });
    }
  }

  /** The approved text that analysis and evidence must use. */
  approvedText(): string {
    const latest = this.state.versions[this.state.versions.length - 1];
    if (!latest) return this.state.transcript;
    /* R1: the approved text is the reviewer's correction plus everything heard
       after it — never the correction alone. */
    return joinText(latest.corrected, this.postEditRaw);
  }

  /** True while stop() is still collecting the provider's final results. */
  isSettling(): boolean {
    return this.state.status === 'stopping';
  }

  /** Interpretations of the approved text — numbers are never rewritten. */
  interpretations(): SpeechInterpretation[] {
    return interpretSpeech(this.approvedText());
  }

  summary(): string {
    return summariseInterpretations(this.interpretations());
  }

  /**
   * What the editor receives on accept. Append mode asks first when it would
   * overwrite existing text; replace mode is explicit about it.
   */
  resolvedText(): { text: string; mode: AppendMode; replaced: boolean } {
    const approved = this.approvedText();
    const existing = this.options.existingText ?? '';
    if (this.options.appendMode === 'append' && existing.trim()) {
      const confirmed = this.options.confirmAppend ? this.options.confirmAppend(existing) : true;
      if (!confirmed) return { text: existing, mode: 'append', replaced: false };
      return { text: joinText(existing, approved), mode: 'append', replaced: false };
    }
    return { text: approved, mode: 'replace', replaced: Boolean(existing.trim()) };
  }
}
