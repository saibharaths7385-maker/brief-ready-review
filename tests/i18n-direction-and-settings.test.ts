/**
 * Document-level language wiring and the three independent language preferences.
 *
 * Round 3 shipped `html[dir='rtl']` CSS for Arabic but nothing ever set the
 * `dir` attribute, so the rule was dead and the Arabic interface still rendered
 * left-to-right. These tests pin the wiring at the document root, and pin the
 * three-preference model (interface / client input / report output) as
 * independent settings that migrate cleanly from older stored settings.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  INPUT_LOCALE_AUTO,
  applySettings,
  loadSettings,
  resolveInputLocale,
  saveSettings,
  settingsStoreKey,
  type AppSettings,
} from '../src/settings';
import { LOCALES } from '../src/i18n';
import { directionOf } from '../src/i18n/format';

const base = (patch: Partial<AppSettings> = {}): AppSettings => ({ ...DEFAULT_SETTINGS, ...patch });

beforeEach(() => localStorage.clear());
afterEach(() => {
  document.documentElement.removeAttribute('dir');
  document.documentElement.removeAttribute('lang');
});

describe('document direction follows the interface language', () => {
  it('marks Arabic as right-to-left at the document root', () => {
    applySettings(base({ locale: 'ar' }));
    expect(document.documentElement.getAttribute('dir')).toBe('rtl');
    expect(document.documentElement.getAttribute('lang')).toBe('ar');
  });

  it('keeps left-to-right locales as ltr', () => {
    for (const { code } of LOCALES.filter(l => l.code !== 'ar')) {
      applySettings(base({ locale: code }));
      expect(document.documentElement.getAttribute('dir'), code).toBe('ltr');
      expect(document.documentElement.getAttribute('lang'), code).toBe(code);
    }
  });

  it('switches back to ltr when the interface language changes away from Arabic', () => {
    applySettings(base({ locale: 'ar' }));
    expect(document.documentElement.getAttribute('dir')).toBe('rtl');
    applySettings(base({ locale: 'hi' }));
    expect(document.documentElement.getAttribute('dir')).toBe('ltr');
    expect(document.documentElement.getAttribute('lang')).toBe('hi');
  });

  it('agrees with the formatter direction table for every locale', () => {
    for (const { code } of LOCALES) {
      applySettings(base({ locale: code }));
      expect(document.documentElement.getAttribute('dir'), code).toBe(directionOf(code));
    }
  });

  it('does not let the report language flip the interface direction', () => {
    applySettings(base({ locale: 'en', briefLocale: 'ar' }));
    expect(document.documentElement.getAttribute('dir')).toBe('ltr');
    applySettings(base({ locale: 'ar', briefLocale: 'en' }));
    expect(document.documentElement.getAttribute('dir')).toBe('rtl');
  });
});

describe('three independent language preferences', () => {
  it('defaults to auto-detection for client input', () => {
    expect(DEFAULT_SETTINGS.inputLocale).toBe(INPUT_LOCALE_AUTO);
    expect(DEFAULT_SETTINGS.locale).toBe('en');
    expect(DEFAULT_SETTINGS.briefLocale).toBe('en');
  });

  it('resolves auto to detection, never to a silent English default', () => {
    expect(resolveInputLocale(base())).toBeNull();
    expect(resolveInputLocale(base({ inputLocale: 'ta' }))).toBe('ta');
    expect(resolveInputLocale(base({ inputLocale: 'ar' }))).toBe('ar');
  });

  it('keeps the three preferences independent', () => {
    const settings = base({ locale: 'kn', inputLocale: 'ta', briefLocale: 'hi' });
    expect(settings.locale).toBe('kn');
    expect(settings.inputLocale).toBe('ta');
    expect(settings.briefLocale).toBe('hi');
    saveSettings(settings);
    expect(loadSettings()).toEqual(settings);
  });
});

describe('settings migration from earlier stored shapes', () => {
  it('fills the new input preference for settings saved before it existed', () => {
    localStorage.setItem(settingsStoreKey(), JSON.stringify({
      theme: 'dark', fontSize: 'lg', fontStyle: 'serif', locale: 'hi', briefLocale: 'kn', sidebarCollapsed: true,
    }));
    const loaded = loadSettings();
    expect(loaded.locale).toBe('hi');
    expect(loaded.briefLocale).toBe('kn');
    expect(loaded.inputLocale).toBe(INPUT_LOCALE_AUTO);
    expect(loaded.theme).toBe('dark');
  });

  it('survives corrupt storage without losing the defaults', () => {
    localStorage.setItem(settingsStoreKey(), '{not json');
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('does not persist anything the user did not choose', () => {
    saveSettings(base());
    const raw = localStorage.getItem(settingsStoreKey()) ?? '';
    expect(Object.keys(JSON.parse(raw)).sort()).toEqual(
      ['briefLocale', 'fontSize', 'fontStyle', 'inputLocale', 'locale', 'sidebarCollapsed', 'theme'],
    );
  });
});
