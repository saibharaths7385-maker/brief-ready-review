/**
 * Web Speech API provider.
 *
 * Wrapped rather than used directly, because the raw API is hostile: it ends on
 * silence, throws `aborted` when you stop deliberately, fires `no-speech` on a
 * quiet room and `not-allowed` when the permission dialog is dismissed. This
 * adapter normalises those into the provider contract and enforces a restart
 * cap so a broken microphone can never produce an infinite restart loop.
 */
import type {
  SpeechResult, VoiceError, VoiceProvider, VoiceProviderCapabilities,
} from '../types';

interface RecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<ArrayLike<{ transcript: string; confidence: number }> & { isFinal: boolean }>;
}
interface RecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: RecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string; message?: string }) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}

type Ctor = new () => RecognitionLike;

function constructorFor(win: typeof window): Ctor | undefined {
  const candidate = win as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor };
  return candidate.SpeechRecognition ?? candidate.webkitSpeechRecognition;
}

/** Maximum automatic restarts inside one recording session. */
export const MAX_RESTARTS = 3;

const ERROR_MAP: Record<string, { code: VoiceError['code']; message: string; recoverable: boolean }> = {
  'not-allowed': { code: 'permission-denied', message: 'Microphone permission was blocked. Allow it in the browser’s site settings, or type the request instead.', recoverable: true },
  'service-not-allowed': { code: 'not-allowed', message: 'The browser refused to run its speech service for this page. Type the request instead.', recoverable: false },
  'no-speech': { code: 'no-speech', message: 'Nothing was heard. Check the microphone is not muted, then try again.', recoverable: true },
  'audio-capture': { code: 'no-microphone', message: 'No microphone was found. Connect one, or type the request instead.', recoverable: true },
  network: { code: 'network', message: 'The browser’s speech service could not be reached. Check the connection and retry.', recoverable: true },
  aborted: { code: 'interrupted', message: 'Recording was interrupted.', recoverable: true },
  'language-not-supported': { code: 'provider-unavailable', message: 'This browser does not support the selected language for speech recognition.', recoverable: false },
};

export class BrowserSpeechProvider implements VoiceProvider {
  readonly id = 'browser' as const;
  readonly label = 'Browser speech recognition';

  private recognition: RecognitionLike | null = null;
  private resultHandlers: Array<(result: SpeechResult) => void> = [];
  private errorHandlers: Array<(error: VoiceError) => void> = [];
  private endHandlers: Array<() => void> = [];
  private restarts = 0;
  private stopping = false;
  /** Set once the session has ended, so one recording can never emit two ends. */
  private ended = false;
  private language = 'en-IN';

  capabilities(): VoiceProviderCapabilities {
    const available = typeof window !== 'undefined' && Boolean(constructorFor(window));
    return {
      id: 'browser',
      label: this.label,
      available,
      ...(available ? {} : { reason: 'This browser does not expose the Web Speech API.' }),
      languages: available ? ['en-IN', 'en-US', 'en-GB', 'hi-IN', 'kn-IN', 'te-IN', 'ta-IN', 'ml-IN', 'mr-IN', 'bn-IN', 'gu-IN', 'ar-SA', 'es-ES', 'fr-FR', 'de-DE'] : [],
      processing: 'browser-vendor-server',
      codeSwitching: false,
      interimResults: true,
    };
  }

  onResult(handler: (result: SpeechResult) => void): void { this.resultHandlers.push(handler); }
  onError(handler: (error: VoiceError) => void): void { this.errorHandlers.push(handler); }
  onEnd(handler: () => void): void { this.endHandlers.push(handler); }

  private emitError(error: VoiceError) { for (const handler of this.errorHandlers) handler(error); }
  private emitResult(result: SpeechResult) { for (const handler of this.resultHandlers) handler(result); }
  private emitEnd() { for (const handler of this.endHandlers) handler(); }

  async start({ language, continuous, interimResults }: { language: string; continuous: boolean; interimResults: boolean }): Promise<boolean> {
    if (typeof window === 'undefined') {
      this.emitError({ code: 'unsupported-browser', message: 'Speech recognition is not available in this environment.', recoverable: false });
      return false;
    }
    const Ctor = constructorFor(window);
    if (!Ctor) {
      this.emitError({
        code: 'unsupported-browser',
        message: 'This browser does not support speech recognition. Type or paste the request instead.',
        recoverable: false,
      });
      return false;
    }
    this.language = language;
    this.restarts = 0;
    this.stopping = false;
    this.ended = false;
    this.recognition = new Ctor();
    this.recognition.lang = language;
    this.recognition.continuous = continuous;
    this.recognition.interimResults = interimResults;
    this.recognition.maxAlternatives = 1;

    this.recognition.onresult = (event) => {
      let interim = '';
      let final = '';
      let confidence: number | undefined;
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const alternative = result[0];
        if (!alternative) continue;
        if (result.isFinal) {
          final += alternative.transcript;
          if (Number.isFinite(alternative.confidence) && alternative.confidence > 0) confidence = alternative.confidence;
        } else {
          interim += alternative.transcript;
        }
      }
      if (final || interim) this.emitResult({ interim, final, ...(confidence !== undefined ? { confidence } : {}) });
    };

    this.recognition.onerror = (event) => {
      const mapped = ERROR_MAP[event.error ?? ''] ?? {
        code: 'unknown' as const,
        message: event.message || 'Speech recognition reported an error.',
        recoverable: true as const,
      };
      this.emitError({ code: mapped.code, message: mapped.message, recoverable: mapped.recoverable });
    };

    this.recognition.onend = () => {
      if (this.ended) return;
      /* The browser ends the session on silence. Restart a few times, then stop
         and say so — never loop forever. */
      if (!this.stopping && this.restarts < MAX_RESTARTS) {
        this.restarts += 1;
        try {
          this.recognition?.start();
          return;
        } catch {
          this.emitError({
            code: 'interrupted',
            message: 'Recording stopped unexpectedly and could not be resumed. Start again when ready.',
            recoverable: true,
          });
          this.ended = true;
          this.emitEnd();
          return;
        }
      }
      if (!this.stopping && this.restarts >= MAX_RESTARTS) {
        this.emitError({
          code: 'timeout',
          message: 'Recording stopped after several silent restarts. Press the microphone to continue.',
          recoverable: true,
        });
      }
      this.stopping = true;
      this.ended = true;
      this.emitEnd();
    };

    try {
      this.recognition.start();
      return true;
    } catch (error) {
      /* A throw here means recognition genuinely did not start — the session
         must not report "Listening" after this. */
      this.emitError({
        code: 'provider-unavailable',
        message: error instanceof Error
          ? `The browser could not start speech recognition: ${error.message}`
          : 'The browser could not start speech recognition.',
        recoverable: true,
      });
      return false;
    }
  }

  stop(): void {
    this.stopping = true;
    try { this.recognition?.stop(); } catch { /* already stopped */ }
  }

  abort(): void {
    this.stopping = true;
    try { this.recognition?.abort(); } catch { /* already stopped */ }
    this.recognition = null;
  }
}

export function createBrowserProvider(): BrowserSpeechProvider {
  return new BrowserSpeechProvider();
}
