/**
 * Regression suite for the four failures found by the independent audit.
 *
 * Each test was written to FAIL against the previous implementation:
 *   R1 additional speech after an edit was dropped from the approved text;
 *   R2 final results arriving just after Stop were discarded;
 *   R3 cancel left the previous transcript in the live session;
 *   R4 the panel could report "Listening" when recognition never started.
 * The fixes are in `src/voice/session.ts`; the rules they encode are documented
 * in VOICE_ARCHITECTURE.md (§ Recording state machine).
 */
import { describe, expect, it, vi } from 'vitest';
import { VoiceSession } from '../src/voice/session';
import type { SpeechResult, VoiceError, VoiceProvider, VoiceProviderCapabilities } from '../src/voice/types';

class FakeProvider implements VoiceProvider {
  readonly id = 'browser' as const;
  readonly label = 'Fake provider';
  /** What start() reports: true accepted, false refused. */
  accepts = true;
  starts = 0;
  stops = 0;
  aborts = 0;
  private results: Array<(r: SpeechResult) => void> = [];
  private errors: Array<(e: VoiceError) => void> = [];
  private ends: Array<() => void> = [];

  capabilities(): VoiceProviderCapabilities {
    return { id: 'browser', label: this.label, available: true, languages: ['en-IN'], processing: 'browser-vendor-server', codeSwitching: false, interimResults: true };
  }
  async start(): Promise<boolean> { this.starts += 1; return this.accepts; }
  stop(): void { this.stops += 1; }
  abort(): void { this.aborts += 1; }
  onResult(h: (r: SpeechResult) => void): void { this.results.push(h); }
  onError(h: (e: VoiceError) => void): void { this.errors.push(h); }
  onEnd(h: () => void): void { this.ends.push(h); }
  emitFinal(text: string): void { for (const h of this.results) h({ interim: '', final: text, confidence: 0.9 }); }
  emitInterim(text: string): void { for (const h of this.results) h({ interim: text, final: '' }); }
  fail(error: VoiceError): void { for (const h of this.errors) h(error); }
  end(): void { for (const h of this.ends) h(); }
}

function session(settleMs = 0) {
  const provider = new FakeProvider();
  const mic: boolean[] = [];
  const s = new VoiceSession({
    provider, language: 'en-IN', appendMode: 'replace',
    settleTimeoutMs: settleMs,
    onMicrophoneChange: held => mic.push(held),
  });
  return { s, provider, mic };
}

describe('R1 — speech after an edit must reach the approved transcript', () => {
  it('keeps words spoken after the reviewer corrected the transcript', async () => {
    const { s, provider } = session();
    await s.start();
    provider.emitFinal('the budget is twenty thousand');
    await s.stop();

    /* Reviewer fixes the figure, then keeps talking. */
    s.editTranscript('the budget is ₹20,000');
    await s.start();
    provider.emitFinal('and delivery is 15 January 2027');
    await s.stop();

    expect(s.approvedText()).toBe('the budget is ₹20,000 and delivery is 15 January 2027');
  });

  it('keeps a negation spoken after an edit (the dangerous case)', async () => {
    const { s, provider } = session();
    await s.start();
    provider.emitFinal('include the payment gateway');
    await s.stop();
    s.editTranscript('Include the payment gateway');
    await s.start();
    provider.emitFinal('no wait, payment gateway nahi chahiye');
    await s.stop();
    expect(s.approvedText()).toMatch(/nahi chahiye/);
  });

  it('records the raw words heard after an edit separately from the correction', async () => {
    const { s, provider } = session();
    await s.start();
    provider.emitFinal('budget twenty thousand');
    await s.stop();
    s.editTranscript('budget ₹20,000');
    await s.start();
    provider.emitFinal('deadline march');
    await s.stop();
    const latest = s.getState().versions.at(-1)!;
    expect(latest.corrected).toBe('budget ₹20,000');
    expect(latest.postEditRecognition).toBe('deadline march');
  });
});

