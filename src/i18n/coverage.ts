/**
 * Measured language coverage — a single source of truth for what BriefReady
 * actually does in each language, computed from the shipped artifacts rather
 * than asserted.
 *
 * Three layers are tracked separately on purpose, because they can (and do)
 * differ per language:
 *
 *   1. INTERFACE   — how many interface keys the locale actually translates.
 *                    Measured against the English catalog, so it cannot drift
 *                    from reality when keys are added.
 *   2. EXTRACTION  — a rule table exists in `src/engine/multilingual/` and the
 *                    language is listed in `EXTRACTION_LANGUAGES`.
 *   3. INTERPRETER — the voice/mixed-language interpreter reads this language
 *                    (native script + romanised). `src/voice/languages.ts`.
 *
 * The badges shown in the UI and the claims in the reports read from here, so
 * a language can never be advertised as "full" merely because its name appears
 * in a picker.
 */
import { EXTRACTION_LANGUAGES } from '../engine/multilingual';
import { LANGUAGE_MATRIX } from '../voice/languages';
import { LOCALES, en, getCatalog, type LocaleCode } from './index';
import { CORE_KEYS } from './core';

export type InterfaceLevel = 'full' | 'core' | 'english-only';

export interface LanguageCoverageRow {
  code: LocaleCode;
  label: string;
  native: string;
  dir: 'ltr' | 'rtl';
  /** Interface keys this locale translates itself. */
  translatedKeys: number;
  /** Total interface keys in the English source catalog. */
  totalKeys: number;
  /** Interface keys served by the English fallback. */
  fallbackKeys: number;
  /** 0–100, rounded down — never rounded up into an overstatement. */
  interfacePercent: number;
  interfaceLevel: InterfaceLevel;
  /** Core shell strings present (privacy note, nav, disposition…). */
  coreKeys: number;
  coreTotal: number;
  extraction: boolean;
  interpreter: boolean;
  /** Locale-aware number/date/currency formatting via `Intl`. */
  localizedFormatting: boolean;
}

const EXTRACTION_SET = new Set<string>(EXTRACTION_LANGUAGES);
const INTERPRETER_SET = new Set(
  LANGUAGE_MATRIX.filter(entry => entry.readLanguage).map(entry => entry.code),
);

/** Locales with a native tabular-figure typeface wired in `src/styles`. */
const NATIVE_FONT_SET = new Set<LocaleCode>(['en', 'hi', 'kn', 'ta', 'te', 'ml', 'mr', 'bn', 'gu', 'ar']);

const EN_KEYS = Object.keys(en);

function countTranslated(code: LocaleCode): number {
  const catalog = getCatalog(code);
  if (code === 'en') return EN_KEYS.length;
  return EN_KEYS.filter(key => Object.prototype.hasOwnProperty.call(catalog, key)).length;
}

function countCore(code: LocaleCode): number {
  const catalog = getCatalog(code);
  return CORE_KEYS.filter(key => Object.prototype.hasOwnProperty.call(catalog, key)).length;
}

export function coverageRow(code: LocaleCode): LanguageCoverageRow {
  const info = LOCALES.find(entry => entry.code === code) ?? LOCALES[0];
  const totalKeys = EN_KEYS.length;
  const translatedKeys = countTranslated(code);
  const percent = Math.floor((translatedKeys / totalKeys) * 100);
  const coreKeys = countCore(code);
  const interfaceLevel: InterfaceLevel =
    translatedKeys >= totalKeys ? 'full' : coreKeys >= CORE_KEYS.length ? 'core' : 'english-only';

  return {
    code,
    label: info.label,
    native: info.native,
    dir: info.dir,
    translatedKeys,
    totalKeys,
    fallbackKeys: totalKeys - translatedKeys,
    interfacePercent: percent,
    interfaceLevel,
    coreKeys,
    coreTotal: CORE_KEYS.length,
    extraction: EXTRACTION_SET.has(code),
    interpreter: INTERPRETER_SET.has(code),
    localizedFormatting: typeof Intl !== 'undefined',
  };
}

export const COVERAGE_MATRIX: LanguageCoverageRow[] = LOCALES.map(entry => coverageRow(entry.code));

export function coverage(code: string): LanguageCoverageRow {
  return COVERAGE_MATRIX.find(row => row.code === code) ?? COVERAGE_MATRIX[0];
}

/** Short badge for the language picker. */
export function interfaceBadge(code: string): 'Full' | 'Core' | 'English UI' {
  return { full: 'Full', core: 'Core', 'english-only': 'English UI' }[coverage(code).interfaceLevel] as
    'Full' | 'Core' | 'English UI';
}

/** Long-form, honest disclosure for one locale — used in Settings. */
export function coverageDisclosure(code: string): string {
  const row = coverage(code);
  const parts: string[] = [];
  parts.push(row.interfaceLevel === 'full'
    ? `Interface: fully translated (${row.translatedKeys}/${row.totalKeys} keys).`
    : row.interfaceLevel === 'core'
      ? `Interface: core shell translated (${row.coreKeys}/${row.coreTotal} key labels, ${row.translatedKeys}/${row.totalKeys} total keys; the rest falls back to English).`
      : `Interface: English only (${row.translatedKeys}/${row.totalKeys} keys).`);
  parts.push(row.extraction
    ? 'Extraction: deterministic rule table present; quoted client wording is preserved verbatim.'
    : 'Extraction: not available — text is preserved verbatim and nothing is extracted.');
  parts.push(row.interpreter
    ? 'Voice interpreter: reads native script and romanised forms.'
    : 'Voice interpreter: does not read this language yet; transcripts are kept verbatim.');
  return parts.join(' ');
}

/** Aggregate sentence for reports — computed, never hand-written. */
export function coverageSummary(): string {
  const rows = COVERAGE_MATRIX;
  const full = rows.filter(r => r.interfaceLevel === 'full').length;
  const core = rows.filter(r => r.interfaceLevel === 'core').length;
  const extraction = rows.filter(r => r.extraction).length;
  const interpreter = rows.filter(r => r.interpreter).length;
  return `${rows.length} languages listed · ${full} fully translated interface · ${core} with a translated core shell · ${extraction} with extraction rules · ${interpreter} read by the voice interpreter.`;
}
