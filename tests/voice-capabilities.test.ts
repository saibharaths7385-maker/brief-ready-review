/**
 * V02 / V03 — capability honesty.
 *
 * The failure this suite exists to prevent: reporting voice support because the
 * *text engine* knows a language. Speech recognition support is the provider's
 * claim only, and when no provider exists the UI must say so rather than
 * showing a microphone that cannot work.
 */
import { describe, expect, it } from 'vitest';
import {
  audioConstraints, buildCapabilityReport, detectVoiceEnvironment, listInputDevices,
  pickInputDevice, providerSupportsLocale, recognitionTag,
  type VoiceEnvironment,
} from '../src/voice/capabilities';
import { LOCALES } from '../src/i18n';

const bare: VoiceEnvironment = {
  speechRecognition: false, microphoneApi: false, audioContext: false, secureContext: false, mediaRecorder: false,
};
const chromium: VoiceEnvironment = {
  speechRecognition: true, recognitionName: 'webkitSpeechRecognition', microphoneApi: true,
  audioContext: true, secureContext: true, mediaRecorder: true,
};

describe('detectVoiceEnvironment', () => {
  it('reports nothing available in a non-browser environment', () => {
    const env = detectVoiceEnvironment(undefined);
    expect(env.speechRecognition).toBe(false);
    expect(env.microphoneApi).toBe(false);
  });

  it('detects the webkit-prefixed constructor real browsers expose', () => {
    class FakeRecognition {}
    const env = detectVoiceEnvironment({
      webkitSpeechRecognition: FakeRecognition,
      AudioContext: class {} as unknown as typeof AudioContext,
      navigator: { mediaDevices: { getUserMedia: () => Promise.reject(new Error('n/a')) } } as unknown as Navigator,
    });
    expect(env.speechRecognition).toBe(true);
    expect(env.recognitionName).toBe('webkitSpeechRecognition');
    expect(env.microphoneApi).toBe(true);
  });
});

describe('buildCapabilityReport', () => {
  it('falls back to manual entry without claiming a microphone exists', () => {
    const report = buildCapabilityReport(bare);
    expect(report.preferred).toBe('manual');
    expect(report.canRecord).toBe(false);
    expect(report.summary).toContain('unavailable');
    expect(report.providers.find(p => p.id === 'browser')?.available).toBe(false);
    expect(report.providers.find(p => p.id === 'browser')?.reason).toContain('Type or paste');
  });

  it('does not offer recording when only MediaRecorder exists', () => {
    const report = buildCapabilityReport({ ...bare, microphoneApi: true, secureContext: true, mediaRecorder: true });
    expect(report.canRecord).toBe(false);
    expect(report.summary).toContain('unavailable');
  });

  it('prefers browser recognition when it is genuinely available', () => {
    const report = buildCapabilityReport(chromium);
    expect(report.preferred).toBe('browser');
    expect(report.canRecord).toBe(true);
    expect(report.summary).toContain('available');
  });

  it('always discloses that browser recognition is sent to the browser vendor', () => {
    const report = buildCapabilityReport(chromium);
    expect(report.providers.find(p => p.id === 'browser')?.processing).toBe('browser-vendor-server');
    expect(report.disclosures.join(' ')).toContain('browser vendor');
    expect(report.disclosures.join(' ')).toContain('not a word-for-word recording');
  });

  it('never makes an external paid service a requirement for basic use', () => {
    const report = buildCapabilityReport(chromium);
    const external = report.providers.find(p => p.id === 'external');
    expect(external?.available).toBe(false);
    expect(external?.reason).toContain('never asks for a paid key');
  });
});

describe('microphone device selection', () => {
  const devices = [
    { kind: 'audiooutput', deviceId: 'speaker', label: 'Speakers' },
    { kind: 'audioinput', deviceId: 'default', label: 'Default microphone' },
    { kind: 'audioinput', deviceId: 'usb1', label: 'USB headset' },
  ];

  it('lists only input devices and labels unnamed ones', () => {
    const inputs = listInputDevices(devices);
    expect(inputs.map(d => d.deviceId)).toEqual(['default', 'usb1']);
    expect(listInputDevices([{ kind: 'audioinput', deviceId: 'x', label: '' }])[0]?.label).toBe('Microphone 1');
  });

  it('honours a chosen device and falls back to the default', () => {
    expect(pickInputDevice(listInputDevices(devices), 'usb1')?.label).toBe('USB headset');
    expect(pickInputDevice(listInputDevices(devices), 'missing')?.deviceId).toBe('default');
    expect(pickInputDevice([], 'usb1')).toBeNull();
  });

  it('builds constraints that never silently fall back to another device', () => {
    expect(audioConstraints('usb1')).toEqual({ audio: { deviceId: { exact: 'usb1' } } });
    expect(audioConstraints(null)).toEqual({ audio: true });
  });
});

describe('provider language claims', () => {
  it('maps every supported app locale to a BCP-47 recognition tag', () => {
    for (const locale of LOCALES) {
      expect(recognitionTag(locale.code)).toMatch(/^[a-z]{2}-[A-Z]{2}$/);
    }
    expect(recognitionTag('hi')).toBe('hi-IN');
  });

  it('does not treat the text engine’s languages as recognition support', () => {
    const report = buildCapabilityReport(bare);
    /* The app can extract 13 languages, but no provider is available here. */
    expect(LOCALES.length).toBe(13);
    expect(providerSupportsLocale(report, 'browser', 'hi')).toBe(false);
    expect(providerSupportsLocale(report, 'manual', 'en')).toBe(false);
  });

  it('only claims the languages the provider lists', () => {
    const report = buildCapabilityReport(chromium);
    expect(providerSupportsLocale(report, 'browser', 'en')).toBe(true);
    expect(providerSupportsLocale(report, 'browser', 'kn')).toBe(true);
  });
});