describe('R2 — final results arriving after Stop must not be lost', () => {
  it('waits for the provider to finish before closing the transcript', async () => {
    const { s, provider } = session(50);
    await s.start();
    provider.emitFinal('the budget is forty five thousand');
    /* Stop is pressed; the provider's last final result arrives afterwards. */
    const stopping = s.stop();
    setTimeout(() => provider.emitFinal('and delivery is in March'), 5);
    await stopping;
    expect(s.approvedText()).toBe('the budget is forty five thousand and delivery is in March');
    expect(s.getState().status).toBe('stopped');
  });

  it('settles when the provider signals end, without waiting for the timeout', async () => {
    const { s, provider } = session(5000);
    await s.start();
    provider.emitFinal('budget twenty thousand');
    const stopping = s.stop();
    provider.emitFinal('deadline January');
    provider.end();
    await stopping;
    expect(s.approvedText()).toBe('budget twenty thousand deadline January');
  });

  it('does not hang when the provider never answers (bounded timeout)', async () => {
    const { s, provider } = session(30);
    await s.start();
    provider.emitFinal('budget twenty thousand');
    const started = Date.now();
    await s.stop();
    expect(Date.now() - started).toBeLessThan(2000);
    expect(s.getState().status).toBe('stopped');
  });
});

describe('R3 — cancel must not leave the previous transcript in the session', () => {
  it('clears versions and text so a cancelled attempt cannot leak forward', async () => {
    const { s, provider } = session();
    await s.start();
    provider.emitFinal('confidential budget forty lakh');
    await s.stop();
    expect(s.approvedText()).not.toBe('');

    await s.start();
    s.cancel();
    expect(s.getState().transcript).toBe('');
    expect(s.getState().versions).toHaveLength(0);
    expect(s.approvedText()).toBe('');
  });

  it('ignores results that arrive after a cancel', async () => {
    const { s, provider } = session();
    await s.start();
    s.cancel();
    provider.emitFinal('stale words from the cancelled session');
    expect(s.getState().transcript).toBe('');
    expect(s.getState().interim).toBe('');
  });

  it('a restart after cancel starts from nothing', async () => {
    const { s, provider } = session();
    await s.start();
    provider.emitFinal('old attempt');
    s.cancel();
    await s.start();
    provider.emitFinal('new attempt');
    await s.stop();
    expect(s.approvedText()).toBe('new attempt');
  });
});

describe('R4 — the UI must never say Listening when recognition did not start', () => {
  it('reports an error when the provider refuses to start', async () => {
    const provider = new FakeProvider();
    provider.accepts = false;
    const s = new VoiceSession({ provider, language: 'en-IN', appendMode: 'replace', settleTimeoutMs: 0 });
    await s.start();
    expect(s.getState().status).not.toBe('listening');
    expect(s.getState().status).toBe('error');
    expect(s.getState().error?.code).toBe('provider-unavailable');
  });

  it('drops out of Listening when permission is denied just after start', async () => {
    const { s, provider } = session();
    await s.start();
    expect(s.getState().status).toBe('listening');
    provider.fail({ code: 'permission-denied', message: 'blocked', recoverable: true });
    expect(s.getState().status).toBe('error');
    expect(s.getState().status).not.toBe('listening');
  });

  it('stays Listening for a benign recoverable error such as "no speech"', async () => {
    const { s, provider } = session();
    await s.start();
    provider.fail({ code: 'no-speech', message: 'nothing heard', recoverable: true });
    expect(s.getState().status).toBe('listening');
    expect(s.getState().error?.code).toBe('no-speech');
  });

  it('releases the microphone when the start was refused', async () => {
    const provider = new FakeProvider();
    provider.accepts = false;
    const mic: boolean[] = [];
    const s = new VoiceSession({ provider, language: 'en-IN', appendMode: 'replace', onMicrophoneChange: held => mic.push(held) });
    await s.start();
    expect(mic).toEqual([true, false]);
  });
});
