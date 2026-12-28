/**
 * Multilingual interface contract.
 *
 * These tests exist because "13 supported languages" is easy to claim and hard
 * to keep true. They measure the shipped catalogs instead of trusting a
 * comment: every advertised locale must carry the full core shell, in its own
 * script, with no copied English, and the coverage report must classify each
 * language no higher than the artifacts justify.
 */
import { describe, expect, it } from 'vitest';
import { CORE_CATALOGS, CORE_KEYS, CORE_LOCALES } from '../src/i18n/core';
import { LOCALES, en, getCatalog, translate, translateOr, type LocaleCode } from '../src/i18n';
import {
  COVERAGE_MATRIX,
  coverage,
  coverageDisclosure,
  coverageSummary,
  interfaceBadge,
} from '../src/i18n/coverage';

/** Unicode block that each locale's own script must occupy. */
const SCRIPT: Partial<Record<LocaleCode, RegExp>> = {
  hi: /[\u0900-\u097F]/,
  mr: /[\u0900-\u097F]/,
  kn: /[\u0C80-\u0CFF]/,
  ta: /[\u0B80-\u0BFF]/,
  te: /[\u0C00-\u0C7F]/,
  ml: /[\u0D00-\u0D7F]/,
  bn: /[\u0980-\u09FF]/,
  gu: /[\u0A80-\u0AFF]/,
  ar: /[\u0600-\u06FF]/,
};

/** Latin-script locales: at least one word must differ from the English text. */
const LATIN: LocaleCode[] = ['es', 'fr', 'de'];

describe('core interface shell — all thirteen locales', () => {
  it('every advertised locale has a core catalog', () => {
    expect(CORE_LOCALES).toHaveLength(LOCALES.length);
    for (const { code } of LOCALES) expect(CORE_CATALOGS[code], code).toBeTruthy();
  });

  it('every core key is present and non-empty in every locale', () => {
    expect(CORE_KEYS.length).toBeGreaterThanOrEqual(30);
    for (const { code } of LOCALES) {
      const catalog = CORE_CATALOGS[code]!;
      for (const key of CORE_KEYS) {
        const value = catalog[key];
        expect(typeof value, `${code}.${key}`).toBe('string');
        expect((value ?? '').trim().length, `${code}.${key}`).toBeGreaterThan(1);
      }
    }
  });

  it('no locale silently reuses the English word-for-word string', () => {
    const untranslated: string[] = [];
    for (const { code } of LOCALES) {
      if (code === 'en') continue;
      const catalog = CORE_CATALOGS[code]!;
      const identical = CORE_KEYS.filter(key => catalog[key] === en[key]);
      /* The product name and a handful of loanwords are legitimately identical,
         but a wholesale copy means the catalog was never translated. */
      if (identical.length > 3) untranslated.push(`${code}: ${identical.join(', ')}`);
    }
    expect(untranslated).toEqual([]);
  });

  it('each locale is written in its own script', () => {
    for (const [code, pattern] of Object.entries(SCRIPT) as [LocaleCode, RegExp][]) {
      const catalog = CORE_CATALOGS[code]!;
      const inScript = CORE_KEYS.filter(key => pattern.test(catalog[key]));
      expect(inScript.length, `${code} script coverage`).toBeGreaterThanOrEqual(CORE_KEYS.length - 2);
    }
  });

  it('latin-script locales are genuinely localised, not English with accents', () => {
    for (const code of LATIN) {
      const catalog = CORE_CATALOGS[code]!;
      const different = CORE_KEYS.filter(key => catalog[key] !== en[key]);
      expect(different.length, code).toBeGreaterThanOrEqual(Math.floor(CORE_KEYS.length * 0.8));
    }
  });

  it('distinguishes the two Devanagari locales instead of duplicating one', () => {
    /* Hindi and Marathi share a script, so a copy-paste error would be invisible
       to the script check above. Pin a few high-traffic labels. */
    const hi = CORE_CATALOGS.hi!;
    const mr = CORE_CATALOGS.mr!;
    expect(hi['nav.overview']).not.toBe(mr['nav.overview']);
    expect(hi['action.save']).not.toBe(mr['action.save']);
    expect(hi['disposition.mandatory']).toBe('अनिवार्य');
    expect(mr['disposition.mandatory']).toBe('अनिवार्य');
    const overlapping = CORE_KEYS.filter(key => hi[key] === mr[key]);
    expect(overlapping.length).toBeLessThan(CORE_KEYS.length / 2);
  });

  it('keeps the product name and the privacy promise intact', () => {
    for (const { code } of LOCALES) {
      const note = CORE_CATALOGS[code]!['privacy.note'];
      expect(note, code).toMatch(/BriefReady/);
      /* The promise is that nothing leaves the browser — the wording must not
         quietly become a server claim. */
      expect(note.toLowerCase()).not.toMatch(/server (receives|stores)/);
    }
  });

  it('is what the translator actually serves — not just a data file', () => {
    for (const { code } of LOCALES) {
      expect(translate(code, 'nav.settings'), code).toBe(CORE_CATALOGS[code]!['nav.settings']);
    }
    /* Fallback still works for a key nobody translated. */
    expect(translateOr('ta', 'brief.section.budget', 'Budget')).toBe('Budget');
    /* …and the English catalog still wins for itself. */
    expect(translate('en', 'nav.settings')).toBe('Settings');
  });

  it('exposes the third language preference in every locale', () => {
    for (const { code } of LOCALES) {
      expect(translate(code, 'language.input').trim().length, code).toBeGreaterThan(2);
    }
  });

  it('merges core strings under each locale catalog without clobbering own keys', () => {
    /* Hindi has its own question templates; those must survive the merge. */
    const hiCatalog = getCatalog('hi');
    expect(Object.keys(hiCatalog).length).toBeGreaterThanOrEqual(CORE_KEYS.length);
    expect(hiCatalog['nav.settings']).toBe(CORE_CATALOGS.hi!['nav.settings']);
    /* A locale with no own catalog is served entirely by core + English fallback. */
    expect(getCatalog('de')['nav.overview']).toBe('Übersicht');
    /* Un-translated keys are not forced into the catalog; `translate` falls back. */
    expect(getCatalog('de')['brief.section.budget']).toBeUndefined();
    expect(translate('de', 'brief.section.budget')).toBe(en['brief.section.budget']);
  });
});

