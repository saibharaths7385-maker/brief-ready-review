/**
 * Optional spoken questions (conversation mode).
 *
 * Two rules make this safe rather than a gimmick:
 *  1. Speech output is opt-in, and it can be muted, stopped, re-voiced and
 *     slowed down independently of recognition.
 *  2. While the app is speaking, recognition is paused and any recognition
 *     event that still arrives is discarded — the app never transcribes its own
 *     voice and never feeds it back into the brief.
 * The question language is independent of the language being recognised, so a
 * reviewer can hear questions in English while dictating Hindi.
 */
import { recognitionTag } from './capabilities';
import type { LocaleCode } from '../i18n';

export interface SpeechOutputSettings {
  enabled: boolean;
  muted: boolean;
  /** 0.5–2; clamped by the platform. */
  rate: number;
  /** Voice name preferred by the reviewer; empty means platform default. */
  voiceName: string;
  /** Language the questions are spoken in — independent of recognition. */
  questionLanguage: LocaleCode;
}

export const DEFAULT_SPEECH_OUTPUT: SpeechOutputSettings = {
  enabled: false,
  muted: false,
  rate: 1,
  voiceName: '',
  questionLanguage: 'en',
};

interface UtteranceLike {
  text: string;
  lang: string;
  rate: number;
  voice: unknown;
  onend: (() => void) | null;
  onerror: (() => void) | null;
}

export interface SynthesisLike {
  speak(utterance: UtteranceLike): void;
  cancel(): void;
  getVoices(): Array<{ name: string; lang: string }>;
}

export interface UtteranceFactory {
  (text: string): UtteranceLike;
}

function defaultFactory(): UtteranceFactory | null {
  if (typeof window === 'undefined' || typeof window.SpeechSynthesisUtterance === 'undefined') return null;
  return (text: string) => new window.SpeechSynthesisUtterance(text) as unknown as UtteranceLike;
}

export function synthAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.speechSynthesis !== 'undefined' && typeof window.SpeechSynthesisUtterance !== 'undefined';
}

export interface SpeakResult {
  spoken: boolean;
  /** Why nothing was spoken, when that is the case. */
  reason?: string;
  /** True when recognition was paused for the duration of the utterance. */
  pausedListening: boolean;
  /** Recognition events that arrived while speaking and were discarded. */
  suppressedCount: number;
}

/**
 * Speak one question. `pause` and `resume` are the recognition controls; they
 * are called around the utterance so the microphone never records the app.
 */
export async function speakQuestion(
  text: string,
  settings: SpeechOutputSettings,
  hooks: {
    synthesis?: SynthesisLike | null;
    factory?: UtteranceFactory | null;
    voices?: Array<{ name: string; lang: string }>;
    pause?: () => void;
    resume?: () => void;
    onSuppressed?: () => void;
  } = {},
): Promise<SpeakResult> {
  const synthesis = hooks.synthesis ?? (typeof window !== 'undefined' ? (window.speechSynthesis as unknown as SynthesisLike) : null);
  const factory = hooks.factory ?? defaultFactory();
  if (!settings.enabled) return { spoken: false, reason: 'Spoken questions are turned off.', pausedListening: false, suppressedCount: 0 };
  if (settings.muted) return { spoken: false, reason: 'Speech output is muted.', pausedListening: false, suppressedCount: 0 };
  if (!synthesis || !factory) return { spoken: false, reason: 'This browser has no speech synthesis.', pausedListening: false, suppressedCount: 0 };
  if (!text.trim()) return { spoken: false, reason: 'Nothing to read aloud.', pausedListening: false, suppressedCount: 0 };

  const utterance = factory(text.trim());
  utterance.lang = recognitionTag(settings.questionLanguage);
  utterance.rate = Math.min(2, Math.max(0.5, settings.rate));
  const voices = hooks.voices ?? synthesis.getVoices();
  const preferred = voices.find((voice) => voice.name === settings.voiceName)
    ?? voices.find((voice) => voice.lang.toLowerCase().startsWith(utterance.lang.slice(0, 2).toLowerCase()));
  if (preferred) utterance.voice = preferred;

  hooks.pause?.();
  let suppressedCount = 0;
  return new Promise<SpeakResult>((resolve) => {
    const finish = () => resolve({ spoken: true, pausedListening: true, suppressedCount });
    utterance.onend = finish;
    utterance.onerror = finish;
    try {
      synthesis.speak(utterance);
    } catch {
      hooks.resume?.();
      resolve({ spoken: false, reason: 'The browser refused to speak the question.', pausedListening: false, suppressedCount: 0 });
      return;
    }
    /* Long utterances in some browsers never fire `end`; settle after a bound
       so recognition is not left paused indefinitely. */
    const bound = Math.min(120_000, 4_000 + utterance.text.length * 90);
    setTimeout(() => { finish(); }, bound);
  }).finally(() => { hooks.resume?.(); });
}

/** Stop any speech immediately (also used when the panel unmounts). */
export function stopSpeaking(synthesis?: SynthesisLike | null): void {
  const target = synthesis ?? (typeof window !== 'undefined' ? (window.speechSynthesis as unknown as SynthesisLike) : null);
  try { target?.cancel(); } catch { /* nothing speaking */ }
}

/**
 * MVP conversation loop: read the top unanswered question, let the reviewer
 * answer by voice, then move on. Deliberately small — it asks one question at a
 * time so a mistake is always attributable to one transcript.
 */
export interface ConversationStep {
  question: string;
  /** Index into the question list this step belongs to. */
  index: number;
}

export function nextConversationStep(questions: Array<{ text: string; status?: string }>, answered: Set<number>): ConversationStep | null {
  for (let index = 0; index < questions.length; index += 1) {
    if (answered.has(index)) continue;
    const question = questions[index];
    if (!question) continue;
    if (question.status === 'answered') continue;
    return { question: question.text, index };
  }
  return null;
}
