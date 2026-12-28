/**
 * V08 — optional spoken questions.
 *
 * The behaviour that matters is negative: with speech output off (the default)
 * nothing is spoken, and while a question is being read the microphone is
 * paused so the app can never transcribe its own voice.
 */
import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_SPEECH_OUTPUT, nextConversationStep, speakQuestion, stopSpeaking, synthAvailable,
  type SpeechOutputSettings, type SynthesisLike,
} from '../src/voice/tts';

function fakeSynthesis(autoEnd = true) {
  const spoken: Array<{ text: string; lang: string; rate: number }> = [];
  let cancelled = 0;
  const api: SynthesisLike & { spoken: typeof spoken; cancelled: () => number } = {
    spoken,
    cancelled: () => cancelled,
    speak(utterance) {
      spoken.push({ text: utterance.text, lang: utterance.lang, rate: utterance.rate });
      if (autoEnd) setTimeout(() => utterance.onend?.(), 0);
    },
    cancel() { cancelled += 1; },
    getVoices() { return [{ name: 'Hindi Voice', lang: 'hi-IN' }, { name: 'English Voice', lang: 'en-IN' }]; },
  };
  return api;
}

const factory = (text: string) => ({ text, lang: '', rate: 1, voice: null as unknown, onend: null, onerror: null });

const on: SpeechOutputSettings = { ...DEFAULT_SPEECH_OUTPUT, enabled: true };

describe('speech output', () => {
  it('is off by default and says so instead of speaking', async () => {
    const synthesis = fakeSynthesis();
    const result = await speakQuestion('What is the budget?', DEFAULT_SPEECH_OUTPUT, { synthesis, factory });
    expect(result.spoken).toBe(false);
    expect(result.reason).toContain('turned off');
    expect(synthesis.spoken).toHaveLength(0);
  });

  it('speaks the question and pauses the microphone for its duration', async () => {
    const synthesis = fakeSynthesis();
    const pause = vi.fn();
    const resume = vi.fn();
    const result = await speakQuestion('What is the budget?', on, { synthesis, factory, pause, resume });
    expect(result.spoken).toBe(true);
    expect(pause).toHaveBeenCalledTimes(1);
    expect(resume).toHaveBeenCalledTimes(1);
    expect(synthesis.spoken[0]?.text).toBe('What is the budget?');
  });

  it('uses the question language and rate independently of recognition', async () => {
    const synthesis = fakeSynthesis();
    await speakQuestion('बजट क्या है?', { ...on, questionLanguage: 'hi', rate: 0.75 }, { synthesis, factory });
    expect(synthesis.spoken[0]?.lang).toBe('hi-IN');
    expect(synthesis.spoken[0]?.rate).toBe(0.75);
  });

  it('mute stops speech without unpausing anything it did not pause', async () => {
    const synthesis = fakeSynthesis();
    const pause = vi.fn();
    const result = await speakQuestion('Question', { ...on, muted: true }, { synthesis, factory, pause });
    expect(result.spoken).toBe(false);
    expect(pause).not.toHaveBeenCalled();
    expect(synthesis.spoken).toHaveLength(0);
  });

  it('clamps an unsafe rate instead of trusting the input', async () => {
    const synthesis = fakeSynthesis();
    await speakQuestion('Question', { ...on, rate: 9 }, { synthesis, factory });
    expect(synthesis.spoken[0]?.rate).toBe(2);
  });

  it('stopSpeaking cancels the platform queue', () => {
    const synthesis = fakeSynthesis();
    stopSpeaking(synthesis);
    expect(synthesis.cancelled()).toBe(1);
  });

  it('reports honestly when the browser has no synthesis', async () => {
    const result = await speakQuestion('Question', on, { synthesis: null, factory: null });
    expect(result.spoken).toBe(false);
    expect(result.reason).toContain('no speech synthesis');
  });

  it('detects synthesis in a DOM environment', () => {
    expect(typeof synthAvailable()).toBe('boolean');
  });
});

describe('conversation mode', () => {
  const questions = [{ text: 'What is the budget?' }, { text: 'Which pages are in scope?' }, { text: 'Who signs off?' }];

  it('asks one question at a time and skips answered ones', () => {
    expect(nextConversationStep(questions, new Set())?.index).toBe(0);
    expect(nextConversationStep(questions, new Set([0]))?.index).toBe(1);
    expect(nextConversationStep([{ text: 'Done?', status: 'answered' }], new Set())).toBeNull();
  });

  it('returns null when everything has been answered', () => {
    expect(nextConversationStep(questions, new Set([0, 1, 2]))).toBeNull();
  });
});
