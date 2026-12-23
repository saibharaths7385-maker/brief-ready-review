/**
 * User settings: theme (6 choices incl. system), typography size/style,
 * and languages. Persisted to localStorage; applied to <html> as data
 * attributes so the whole design system reacts without re-renders.
 */

export type ThemeChoice = 'light' | 'dark' | 'midnight' | 'warm' | 'contrast' | 'system';
export type FontSize = 'sm' | 'md' | 'lg';
export type FontStyle = 'sans' | 'serif' | 'mono';

export interface AppSettings {
  theme: ThemeChoice;
  fontSize: FontSize;
  fontStyle: FontStyle;
  /** Interface language. */
  locale: string;
  /** Language for generated briefs and exports. */
  briefLocale: string;
  sidebarCollapsed: boolean;
}

const KEY = 'briefready.settings';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  fontSize: 'md',
  fontStyle: 'sans',
  locale: 'en',
  briefLocale: 'en',
  sidebarCollapsed: false
};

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
      return { ...DEFAULT_SETTINGS, ...parsed };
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
}

/** Keeps 'system' theme live when the OS preference changes. */
export function watchSystemTheme(onChange: () => void): () => void {
  const query = window.matchMedia?.('(prefers-color-scheme: dark)');
  if (!query) return () => undefined;
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

