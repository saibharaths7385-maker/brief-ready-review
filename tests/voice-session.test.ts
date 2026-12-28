/**
 * V01 / V06 / V10 / V11 — session lifecycle.
 *
 * A fake provider drives the state machine so the guarantees can be asserted
 * without a microphone: text survives every transition, cancel keeps nothing,
 * microphone ownership is always released, the reviewer's corrections create a
 * version, and no session can restart itself forever.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { VoiceSession } from '../src/voice/session';
import { MAX_RESTARTS, BrowserSpeechProvider } from '../src/voice/providers/browser';
import type { SpeechResult, VoiceError, VoiceProvider, VoiceProviderCapabilities } from '../src/voice/types';

class FakeProvider implements VoiceProvider {
  readonly id = 'browser' as const;
  readonly label = 'Fake browser recognition';
  startCalls = 0;
  stopCalls = 0;
  abortCalls = 0;
  private results: Array<(r: SpeechResult) => void> = [];
  private errors: Array<(e: VoiceError) => void> = [];
  private ends: Array<() => void> = [];

  capabilities(): VoiceProviderCapabilities {
    return { id: 'browser', label: this.label, available: true, languages: ['en-IN'], processing: 'browser-vendor-server', codeSwitching: false, interimResults: true };
  }
  async start(): Promise<void> { this.startCalls += 1; }
  stop(): void { this.stopCalls += 1; }
  abort(): void { this.abortCalls += 1; }
  onResult(h: (r: SpeechResult) => void): void { this.results.push(h); }
  onError(h: (e: VoiceError) => void): void { this.errors.push(h); }
  onEnd(h: () => void): void { this.ends.push(h); }
  emit(result: SpeechResult): void { for (const h of this.results) h(result); }
  fail(error: VoiceError): void { for (const h of this.errors) h(error); }
  end(): void { for (const h of this.ends) h(); }
}

function makeSession(overrides: Partial<ConstructorParameters<typeof VoiceSession>[0]> = {}) {
  const provider = new FakeProvider();
  const mic: boolean[] = [];
  const session = new VoiceSession({
    provider,
    language: 'en-IN',
    appendMode: 'replace',
    /* These tests assert the state immediately after stop(); the settle window
       is covered by tests/voice-regressions.test.ts (R2). */
    settleTimeoutMs: 0,
    onMicrophoneChange: (held) => mic.push(held),
    ...overrides,
  });
  return { session, provider, mic };
}

describe('VoiceSession lifecycle', () => {
  beforeEach(() => { vi.useRealTimers(); });

  it('starts, listens and reports status', async () => {
    const { session, provider } = makeSession();
    await session.start();
    expect(provider.startCalls).toBe(1);
    expect(session.getState().status).toBe('listening');
  });

  it('keeps recognised text through pause and resume', async () => {
    const { session, provider } = makeSession();
    await session.start();
    provider.emit({ interim: 'we need a', final: '' });
    provider.emit({ interim: '', final: 'We need a dashboard' });
    session.pause();
    expect(session.getState().status).toBe('paused');
    await session.resume();
    provider.emit({ interim: '', final: 'with export to PDF.' });
    expect(session.getState().transcript).toBe('We need a dashboard with export to PDF.');
  });

  it('stop keeps the transcript and releases the microphone', async () => {
    const { session, provider, mic } = makeSession();
    await session.start();
    provider.emit({ interim: '', final: 'Include a chat feature.' });
    await session.stop();
    expect(session.getState().status).toBe('stopped');
    expect(session.getState().transcript).toBe('Include a chat feature.');
    expect(mic).toEqual([true, false]);
  });

  it('cancel discards text and releases the microphone', async () => {
    const { session, provider, mic } = makeSession();
    await session.start();
    provider.emit({ interim: '', final: 'Something secret.' });
    session.cancel();
    expect(session.getState().status).toBe('idle');
    expect(session.getState().transcript).toBe('');
    expect(session.getState().versions).toHaveLength(0);
    expect(mic).toEqual([true, false]);
  });

  it('records a version at stop and keeps the raw recognition when edited', async () => {
    const { session, provider } = makeSession();
    await session.start();
    provider.emit({ interim: '', final: 'twenty thousand rupees' });
    await session.stop();
    const versions = session.getState().versions;
    expect(versions).toHaveLength(1);
    expect(versions[0]?.recognized).toBe('twenty thousand rupees');
    session.editTranscript('₹20,000');
    const edited = session.getState().versions.at(-1)!;
    expect(edited.corrected).toBe('₹20,000');
    expect(edited.recognized).toBe('twenty thousand rupees');
    expect(edited.edited).toBe(true);
    expect(session.approvedText()).toBe('₹20,000');
  });

  it('keeps a correction made while still speaking when the session stops', async () => {
    const { session, provider } = makeSession();
    await session.start();
    provider.emit({ interim: '', final: 'twenty thousand rupees' });
    session.editTranscript('20,000 rupees');
    await session.stop();
    const versions = session.getState().versions;
    expect(versions).toHaveLength(1);
    expect(versions[0]?.recognized).toBe('twenty thousand rupees');
    expect(versions[0]?.corrected).toBe('20,000 rupees');
    expect(session.approvedText()).toBe('20,000 rupees');
  });

  it('append mode asks before adding to existing text', async () => {
    const confirmAppend = vi.fn(() => true);
    const { session, provider } = makeSession({ appendMode: 'append', existingText: 'Existing brief.', confirmAppend });
    await session.start();
    provider.emit({ interim: '', final: 'Add reporting.' });
    await session.stop();
    const resolved = session.resolvedText();
    expect(confirmAppend).toHaveBeenCalledWith('Existing brief.');
    expect(resolved.text).toBe('Existing brief. Add reporting.');
    expect(resolved.replaced).toBe(false);
  });

  it('refuses to append when the reviewer declines the confirmation', async () => {
    const { session, provider } = makeSession({ appendMode: 'append', existingText: 'Existing brief.', confirmAppend: () => false });
    await session.start();
    provider.emit({ interim: '', final: 'Add reporting.' });
    await session.stop();
    expect(session.resolvedText()).toEqual({ text: 'Existing brief.', mode: 'append', replaced: false });
  });

  it('an unrecoverable error ends the session and preserves the text', async () => {
    const { session, provider } = makeSession();
    await session.start();
    provider.emit({ interim: '', final: 'Budgets are tight.' });
    provider.fail({ code: 'permission-denied', message: 'blocked', recoverable: false });
    const state = session.getState();
    expect(state.status).toBe('error');
    expect(state.transcript).toBe('Budgets are tight.');
    expect(state.versions.at(-1)?.corrected).toBe('Budgets are tight.');
  });

  it('restart begins a clean session without keeping the old attempt', async () => {
    const { session, provider } = makeSession();
    await session.start();
    provider.emit({ interim: '', final: 'Wrong words entirely.' });
    await session.restart();
    expect(session.getState().transcript).toBe('');
    expect(session.getState().versions).toHaveLength(0);
    expect(session.getState().status).toBe('listening');
  });

  it('exposes interpretations of the approved text only', async () => {
    const { session, provider } = makeSession();
    await session.start();
    provider.emit({ interim: '', final: 'twenty thousand rupees for phase one' });
    await session.stop();
    const items = session.interpretations();
    expect(items.some(i => i.kind === 'amount')).toBe(true);
    expect(session.summary()).not.toBe('');
  });
});

