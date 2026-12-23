/**
 * Modular i18n — interface localization is separate from the deterministic
 * analysis rules and from any optional machine translation. Each locale has
 * an honest `capability` indicator:
 *   - 'full' : interface + language-specific extraction rules
 *   - 'rules': interface + language detection + partial extraction keywords
 *   - 'ui'   : interface translation + input detection only
 * The engine never claims multilingual extraction it does not have.
 */
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { hi } from './hi';

export type LocaleCode =
  | 'en' | 'hi' | 'kn' | 'te' | 'ta' | 'ml' | 'mr' | 'bn' | 'gu'
  | 'es' | 'fr' | 'de' | 'ar';

export type LocaleCapability = 'full' | 'ui' | 'rules' | 'detection';

/** Honest one-word badge for a capability value. */
export function capabilityLabel(capability: LocaleCapability): string {
  return { full: 'Full', ui: 'UI', rules: 'Rules', detection: 'Detect' }[capability];
}

export interface LocaleInfo {
  code: LocaleCode;
  /** English name. */
  label: string;
  /** Native name. */
  native: string;
  dir: 'ltr' | 'rtl';
  capability: LocaleCapability;
}

export const LOCALES: LocaleInfo[] = [
  { code: 'en', label: 'English', native: 'English', dir: 'ltr', capability: 'full' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी', dir: 'ltr', capability: 'ui' },
  { code: 'kn', label: 'Kannada', native: 'ಕನ್ನಡ', dir: 'ltr', capability: 'detection' },
  { code: 'te', label: 'Telugu', native: 'తెలుగు', dir: 'ltr', capability: 'detection' },
  { code: 'ta', label: 'Tamil', native: 'தமிழ்', dir: 'ltr', capability: 'detection' },
  { code: 'ml', label: 'Malayalam', native: 'മലയാളം', dir: 'ltr', capability: 'detection' },
  { code: 'mr', label: 'Marathi', native: 'मराठी', dir: 'ltr', capability: 'detection' },
  { code: 'bn', label: 'Bengali', native: 'বাংলা', dir: 'ltr', capability: 'detection' },
  { code: 'gu', label: 'Gujarati', native: 'ગુજરાતી', dir: 'ltr', capability: 'detection' },
  { code: 'es', label: 'Spanish', native: 'Español', dir: 'ltr', capability: 'rules' },
  { code: 'fr', label: 'French', native: 'Français', dir: 'ltr', capability: 'rules' },
  { code: 'de', label: 'German', native: 'Deutsch', dir: 'ltr', capability: 'rules' },
  { code: 'ar', label: 'Arabic', native: 'العربية', dir: 'rtl', capability: 'detection' }
];

export function localeInfo(code: string): LocaleInfo {
  return LOCALES.find(l => l.code === code) ?? LOCALES[0];
}

/* ── Catalogs ─────────────────────────────────────────────────────── */

export type Catalog = Record<string, string>;

/**
 * English source catalog. All other locales fall back to these keys, so a
 * missing translation degrades to English instead of showing raw keys.
 */
export const en: Catalog = {
  /* shell */
  'app.tagline': 'Clear scope. Better starts.',
  'nav.overview': 'Overview',
  'nav.analysis': 'Analysis studio',
  'nav.brief': 'Project brief',
  'nav.deliverables': 'Deliverables',
  'nav.questions': 'Clarification questions',
  'nav.risks': 'Risk analysis',
  'nav.projects': 'Saved projects',
  'nav.settings': 'Settings',
  'nav.more': 'More',
  'action.newAnalysis': 'New analysis',
  'action.newProject': 'New project',
  'action.openPalette': 'Search or jump to…',
  'action.collapse': 'Collapse sidebar',
  'action.expand': 'Expand sidebar',
  'action.back': 'Back',
  'action.export': 'Export',
  'action.copy': 'Copy',
  'action.save': 'Save',
  'action.cancel': 'Cancel',
  'action.delete': 'Delete',
  'action.rename': 'Rename',
  'action.duplicate': 'Duplicate',
  'action.print': 'Print preview',
  'action.download': 'Download',
  'action.analyze': 'Analyze request',
  'action.startAnalysis': 'Start analysis',
  'privacy.note': 'Your client messages stay in this browser. BriefReady does not send them to a server.',
  'palette.title': 'Command palette',
  'palette.hint': 'Type a page, project or action…',
  'theme.label': 'Theme',
  'theme.light': 'Light',
  'theme.dark': 'Dark',
  'theme.midnight': 'Midnight',
  'theme.warm': 'Warm neutral',
  'theme.contrast': 'High contrast',
  'theme.system': 'System',
  'font.size': 'Text size',
  'font.style': 'Text style',
  'font.sans': 'Sans',
  'font.serif': 'Serif',
  'font.mono': 'Mono',
  'language.interface': 'Interface language',
  'language.brief': 'Brief language',
  'language.auto': 'Detected from input',
  'language.capability': 'Capability',
  /* overview */
  'overview.hero.title': 'Turn vague requests into',
  'overview.hero.subtitle': 'a brief you can defend.',
  'overview.sample': 'Choose sample request',
  'overview.quickActions': 'Quick actions',
  'overview.recent': 'Recently analyzed',
  'overview.stats.requirements': 'Requirements tracked',
  'overview.stats.confirmed': 'Confirmed requirements',
  'overview.stats.unresolved': 'Unresolved decisions',
  'overview.stats.questions': 'Critical questions',
  'overview.activity': 'Recent activity',
  'overview.noProjects': 'No projects yet — start your first analysis.',
  /* categories */
  'category.objective': 'Objective',
  'category.features': 'Features',
  'category.pages': 'Pages',
  'category.functional': 'Functional',
  'category.nonfunctional': 'Non-functional',
  'category.technology': 'Technology',
  'category.platform': 'Platform',
  'category.budget': 'Budget',
  'category.timeline': 'Timeline',
  'category.audience': 'Audience',
  'category.deliverables': 'Deliverables',
  'category.design': 'Design',
  'category.content': 'Content',
  'category.integrations': 'Integrations',
  'category.constraints': 'Constraints',
  'category.acceptance': 'Acceptance',
  'category.commercial': 'Commercial',
  'category.responsibility': 'Responsibility',
  /* statuses */
  'status.confirmed': 'Confirmed',
  'status.unclear': 'Unclear',
  'disposition.mandatory': 'Mandatory',
  'disposition.optional': 'Optional',
  'disposition.conditional': 'Conditional',
  'disposition.excluded': 'Excluded',
  'disposition.deferred': 'Deferred',
  'disposition.proposed': 'Proposed',
  'disposition.undecided': 'Undecided',
  /* common */
  'common.none': 'None',
  'common.loading': 'Loading…',
  'common.scoreNote': 'Information completeness — not a probability of success.',
  'brief.downloadCta': 'Download your report',
  'brief.downloadHint': 'Export the finished brief as Markdown or JSON, or print it to PDF.',
  /* brief section titles (createBrief) */
  'brief.section.objective': 'Objective',
  'brief.section.audience': 'Target audience',
  'brief.section.confirmed': 'Confirmed requirements',
  'brief.section.unclear': 'Unclear requirements',
  'brief.section.functional': 'Functional requirements',
  'brief.section.nonfunctional': 'Nonfunctional requirements',
  'brief.section.scope': 'Scope',
  'brief.section.constraints': 'Constraints',
  'brief.section.deliverables': 'Deliverables',
  'brief.section.budget': 'Budget',
  'brief.section.commercial': 'Commercial terms',
  'brief.section.stakeholders': 'Stakeholders',
  'brief.section.responsibilities': 'Responsibilities',
  'brief.section.timeline': 'Timeline',
  'brief.section.questions': 'Unresolved questions',
  'brief.section.acceptance': 'Acceptance criteria',
  'brief.section.risks': 'Risks (assessments)',
  'brief.section.suggestions': 'Suggestions (not client-approved)',
  /* brief inline labels (exact current English) */
  'brief.label.unclear': ' [Unclear — needs clarification]',
  'brief.label.optional': ' [Optional — not a commitment]',
  'brief.label.conditional': ' [Conditional]',
  'brief.label.unresolved': ' [Unresolved — needs a decision]',
  'brief.label.source': ' — Source: ',
  'brief.label.none': 'None detected',
  'brief.label.notProvided': 'Not Provided',
  'brief.label.undecided': 'UNDECIDED',
  /* multilingual honesty */
  'i18n.extractionUnavailable': 'This request is not in English, so automatic requirement extraction is not available for it yet. Translate it to English first, or record requirements manually in the message box.'
};

/** Per-locale catalogs are registered here as they are authored. */
const CATALOGS: Partial<Record<LocaleCode, Catalog>> = { en, hi };

/** Register a locale catalog (used by hi.ts and future locales). */
export function registerCatalog(locale: LocaleCode, catalog: Catalog): void {
  CATALOGS[locale] = catalog;
}

export function getCatalog(locale: string): Catalog {
  return CATALOGS[locale as LocaleCode] ?? en;
}

export function translate(locale: string, key: string, vars?: Record<string, string | number>): string {
  const entry = getCatalog(locale)[key] ?? en[key] ?? key;
  if (!vars) return entry;
  return entry.replace(/\{(\w+)\}/g, (match, name) => (name in vars ? String(vars[name]) : match));
}

/**
 * Translate `key`, but fall back to the supplied English string (never to the
 * raw key) when no translation exists — partial translation stays honest.
 */
export function translateOr(locale: string, key: string, fallback: string, vars?: Record<string, string | number>): string {
  const entry = getCatalog(locale)[key] ?? (locale === 'en' ? en[key] : undefined);
  if (entry === undefined) return fallback;
  if (!vars) return entry;
  return entry.replace(/\{(\w+)\}/g, (match, name) => (name in vars ? String(vars[name]) : match));
}

/* ── React binding ────────────────────────────────────────────────── */

interface I18nValue {
  locale: string;
  setLocale: (locale: string) => void;
  briefLocale: string;
  setBriefLocale: (locale: string) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ locale, briefLocale, onLocale, onBriefLocale, children }: {
  locale: string; briefLocale: string;
  onLocale: (locale: string) => void; onBriefLocale: (locale: string) => void;
  children: ReactNode;
}) {
  const value = useMemo<I18nValue>(() => ({
    locale, briefLocale, onLocale,
    setLocale: onLocale,
    setBriefLocale: onBriefLocale,
    t: (key, vars) => translate(locale, key, vars)
  }), [locale, briefLocale, onLocale, onBriefLocale]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}

export function useT(): I18nValue['t'] {
  return useI18n().t;
}

