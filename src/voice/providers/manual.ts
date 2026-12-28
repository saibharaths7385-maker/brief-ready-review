/**
 * Manual provider — the always-available path.
 *
 * It performs no recognition at all; the editor's textarea is the input. It
 * exists so the rest of the application can hold a single provider contract and
 * so capability reporting never has to pretend a microphone exists.
 */
import type { VoiceProvider, VoiceProviderCapabilities } from '../types';

export class ManualProvider implements VoiceProvider {
  readonly id = 'manual' as const;
  readonly label = 'Type or paste the request';

  capabilities(): VoiceProviderCapabilities {
    return {
      id: 'manual',
      label: this.label,
      available: true,
      languages: [],
      processing: 'none',
      codeSwitching: true,
      interimResults: false,
    };
  }

  async start(): Promise<void> { /* nothing to start — no audio involved */ }
  stop(): void { /* no-op */ }
  abort(): void { /* no-op */ }
  onResult(): void { /* no-op */ }
  onError(): void { /* no-op */ }
  onEnd(): void { /* no-op */ }
}

export function createManualProvider(): ManualProvider {
  return new ManualProvider();
}
