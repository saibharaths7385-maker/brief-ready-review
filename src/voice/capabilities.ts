/**
 * Capability detection — the honest gate in front of every voice feature.
 *
 * Three different questions are answered separately, because conflating them is
 * how products end up claiming multilingual voice support they do not have:
 *   1. can this browser capture audio at all?           (getUserMedia)
 *   2. can it recognise speech without a paid service?  (SpeechRecognition)
 *   3. which languages does the PROVIDER claim?         (provider, not the app)
 * The app's own extraction languages are never used to answer question 3.
 */
import type { LocaleCode } from '../i18n';
import type { VoiceProviderCapabilities, VoiceProviderId } from './types';

interface RecognitionConstructor {
  new (): unknown;
}

interface VoiceWindow {
  SpeechRecognition?: RecognitionConstructor;
  webkitSpeechRecognition?: RecognitionConstructor;
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
  navigator?: Navigator & { mediaDevices?: MediaDevices };
}

export interface VoiceEnvironment {
  /** A SpeechRecognition implementation exists. */
  speechRecognition: boolean;
  /** Which constructor name was found (for the UI explanation). */
  recognitionName?: 'SpeechRecognition' | 'webkitSpeechRecognition';
  /** getUserMedia is exposed. */
  microphoneApi: boolean;
  /** Web Audio API available (audio level meter). */
  audioContext: boolean;
  /** The page is served from a secure context (mic needs HTTPS or localhost). */
  secureContext: boolean;
  /** MediaRecorder available (recording a file, not just recognition). */
  mediaRecorder: boolean;
}

export function detectVoiceEnvironment(
  win: VoiceWindow | undefined = typeof window === 'undefined' ? undefined : (window as unknown as VoiceWindow),
): VoiceEnvironment {
  if (!win) {
    return { speechRecognition: false, microphoneApi: false, audioContext: false, secureContext: false, mediaRecorder: false };
  }
  const recognitionName = win.SpeechRecognition
    ? 'SpeechRecognition'
    : win.webkitSpeechRecognition
      ? 'webkitSpeechRecognition'
      : undefined;
  return {
    speechRecognition: Boolean(recognitionName),
    ...(recognitionName ? { recognitionName } : {}),
    microphoneApi: Boolean(win.navigator?.mediaDevices?.getUserMedia),
    audioContext: typeof win.AudioContext !== 'undefined' || typeof win.webkitAudioContext !== 'undefined',
    secureContext: typeof globalThis.isSecureContext === 'boolean' ? globalThis.isSecureContext : Boolean(win.navigator?.mediaDevices),
    mediaRecorder: typeof globalThis.MediaRecorder !== 'undefined',
  };
}

/** Languages the browser recogniser commonly accepts (BCP-47 tags). */
const BROWSER_SHORTLIST = [
  'en-IN', 'en-US', 'en-GB', 'hi-IN', 'kn-IN', 'te-IN', 'ta-IN', 'ml-IN', 'mr-IN',
  'bn-IN', 'gu-IN', 'ar-SA', 'es-ES', 'fr-FR', 'de-DE',
];

/** Map an app locale to the BCP-47 tag handed to a recogniser. */
export function recognitionTag(locale: LocaleCode): string {
  const map: Record<string, string> = {
    en: 'en-IN', hi: 'hi-IN', kn: 'kn-IN', te: 'te-IN', ta: 'ta-IN', ml: 'ml-IN',
    mr: 'mr-IN', bn: 'bn-IN', gu: 'gu-IN', ar: 'ar-SA', es: 'es-ES', fr: 'fr-FR', de: 'de-DE',
  };
  return map[locale] ?? 'en-IN';
}

export interface VoiceCapabilityReport {
  environment: VoiceEnvironment;
  providers: VoiceProviderCapabilities[];
  /** The provider that will be used if the user presses the microphone button. */
  preferred: VoiceProviderId;
  /** True only when a microphone can actually be opened right now. */
  canRecord: boolean;
  /** Plain-language summary for the UI. Never overstates what works. */
  summary: string;
  /** Things the user must know before recording (privacy / accuracy). */
  disclosures: string[];
}

