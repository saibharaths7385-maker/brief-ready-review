/**
 * User settings: theme (6 choices incl. system), typography size/style, and the
 * three independent language preferences. Persisted to localStorage; applied to
 * <html> as data attributes (plus `dir`/`lang`) so the whole design system
 * reacts without re-renders.
 *
 * The three language preferences are deliberately separate:
 *   locale       — interface language (navigation, labels, buttons)
 *   inputLocale  — the language the client writes or speaks in, or 'auto' to
 *                  detect it per message. Never silently forced to English.
 *   briefLocale  — the language of the generated report and its exports
 */
import { LOCALE_CODES } from './i18n/core';
import { directionOf } from './i18n/format';

export type ThemeChoice = 'light' | 'dark' | 'midnight' | 'warm' | 'contrast' | 'system';
export type FontSize = 'sm' | 'md' | 'lg';
export type FontStyle = 'sans' | 'serif' | 'mono';

export interface AppSettings {
  theme: ThemeChoice;
  fontSize: FontSize;
  fontStyle: FontStyle;
  /** Interface language. */
  locale: string;
  /** Client input language, or 'auto' to detect per message. */
  inputLocale: string;
  /** Language for generated briefs and exports. */
  briefLocale: string;
  sidebarCollapsed: boolean;
}

const KEY = 'briefready.settings';

/** `inputLocale` value meaning "detect the language of each message". */
export const INPUT_LOCALE_AUTO = 'auto';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  fontSize: 'md',
  fontStyle: 'sans',
  locale: 'en',
  inputLocale: INPUT_LOCALE_AUTO,
  briefLocale: 'en',
  sidebarCollapsed: false
};

/** Returns null when the client's language must be detected per message. */
export function resolveInputLocale(settings: AppSettings): string | null {
  return settings.inputLocale === INPUT_LOCALE_AUTO ? null : settings.inputLocale;
}

/** Storage key — exported so tests and the reset action agree on one name. */
export function settingsStoreKey(): string {
  return KEY;
}

const DARK_THEMES: ThemeChoice[] = ['dark', 'midnight', 'contrast'];

function systemPrefersDark(): boolean {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
}

/** Resolves 'system' against the OS preference. */
export function resolveTheme(choice: ThemeChoice): Exclude<ThemeChoice, 'system'> {
  if (choice !== 'system') return choice;
  return systemPrefersDark() ? 'dark' : 'light';
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppSettings>;
      /* Spread fills `inputLocale` for settings saved before it existed;
         the language fields are validated so a stale or hand-edited value can
         never leave the UI pointing at a locale that does not exist. */
      return sanitize({ ...DEFAULT_SETTINGS, ...parsed });
    }
    /* Migrate the legacy single-toggle theme. */
    if (localStorage.getItem('briefready.theme') === 'dark') {
      return { ...DEFAULT_SETTINGS, theme: 'dark' };
    }
  } catch {
    /* Corrupt settings fall back to defaults; projects are untouched. */
  }
  return { ...DEFAULT_SETTINGS };
}

/** Keeps stored settings inside the supported value space. */
export function sanitize(settings: AppSettings): AppSettings {
  const language = (value: string, fallback: string) =>
    LOCALE_CODES.includes(value as never) ? value : fallback;
  const input = settings.inputLocale === INPUT_LOCALE_AUTO
    ? INPUT_LOCALE_AUTO
    : language(settings.inputLocale, INPUT_LOCALE_AUTO);
  return {
    ...settings,
    locale: language(settings.locale, DEFAULT_SETTINGS.locale),
    inputLocale: input,
    briefLocale: language(settings.briefLocale, DEFAULT_SETTINGS.briefLocale),
  };
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* Storage full or blocked — settings simply do not persist. */
  }
}

/** Applies theme/typography/direction to the document root. */
export function applySettings(settings: AppSettings): void {
  const root = document.documentElement;
  const resolved = resolveTheme(settings.theme);
  root.dataset.theme = resolved;
  root.dataset.fontsize = settings.fontSize;
  root.dataset.fontstyle = settings.fontStyle;
  root.classList.toggle('dark', DARK_THEMES.includes(resolved));
  /* Document-level language + direction. Before this, `html[dir='rtl']` in the
     stylesheet never matched anything, so Arabic rendered left-to-right. */
  root.setAttribute('lang', settings.locale);
  root.setAttribute('dir', directionOf(settings.locale));
}

/** Keeps 'system' theme live when the OS preference changes. */
export function watchSystemTheme(onChange: () => void): () => void {
  const query = window.matchMedia?.('(prefers-color-scheme: dark)');
  if (!query) return () => undefined;
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}
