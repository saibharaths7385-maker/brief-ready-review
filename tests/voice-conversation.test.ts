/**
 * V08 — conversation mode as a driver.
 * The rules under test: one question at a time, recognition paused while the
 * app speaks, answers only accepted on confirmation, and a stop that stays
 * stopped.
 */
import { describe, expect, it, vi } from 'vitest';
import { ConversationRun, startConversation, type ConversationQuestion } from '../src/voice/conversation';
import { VoiceSession } from '../src/voice/session';
import { DEFAULT_SPEECH_OUTPUT, type SynthesisLike } from '../src/voice/tts';
import type { SpeechResult, VoiceError, VoiceProvider, VoiceProviderCapabilities } from '../src/voice/types';

class FakeProvider implements VoiceProvider {
  readonly id = 'browser' as const;
  readonly label = 'Fake';
  started = 0;
  stopped = 0;
  aborted = 0;
  private results: Array<(r: SpeechResult) => void> = [];
  capabilities(): VoiceProviderCapabilities {
    return { id: 'browser', label: 'Fake', available: true, languages: ['en-IN'], processing: 'browser-vendor-server', codeSwitching: false, interimResults: true };
  }
  async start(): Promise<void> { this.started += 1; }
  stop(): void { this.stopped += 1; }
  abort(): void { this.aborted += 1; }
  onResult(h: (r: SpeechResult) => void): void { this.results.push(h); }
  onError(_h: (e: VoiceError) => void): void { /* unused */ }
  onEnd(): void { /* unused */ }
  emit(result: SpeechResult): void { for (const h of this.results) h(result); }
}

function fakeSynthesis() {
  return {
    speak(utterance) { setTimeout(() => utterance.onend?.(), 0); },
    cancel() {},
    getVoices() { return []; },
  } as SynthesisLike;
}

const factory = (text: string) => ({ text, lang: '', rate: 1, voice: null as unknown, onend: null, onerror: null });

const questions: ConversationQuestion[] = [
  { id: 'q1', text: 'What is the budget?', answered: false },
  { id: 'q2', text: 'Which pages are in scope?', answered: false },
];

describe('ConversationRun', () => {
  it('starts on the first unanswered question', () => {
    const run = startConversation({ questions: [...questions], settings: DEFAULT_SPEECH_OUTPUT, session: null });
    expect(run.getState().question?.id).toBe('q1');
    expect(run.getState().phase).toBe('waiting-for-answer');
  });

  it('pauses recognition while the question is spoken', async () => {
    const provider = new FakeProvider();
    const session = new VoiceSession({ provider, language: 'en-IN', appendMode: 'replace' });
    await session.start();
    const run = startConversation({
      questions: [...questions],
      settings: { ...DEFAULT_SPEECH_OUTPUT, enabled: true },
      session, synthesis: fakeSynthesis(), factory,
    });
    await run.speakCurrent();
    expect(session.getState().status).toBe('paused');
  });

  it('does not speak when spoken questions are off, and says why', async () => {
    const run = startConversation({ questions: [...questions], settings: DEFAULT_SPEECH_OUTPUT, session: null, synthesis: fakeSynthesis(), factory });
    const spoken = await run.speakCurrent();
    expect(spoken).toBe(false);
    expect(run.getState().notice).toContain('turned off');
  });

  it('accepts an answer only when it is confirmed, then moves on', async () => {
    const provider = new FakeProvider();
    const session = new VoiceSession({ provider, language: 'en-IN', appendMode: 'replace' });
    await session.start();
    provider.emit({ interim: '', final: 'Twenty thousand rupees.' });
    session.stop();
    const run = startConversation({ questions: [...questions], settings: DEFAULT_SPEECH_OUTPUT, session });
    expect(run.reviewAnswer()).toBe('Twenty thousand rupees.');
    run.acceptAnswer('Twenty thousand rupees.');
    expect(run.getState().answers).toHaveLength(1);
    expect(run.next()?.id).toBe('q2');
  });

  it('finishes after the last question', () => {
    const run = startConversation({ questions: [{ id: 'q1', text: 'Only question?', answered: false }], settings: DEFAULT_SPEECH_OUTPUT, session: null });
    run.acceptAnswer('Yes.');
    expect(run.next()).toBeNull();
    expect(run.getState().phase).toBe('finished');
  });

  it('stop cancels the session and stays stopped', async () => {
    const provider = new FakeProvider();
    const session = new VoiceSession({ provider, language: 'en-IN', appendMode: 'replace' });
    await session.start();
    const run = new ConversationRun({ questions: [...questions], settings: DEFAULT_SPEECH_OUTPUT, session });
    run.next();
    run.stop();
    expect(run.getState().phase).toBe('stopped');
    expect(session.getState().status).toBe('idle');
    expect(provider.aborted).toBe(1);
  });

  it('never advances without an answer', () => {
    const run = startConversation({ questions: [...questions], settings: DEFAULT_SPEECH_OUTPUT, session: null });
    expect(run.getState().question?.id).toBe('q1');
    expect(run.getState().answers).toHaveLength(0);
  });

  it('notifies a subscriber on every phase change', () => {
    const seen: string[] = [];
    const run = new ConversationRun({
      questions: [...questions], settings: DEFAULT_SPEECH_OUTPUT, session: null,
      onState: state => seen.push(state.phase),
    });
    run.next();
    run.reviewAnswer();
    expect(seen).toEqual(['waiting-for-answer', 'reviewing']);
  });
});