describe('coverage matrix — measured, never overstated', () => {
  it('only a genuinely complete catalog may reach 100%', () => {
    expect(coverage('en').interfacePercent).toBe(100);
    expect(coverage('en').interfaceLevel).toBe('full');
    /* A full interface means every key is translated by a human-authored
       catalog (core shell + own catalog), and the badge follows the number. */
    for (const row of COVERAGE_MATRIX) {
      expect(row.interfaceLevel === 'full', row.code).toBe(row.interfacePercent === 100);
      if (row.interfacePercent === 100) expect(row.fallbackKeys, row.code).toBe(0);
    }
    /* The ten locales added this round are honestly partial, not "full". */
    const partial = COVERAGE_MATRIX.filter(row => row.interfacePercent < 100).map(row => row.code);
    expect(partial.sort()).toEqual(['ar', 'bn', 'de', 'es', 'fr', 'gu', 'kn', 'ml', 'mr', 'ta', 'te']);
  });

  it('"full" is only granted when every English key is translated', () => {
    for (const row of COVERAGE_MATRIX) {
      if (row.interfaceLevel === 'full') {
        expect(row.translatedKeys, row.code).toBe(row.totalKeys);
        expect(row.fallbackKeys, row.code).toBe(0);
      } else {
        expect(row.translatedKeys, row.code).toBeLessThan(row.totalKeys);
      }
      if (row.interfaceLevel === 'core') expect(row.coreKeys).toBe(row.coreTotal);
      expect(row.translatedKeys + row.fallbackKeys, row.code).toBe(row.totalKeys);
    }
  });

  it('every locale carries the translated core shell', () => {
    const withoutCore = COVERAGE_MATRIX.filter(row => row.coreKeys < row.coreTotal);
    expect(withoutCore.map(row => row.code)).toEqual([]);
  });

  it('extraction claims match the engine table list', () => {
    expect(COVERAGE_MATRIX.filter(row => row.extraction).map(row => row.code).sort()).toEqual(
      ['ar', 'bn', 'de', 'en', 'es', 'fr', 'gu', 'hi', 'kn', 'ml', 'mr', 'ta', 'te'],
    );
  });

  it('voice-interpreter claims are stricter than extraction claims', () => {
    const read = COVERAGE_MATRIX.filter(row => row.interpreter).map(row => row.code);
    expect(read).toContain('hi');
    expect(read).toContain('kn');
    expect(read).not.toContain('ar');
    for (const code of read) expect(coverage(code).extraction, code).toBe(true);
    expect(read.length).toBeLessThanOrEqual(COVERAGE_MATRIX.filter(r => r.extraction).length);
  });

  it('badges and disclosures stay honest for each level', () => {
    expect(interfaceBadge('en')).toBe('Full');
    for (const row of COVERAGE_MATRIX.filter(r => r.interfaceLevel === 'core')) {
      expect(interfaceBadge(row.code)).toBe('Core');
      expect(coverageDisclosure(row.code)).toMatch(/core shell translated/i);
    }
    expect(coverageDisclosure('en')).toMatch(/fully translated/i);
    expect(coverageDisclosure('de')).toMatch(/Extraction: deterministic rule table present/);
    expect(coverageDisclosure('ar')).toMatch(/Voice interpreter: does not read this language/);
  });

  it('summarises the matrix in one computed sentence', () => {
    const summary = coverageSummary();
    expect(summary).toMatch(/^13 languages listed/);
    expect(summary).toMatch(/13 with extraction rules/);
    expect(summary).toMatch(/9 read by the voice interpreter/);
  });
});