export function buildCapabilityReport(environment: VoiceEnvironment): VoiceCapabilityReport {
  const browser: VoiceProviderCapabilities = {
    id: 'browser',
    label: 'Browser speech recognition',
    available: environment.speechRecognition && environment.secureContext,
    ...(environment.speechRecognition && environment.secureContext
      ? {}
      : {
          reason: !environment.speechRecognition
            ? 'This browser does not expose the Web Speech API. Type or paste the request instead, or use a Chromium-based browser.'
            : 'Speech recognition needs a secure page (HTTPS or localhost).',
        }),
    /* The browser does not publish a capability list; these are the tags it is
       documented to accept. The UI states this is a provider claim, not a
       verified test result. */
    languages: environment.speechRecognition ? BROWSER_SHORTLIST : [],
    processing: 'browser-vendor-server',
    codeSwitching: false,
    interimResults: true,
  };

  const external: VoiceProviderCapabilities = {
    id: 'external',
    label: 'Configured speech service',
    available: false,
    reason: 'No external speech service is configured. BriefReady never asks for a paid key to work.',
    languages: [],
    processing: 'external-server',
    codeSwitching: true,
    interimResults: true,
  };

  const manual: VoiceProviderCapabilities = {
    id: 'manual',
    label: 'Type or paste the request',
    available: true,
    languages: [],
    processing: 'none',
    codeSwitching: true,
    interimResults: false,
  };

  const providers = [browser, external, manual];
  const preferred: VoiceProviderId = browser.available ? 'browser' : 'manual';
  /* Recording without recognition would capture audio nobody can read, so the
     microphone path requires a provider that can actually transcribe. */
  const canRecord = environment.microphoneApi && environment.secureContext && browser.available;

  const disclosures = [
    browser.available
      ? 'Browser speech recognition sends audio to the browser vendor’s speech service for transcription. BriefReady does not store raw audio.'
      : 'Speech recognition is not available in this browser, so nothing is recorded or sent anywhere.',
    'Recognised text is not a word-for-word recording — check numbers, dates and names before accepting it.',
    'The microphone is opened only when you press the button, and it is released when recording stops.',
  ];

  const summary = browser.available
    ? 'Speech recognition is available in this browser. Recognised text is editable before analysis.'
    : 'Speech recognition is unavailable here — type or paste the client request instead.';

  return { environment, providers, preferred, canRecord, summary, disclosures };
}

export interface InputDevice {
  deviceId: string;
  label: string;
}

/**
 * Microphone list for the device selector.
 *
 * Two facts are kept separate on purpose: the Web Speech API always records
 * from the system default input, so device selection governs the audio the app
 * itself opens (the level meter), not what the browser's recogniser hears.
 */
export function listInputDevices(devices: Array<{ kind: string; deviceId: string; label: string }>): InputDevice[] {
  return devices
    .filter((device) => device.kind === 'audioinput')
    .map((device, index) => ({
      deviceId: device.deviceId,
      label: device.label || `Microphone ${index + 1}`,
    }));
}

/** Choose the requested device, falling back to the platform default. */
export function pickInputDevice(devices: InputDevice[], preferredId: string | null): InputDevice | null {
  if (!devices.length) return null;
  if (preferredId) {
    const match = devices.find((device) => device.deviceId === preferredId);
    if (match) return match;
  }
  return devices.find((device) => device.deviceId === 'default') ?? devices[0] ?? null;
}

/** Constraints for an audio stream, honouring a chosen device when possible. */
export function audioConstraints(deviceId: string | null): MediaStreamConstraints {
  return deviceId ? { audio: { deviceId: { exact: deviceId } } } : { audio: true };
}

/**
 * Which of BriefReady's languages does the selected provider claim?
 * A language is only voice-enabled when the provider lists its tag — the text
 * engine's support is irrelevant to speech recognition.
 */
export function providerLanguages(report: VoiceCapabilityReport, providerId: VoiceProviderId): string[] {
  return report.providers.find((p) => p.id === providerId)?.languages ?? [];
}

export function providerSupportsLocale(report: VoiceCapabilityReport, providerId: VoiceProviderId, locale: LocaleCode): boolean {
  return providerLanguages(report, providerId).includes(recognitionTag(locale));
}
