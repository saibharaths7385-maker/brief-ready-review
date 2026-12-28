/**
 * Speech-recognition provider contract.
 *
 * BriefReady never assumes a browser can recognise speech: the capability layer
 * reports what is actually available, the provider layer performs it, and the
 * manual fallback always exists so the product still works when recognition is
 * not installed. Nothing here pretends to work: a provider either starts and
 * emits results, or it reports why it cannot.
 */

export type VoiceProviderId = 'browser' | 'external' | 'manual';

export type VoiceStatus =
  | 'idle' | 'requesting-permission' | 'listening' | 'paused'
  /** Stop pressed; waiting (bounded) for the provider's last final results. */
  | 'stopping'
  | 'stopped' | 'error' | 'unsupported';

export type VoiceErrorCode =
  | 'permission-denied' | 'no-microphone' | 'no-speech' | 'network'
  | 'provider-unavailable' | 'unsupported-browser' | 'interrupted' | 'timeout'
  | 'not-allowed' | 'unknown';

export interface VoiceError {
  code: VoiceErrorCode;
  /** Plain-language explanation shown to the user. */
  message: string;
  /** True when retrying can plausibly help (permission fixes, transient). */
  recoverable: boolean;
}

export interface SpeechResult {
  /** Text that may still change (browser interim results). */
  interim: string;
  /** Text the provider considers final for this segment. */
  final: string;
  /** Provider confidence 0–1 when supplied. Recognition may be wrong. */
  confidence?: number;
}

export interface VoiceProviderCapabilities {
  id: VoiceProviderId;
  label: string;
  /** True only when this provider can actually start right now. */
  available: boolean;
  /** Why it is unavailable, in plain language. */
  reason?: string;
  /** Language tags the PROVIDER claims, not the languages the text engine has. */
  languages: string[];
  /** Honest statement about where audio is processed. */
  processing: 'on-device' | 'browser-vendor-server' | 'external-server' | 'none';
  /** Whether the provider itself can follow a language switch mid-sentence. */
  codeSwitching: boolean;
  /** Interim text is useful for a live transcript. */
  interimResults: boolean;
}

export interface VoiceProvider {
  readonly id: VoiceProviderId;
  readonly label: string;
  capabilities(): VoiceProviderCapabilities;
  /**
   * Begin recognition. Resolves `true` when the provider accepted the start and
   * `false` when it refused (no API, constructor threw, permission impossible).
   * `void` is treated as accepted, so simple providers stay valid.
   */
  start(options: { language: string; continuous: boolean; interimResults: boolean }): Promise<boolean | void>;
  stop(): void;
  abort(): void;
  onResult(handler: (result: SpeechResult) => void): void;
  onError(handler: (error: VoiceError) => void): void;
  onEnd(handler: () => void): void;
}

/** One saved version of what the client said, before and after correction. */
export interface TranscriptVersion {
  id: string;
  at: string;
  /** Raw text as produced by the provider (never edited). */
  recognized: string;
  /** Text after the reviewer's corrections. */
  corrected: string;
  /** Raw words heard AFTER the reviewer's correction; appended verbatim to the
   *  approved text and kept separate so the correction is never overwritten. */
  postEditRecognition?: string;
  provider: VoiceProviderId;
  language: string;
  /** True when the reviewer changed something. */
  edited: boolean;
  /** Seconds of audio recorded, when known. */
  durationSeconds?: number;
  /** Provider confidence for the segment, when the provider supplied one. */
  confidence?: number;
}
