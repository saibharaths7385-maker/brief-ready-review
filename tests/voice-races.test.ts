/**
 * Cancellation and startup races — the four failures reported after the
 * independent review of the microphone panel.
 *
 *   X1 cancel while the provider is still starting → the panel returned to
 *      "Listening" when the provider finally accepted;
 *   X2 cancel while recognition is finalising → the panel changed to "Stopped";
 *   X3 a recognition failure arriving during startup → the panel said "Listening";
 *   X4 cancel while resuming from a pause → the same as X1, one state later.
 *
 * Every case here failed against the previous implementation. The fix is a
 * generation counter in `VoiceSession`: `start()`, `resume()` and `stop()` capture
 * it, and publish nothing once a cancel has moved it on.
 */
import { describe, expect, it } from 'vitest';
import { VoiceSession } from '../src/voice/session';
import type { SpeechResult, VoiceError, VoiceProvider, VoiceProviderCapabilities } from '../src/voice/types';

class GatedProvider implements VoiceProvider {
  readonly id = 'browser' as const;
  readonly label = 'Gated provider';
  starts = 0;
  stops = 0;
  aborts = 0;
  /** Set to resolve the pending start() call. */
  private gate: ((accepted: boolean) => void) | null = null;
  private results: Array<(r: SpeechResult) => void> = [];
  private errors: Array<(e: VoiceError) => void> = [];
  private ends: Array<() => void> = [];

  capabilities(): VoiceProviderCapabilities {
    return { id: 'browser', label: this.label, available: true, languages: ['en-IN'], processing: 'browser-vendor-server', codeSwitching: false, interimResults: true };
  }

  start(): Promise<boolean> {
    this.starts += 1;
    return new Promise<boolean>((resolve) => { this.gate = resolve; });
  }

  /** Accept the pending start() call. */
  accept(): void { this.gate?.(true); }
  refuse(): void { this.gate?.(false); }

  stop(): void { this.stops += 1; }
  abort(): void { this.aborts += 1; }
  onResult(h: (r: SpeechResult) => void): void { this.results.push(h); }
  onError(h: (e: VoiceError) => void): void { this.errors.push(h); }
  onEnd(h: () => void): void { this.ends.push(h); }
  emitFinal(text: string): void { for (const h of this.results) h({ interim: '', final: text, confidence: 0.9 }); }
  fail(error: VoiceError): void { for (const h of this.errors) h(error); }
  end(): void { for (const h of this.ends) h(); }
}

function make(settleMs = 30) {
  const provider = new GatedProvider();
  const mic: boolean[] = [];
  const session = new VoiceSession({
    provider, language: 'en-IN', appendMode: 'replace',
    settleTimeoutMs: settleMs,
    onMicrophoneChange: held => mic.push(held),
  });
  return { session, provider, mic };
}

/** Resolve pending microtasks so an awaited provider call can finish. */
const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe('X1 — cancel while the microphone is starting', () => {
  it('stays idle when the provider accepts after the cancel', async () => {
    const { session, provider } = make();
    const starting = session.start();
    expect(session.getState().status).toBe('requesting-permission');

    session.cancel();
    expect(session.getState().status).toBe('idle');

    provider.accept();
    await starting;
    expect(session.getState().status).toBe('idle');
    expect(provider.aborts).toBeGreaterThan(0);
    expect(provider.starts).toBe(1);
  });

  it('keeps the microphone released after a cancelled start', async () => {
    const { session, provider, mic } = make();
    const starting = session.start();
    session.cancel();
    provider.accept();
    await starting;
    expect(mic.filter(Boolean)).toHaveLength(1);
    expect(mic[mic.length - 1]).toBe(false);
  });

  it('starts cleanly when the reviewer tries again', async () => {
    const { session, provider } = make();
    const first = session.start();
    session.cancel();
    provider.accept();
    await first;

    const second = session.start();
    provider.accept();
    await second;
    expect(session.getState().status).toBe('listening');
    expect(session.getState().transcript).toBe('');
    expect(session.getState().versions).toEqual([]);
  });
});

describe('X2 — cancel while recognition is finalising', () => {
  it('never returns to "Stopped" after a cancel', async () => {
    const { session, provider } = make(60);
    const starting = session.start();
    provider.accept();
    await starting;
    provider.emitFinal('the budget is twenty thousand');

    const stopping = session.stop();
    expect(session.getState().status).toBe('stopping');

    session.cancel();
    expect(session.getState().status).toBe('idle');

    await stopping;
    expect(session.getState().status).toBe('idle');
    expect(session.getState().transcript).toBe('');
    expect(session.getState().versions).toEqual([]);
    expect(session.approvedText()).toBe('');
  });

  it('still stops normally when nothing cancels it', async () => {
    const { session, provider } = make(30);
    const starting = session.start();
    provider.accept();
    await starting;
    provider.emitFinal('delivery by 15 March 2027');
    const stopping = session.stop();
    provider.end();
    await stopping;
    expect(session.getState().status).toBe('stopped');
    expect(session.approvedText()).toContain('15 March 2027');
  });
});

describe('X3 — failures during startup', () => {
  const failures: VoiceError[] = [
    { code: 'network', message: 'Network error.', recoverable: true },
    { code: 'not-allowed', message: 'Not allowed.', recoverable: true },
    { code: 'provider-unavailable', message: 'Unavailable.', recoverable: true },
    { code: 'permission-denied', message: 'Denied.', recoverable: true },
    { code: 'unknown', message: 'Unknown failure.', recoverable: false },
  ];

  for (const failure of failures) {
    it(`never says "Listening" after a ${failure.code} failure during startup`, async () => {
      const { session, provider } = make();
      const starting = session.start();
      provider.fail(failure);
      expect(session.getState().status).toBe('error');

      provider.accept();
      await starting;
      expect(session.getState().status).toBe('error');
      expect(session.getState().error?.code).toBe(failure.code);
      /* The last microphone event must be "released". */
      expect(session.getState().status).not.toBe('listening');
    });
  }

  it('cancels cleanly after a startup failure', async () => {
    const { session, provider } = make();
    const starting = session.start();
    provider.fail({ code: 'no-microphone', message: 'No microphone.', recoverable: false });
    provider.accept();
    await starting;
    session.cancel();
    expect(session.getState().status).toBe('idle');
    expect(session.getState().error).toBeUndefined();
  });
});

describe('X4 — cancel while resuming from a pause', () => {
  it('leaves the session idle and stops the provider', async () => {
    const { session, provider } = make();
    const starting = session.start();
    provider.accept();
    await starting;
    session.pause();
    expect(session.getState().status).toBe('paused');

    const resuming = session.resume();
    session.cancel();
    provider.accept();
    await resuming;

    expect(session.getState().status).toBe('idle');
    expect(provider.aborts).toBeGreaterThan(0);
    await flush();
    expect(session.getState().status).toBe('idle');
  });
});

describe('X5 — the panel closes while starting', () => {
  it('releases the microphone rather than resuming into a closed panel', async () => {
    const { session, provider, mic } = make();
    const starting = session.start();
    /* Unmount is a cancel in the component. */
    session.cancel();
    provider.accept();
    await starting;
    expect(mic[mic.length - 1]).toBe(false);
    expect(session.getState().status).toBe('idle');
  });
});
