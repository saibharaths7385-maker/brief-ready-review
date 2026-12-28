/**
 * Microphone controller — §2 "microphone controller" + "audio capture".
 *
 * One object owns every microphone stream this application opens. That makes
 * the privacy promise checkable rather than aspirational: `release()` stops every
 * track, closes the audio context and cancels the animation frame, and
 * `isHeld()` reports whether anything is still open.
 *
 * The level meter is deliberately separate from recognition: the Web Speech API
 * does not expose audio, so a second stream is opened only to draw the meter, and
 * it is the first thing released when recording stops.
 */

export interface MicrophoneDevice {
  deviceId: string;
  label: string;
}

export interface MicrophoneControllerDeps {
  /** Injected for tests; defaults to navigator.mediaDevices. */
  mediaDevices?: Pick<MediaDevices, 'getUserMedia' | 'enumerateDevices'> | null;
  /** Injected for tests; defaults to window.AudioContext. */
  createContext?: (() => AudioContext) | null;
  requestFrame?: (callback: FrameRequestCallback) => number;
  cancelFrame?: (handle: number) => void;
}

export interface LevelSample {
  /** 0–1 peak amplitude of the current window. */
  peak: number;
}

export class MicrophoneController {
  private deps: MicrophoneControllerDeps;
  private stream: MediaStream | null = null;
  private context: AudioContext | null = null;
  private frame: number | null = null;
  private devices: MicrophoneDevice[] = [];
  private lastError: { code: string; message: string } | null = null;

  constructor(deps: MicrophoneControllerDeps = {}) {
    this.deps = deps;
  }

  private media(): Pick<MediaDevices, 'getUserMedia' | 'enumerateDevices'> | null {
    if (this.deps.mediaDevices !== undefined) return this.deps.mediaDevices;
    if (typeof navigator === 'undefined' || !navigator.mediaDevices) return null;
    return navigator.mediaDevices;
  }

  /** Does this browser expose any microphone at all? */
  canCapture(): boolean {
    return Boolean(this.media());
  }

  isHeld(): boolean {
    return this.stream !== null;
  }

  lastFailure(): { code: string; message: string } | null {
    return this.lastError;
  }

  /** Enumerate inputs; labels only appear after permission has been granted. */
  async listDevices(): Promise<MicrophoneDevice[]> {
    const media = this.media();
    if (!media) return [];
    try {
      const devices = await media.enumerateDevices();
      this.devices = devices
        .filter((device) => device.kind === 'audioinput')
        .map((device, index) => ({ deviceId: device.deviceId, label: device.label || `Microphone ${index + 1}` }));
      return this.devices;
    } catch {
      return this.devices;
    }
  }

  /**
   * Open the microphone. Returns null when it could not be opened, with the
   * reason recorded so the UI can show the truth instead of a spinner.
   */
  async acquire(deviceId?: string | null): Promise<MediaStream | null> {
    const media = this.media();
    if (!media) {
      this.lastError = { code: 'unsupported-browser', message: 'This browser does not expose microphone capture.' };
      return null;
    }
    this.release();
    try {
      const stream = await media.getUserMedia(deviceId ? { audio: { deviceId: { exact: deviceId } } } : { audio: true });
      this.stream = stream;
      this.lastError = null;
      return stream;
    } catch (error) {
      const name = error instanceof Error ? error.name : '';
      this.lastError = name === 'NotAllowedError' || name === 'SecurityError'
        ? { code: 'permission-denied', message: 'Microphone permission was denied. Allow it in the browser’s site settings, or type the request instead.' }
        : name === 'NotFoundError' || name === 'OverconstrainedError'
          ? { code: 'no-microphone', message: 'No microphone was found. Connect one, or type the request instead.' }
          : { code: 'unknown', message: 'The microphone could not be opened.' };
      return null;
    }
  }

  /**
   * Draw the input level. `onSample` is called on every animation frame until the
   * controller is released. Never throws: a failed meter must not block
   * recognition.
   */
  startMeter(onSample: (sample: LevelSample) => void): boolean {
    const stream = this.stream;
    if (!stream) return false;
    const create = this.deps.createContext
      ?? (typeof window !== 'undefined' && window.AudioContext ? () => new window.AudioContext() : null);
    if (!create) return false;
    try {
      const context = create();
      this.context = context;
      const analyser = context.createAnalyser();
      analyser.fftSize = 512;
      context.createMediaStreamSource(stream).connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      const request = this.deps.requestFrame ?? ((callback: FrameRequestCallback) => requestAnimationFrame(callback));
      const tick = () => {
        analyser.getByteTimeDomainData(data);
        let peak = 0;
        for (const sample of data) peak = Math.max(peak, Math.abs(sample - 128) / 128);
        onSample({ peak });
        this.frame = request(tick);
      };
      tick();
      return true;
    } catch {
      return false;
    }
  }

  /** Release everything. Safe to call repeatedly and from an unmount handler. */
  release(): void {
    if (this.frame !== null) {
      (this.deps.cancelFrame ?? cancelAnimationFrame)(this.frame);
      this.frame = null;
    }
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    if (this.context) {
      void this.context.close().catch(() => undefined);
      this.context = null;
    }
  }
}
