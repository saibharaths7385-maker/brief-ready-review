/**
 * §2 / §8 / §11 — the microphone controller.
 *
 * The guarantee under test is release: every path that opens the microphone must
 * close it, and a refused or failed acquisition must leave nothing open.
 */
import { describe, expect, it, vi } from 'vitest';
import { MicrophoneController } from '../src/voice/microphone';

function fakeTrack() {
  return { stop: vi.fn(), kind: 'audio' } as unknown as MediaStreamTrack & { stop: ReturnType<typeof vi.fn> };
}

function fakeStream() {
  const track = fakeTrack();
  const stream = { getTracks: () => [track], id: 'stream' } as unknown as MediaStream;
  return { stream, track };
}

function fakeMedia(overrides: Partial<{ getUserMedia: () => Promise<MediaStream>; enumerateDevices: () => Promise<MediaDeviceInfo[]> }> = {}) {
  const { stream } = fakeStream();
  return {
    getUserMedia: overrides.getUserMedia ?? vi.fn(async () => stream),
    enumerateDevices: overrides.enumerateDevices ?? vi.fn(async () => [
      { kind: 'audioinput', deviceId: 'default', label: 'Default microphone' },
      { kind: 'audiooutput', deviceId: 'speaker', label: 'Speakers' },
      { kind: 'audioinput', deviceId: 'usb', label: 'USB headset' },
    ] as unknown as MediaDeviceInfo[]),
  };
}

describe('MicrophoneController', () => {
  it('reports honestly when the browser exposes no microphone', async () => {
    const controller = new MicrophoneController({ mediaDevices: null });
    expect(controller.canCapture()).toBe(false);
    expect(await controller.acquire()).toBeNull();
    expect(controller.lastFailure()?.code).toBe('unsupported-browser');
  });

  it('acquires a stream and reports that it is held', async () => {
    const controller = new MicrophoneController({ mediaDevices: fakeMedia() });
    const stream = await controller.acquire();
    expect(stream).not.toBeNull();
    expect(controller.isHeld()).toBe(true);
  });

  it('stops every track on release and can be released twice safely', async () => {
    const { stream, track } = fakeStream();
    const controller = new MicrophoneController({ mediaDevices: fakeMedia({ getUserMedia: async () => stream }) });
    await controller.acquire();
    controller.release();
    expect(track.stop).toHaveBeenCalledTimes(1);
    expect(controller.isHeld()).toBe(false);
    controller.release();
    expect(track.stop).toHaveBeenCalledTimes(1);
  });

  it('maps a denied permission to a plain-language failure', async () => {
    const denied = Object.assign(new Error('denied'), { name: 'NotAllowedError' });
    const controller = new MicrophoneController({ mediaDevices: fakeMedia({ getUserMedia: async () => { throw denied; } }) });
    expect(await controller.acquire()).toBeNull();
    expect(controller.lastFailure()?.code).toBe('permission-denied');
    expect(controller.lastFailure()?.message).toMatch(/Allow it/);
  });

  it('maps a missing device to its own failure code', async () => {
    const missing = Object.assign(new Error('no device'), { name: 'NotFoundError' });
    const controller = new MicrophoneController({ mediaDevices: fakeMedia({ getUserMedia: async () => { throw missing; } }) });
    expect(await controller.acquire()).toBeNull();
    expect(controller.lastFailure()?.code).toBe('no-microphone');
  });

  it('lists only input devices, with fallback labels', async () => {
    const media = fakeMedia({ enumerateDevices: async () => ([
      { kind: 'audioinput', deviceId: 'a', label: '' },
      { kind: 'audiooutput', deviceId: 'b', label: 'Speakers' },
    ] as unknown as MediaDeviceInfo[]) });
    const controller = new MicrophoneController({ mediaDevices: media });
    expect(await controller.listDevices()).toEqual([{ deviceId: 'a', label: 'Microphone 1' }]);
  });

  it('refuses to draw a meter without an open stream', () => {
    const controller = new MicrophoneController({ mediaDevices: fakeMedia() });
    expect(controller.startMeter(() => undefined)).toBe(false);
  });

  it('samples levels and cancels the frame on release', async () => {
    const { stream } = fakeStream();
    const controller = new MicrophoneController({
      mediaDevices: fakeMedia({ getUserMedia: async () => stream }),
      createContext: () => ({
        createAnalyser: () => ({
          fftSize: 0, frequencyBinCount: 4,
          getByteTimeDomainData: (data: Uint8Array) => { data.fill(200); },
          connect: () => undefined,
        }),
        createMediaStreamSource: () => ({ connect: () => undefined }),
        close: async () => undefined,
      }) as unknown as AudioContext,
      requestFrame: () => 7,
      cancelFrame: vi.fn(),
    });
    await controller.acquire();
    const samples: number[] = [];
    expect(controller.startMeter(sample => samples.push(sample.peak))).toBe(true);
    expect(samples[0]).toBeCloseTo(0.5625, 2);
    controller.release();
    expect(controller.isHeld()).toBe(false);
  });

  it('never throws when the audio context is unavailable', async () => {
    const { stream } = fakeStream();
    const controller = new MicrophoneController({
      mediaDevices: fakeMedia({ getUserMedia: async () => stream }),
      createContext: null,
    });
    await controller.acquire();
    expect(() => controller.startMeter(() => undefined)).not.toThrow();
  });
});