describe('BrowserSpeechProvider restart discipline', () => {
  it('never restarts more than MAX_RESTARTS times and reports why it stopped', async () => {
    class FakeRecognition {
      static instances: FakeRecognition[] = [];
      lang = ''; continuous = false; interimResults = false; maxAlternatives = 1;
      startCount = 0; stopCount = 0; abortCount = 0;
      onresult: ((e: unknown) => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      onstart: (() => void) | null = null;
      constructor() { FakeRecognition.instances.push(this); }
      start(): void { this.startCount += 1; }
      stop(): void { this.stopCount += 1; }
      abort(): void { this.abortCount += 1; }
    }
    (globalThis as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition = FakeRecognition;
    try {
      const provider = new BrowserSpeechProvider();
      const errors: VoiceError[] = [];
      const ends: number[] = [];
      provider.onError(e => errors.push(e));
      provider.onEnd(() => ends.push(1));
      await provider.start({ language: 'en-IN', continuous: true, interimResults: true });
      const recognition = FakeRecognition.instances[0]!;
      /* Simulate the browser ending the session on silence, repeatedly. */
      for (let i = 0; i < MAX_RESTARTS + 2; i += 1) recognition.onend?.();
      expect(recognition.startCount).toBe(1 + MAX_RESTARTS);
      expect(errors.at(-1)?.code).toBe('timeout');
      expect(ends.length).toBe(1);
    } finally {
      delete (globalThis as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
    }
  });

  it('maps browser error names onto plain-language, recoverable-aware errors', async () => {
    class FakeRecognition {
      static instances: FakeRecognition[] = [];
      lang = ''; continuous = false; interimResults = false; maxAlternatives = 1;
      onresult: ((e: unknown) => void) | null = null;
      onerror: ((e: { error?: string }) => void) | null = null;
      onend: (() => void) | null = null;
      onstart: (() => void) | null = null;
      constructor() { FakeRecognition.instances.push(this); }
      start(): void {}
      stop(): void {}
      abort(): void {}
    }
    (globalThis as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition = FakeRecognition;
    try {
      const provider = new BrowserSpeechProvider();
      const errors: VoiceError[] = [];
      provider.onError(e => errors.push(e));
      await provider.start({ language: 'hi-IN', continuous: true, interimResults: true });
      FakeRecognition.instances[0]!.onerror?.({ error: 'not-allowed' });
      FakeRecognition.instances[0]!.onerror?.({ error: 'audio-capture' });
      expect(errors[0]?.code).toBe('permission-denied');
      expect(errors[0]?.message).toContain('Allow it');
      expect(errors[1]?.code).toBe('no-microphone');
    } finally {
      delete (globalThis as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
    }
  });

  it('reports unsupported browsers honestly instead of pretending to record', async () => {
    const provider = new BrowserSpeechProvider();
    const errors: VoiceError[] = [];
    provider.onError(e => errors.push(e));
    await provider.start({ language: 'en-IN', continuous: true, interimResults: true });
    expect(errors[0]?.code).toBe('unsupported-browser');
    expect(errors[0]?.message).toContain('Type or paste');
  });
});
