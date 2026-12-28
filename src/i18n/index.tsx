/**
 * Modular i18n — interface localization is separate from the deterministic
 * analysis rules and from any optional machine translation. Each locale has
 * an honest `capability` indicator:
 *   - 'full'      : interface translated + language-specific extraction rules
 *   - 'extract'   : extraction rules available (interface stays English)
 *   - 'ui'        : interface translation + input detection only
 *   - 'detection' : language detection only — no interface, no extraction
 * The engine never claims multilingual extraction it does not have.
 */
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { hi } from './hi';
import { kn } from './kn';
import { CORE_CATALOGS } from './core';

export type LocaleCode =
  | 'en' | 'hi' | 'kn' | 'te' | 'ta' | 'ml' | 'mr' | 'bn' | 'gu'
  | 'es' | 'fr' | 'de' | 'ar';

export type LocaleCapability = 'full' | 'extract' | 'ui' | 'detection';

/** Honest one-word badge for a capability value. */
export function capabilityLabel(capability: LocaleCapability): string {
  return { full: 'Full', extract: 'Extract', ui: 'UI', detection: 'Detect' }[capability];
}

/**
 * How deeply a language's extraction has been verified — separate from
 * `capability`, so a rule table that exists but is still early can be shown as
 * early instead of pretending to be equal to the languages with dedicated
 * evaluation suites.
 *   'verified' : own rule table + a dedicated test suite in this repository
 *   'initial'  : own rule table + hand-written cases; no labelled corpus yet
 */
export type LocaleCoverage = 'verified' | 'initial';

export interface LocaleInfo {
  code: LocaleCode;
  /** English name. */
  label: string;
  /** Native name. */
  native: string;
  dir: 'ltr' | 'rtl';
  capability: LocaleCapability;
  coverage: LocaleCoverage;
}

export const LOCALES: LocaleInfo[] = [
  { code: 'en', label: 'English', native: 'English', dir: 'ltr', capability: 'full', coverage: 'verified' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी', dir: 'ltr', capability: 'full', coverage: 'verified' },
  { code: 'kn', label: 'Kannada', native: 'ಕನ್ನಡ', dir: 'ltr', capability: 'extract', coverage: 'verified' },
  { code: 'te', label: 'Telugu', native: 'తెలుగు', dir: 'ltr', capability: 'extract', coverage: 'verified' },
  { code: 'ta', label: 'Tamil', native: 'தமிழ்', dir: 'ltr', capability: 'extract', coverage: 'verified' },
  { code: 'ml', label: 'Malayalam', native: 'മലയാളം', dir: 'ltr', capability: 'extract', coverage: 'verified' },
  { code: 'mr', label: 'Marathi', native: 'मराठी', dir: 'ltr', capability: 'extract', coverage: 'verified' },
  { code: 'bn', label: 'Bengali', native: 'বাংলা', dir: 'ltr', capability: 'extract', coverage: 'initial' },
  { code: 'gu', label: 'Gujarati', native: 'ગુજરાતી', dir: 'ltr', capability: 'extract', coverage: 'initial' },
  { code: 'es', label: 'Spanish', native: 'Español', dir: 'ltr', capability: 'extract', coverage: 'initial' },
  { code: 'fr', label: 'French', native: 'Français', dir: 'ltr', capability: 'extract', coverage: 'initial' },
  { code: 'de', label: 'German', native: 'Deutsch', dir: 'ltr', capability: 'extract', coverage: 'initial' },
  { code: 'ar', label: 'Arabic', native: 'العربية', dir: 'rtl', capability: 'extract', coverage: 'initial' }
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
  'nav.conflicts': 'Conflict center',
  'nav.scope': 'Scope changes',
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
  'language.input': 'Client input language',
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
  'i18n.extractionUnavailable': 'This request is not in a supported extraction language (supported: English, हिन्दी Hindi, ಕನ್ನಡ Kannada, मराठी Marathi, తెలుగు Telugu, தமிழ் Tamil, മലയാളം Malayalam, বাংলা Bengali, ગુજરાતી Gujarati, العربية Arabic, Español Spanish, Français French, Deutsch German). Nothing was extracted — add requirements manually or paste a supported-language translation.',
  'i18n.nothingExtracted': 'No requirements could be extracted from this text yet — add them manually or add more detail to the request.'
};

/** Locale catalogs authored so far. Core shell keys are merged in below. */
const OWN_CATALOGS: Partial<Record<LocaleCode, Catalog>> = { en, hi, kn };

/**
 * Effective catalogs: the translated core shell (`core.ts`) underneath each
 * locale's own catalog. Merging here — rather than inside every consumer —
 * means `t('nav.overview')` is translated in all thirteen languages while a
 * locale that has authored nothing beyond the core shell is still measured as
 * "core" (never "full") by `src/i18n/coverage.ts`.
 */
function buildCatalogs(): Partial<Record<LocaleCode, Catalog>> {
  const out: Partial<Record<LocaleCode, Catalog>> = {};
  for (const { code } of LOCALES) {
    const own = OWN_CATALOGS[code];
    const core = CORE_CATALOGS[code];
    if (own || core) out[code] = { ...(core ?? {}), ...(own ?? {}) } as Catalog;
  }
  return out;
}

const CATALOGS: Partial<Record<LocaleCode, Catalog>> = buildCatalogs();

/** Register (or extend) a locale catalog — core keys are preserved. */
export function registerCatalog(locale: LocaleCode, catalog: Catalog): void {
  OWN_CATALOGS[locale] = { ...(OWN_CATALOGS[locale] ?? {}), ...catalog };
  CATALOGS[locale] = { ...(CORE_CATALOGS[locale] ?? {}), ...OWN_CATALOGS[locale] } as Catalog;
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
  /** Client input language preference ('auto' = detect per message). */
  inputLocale: string;
  briefLocale: string;
  setBriefLocale: (locale: string) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ locale, briefLocale, inputLocale = 'auto', onLocale, onBriefLocale, children }: {
  locale: string; briefLocale: string;
  /** Third, independent preference: the client's language, or 'auto'. */
  inputLocale?: string;
  onLocale: (locale: string) => void; onBriefLocale: (locale: string) => void;
  children: ReactNode;
}) {
  const value = useMemo<I18nValue>(() => ({
    locale, briefLocale, inputLocale, onLocale,
    setLocale: onLocale,
    setBriefLocale: onBriefLocale,
    t: (key, vars) => translate(locale, key, vars)
  }), [locale, briefLocale, inputLocale, onLocale, onBriefLocale]);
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
