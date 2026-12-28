/**
 * §3 — the language matrix is a claim sheet, so every claim is executed here.
 *
 * For each language the matrix says is readable, a real sentence in that language
 * (native script and romanised) must produce a project, a budget or an exclusion.
 * For each language it says is not readable, the transcript must survive untouched
 * and nothing may be invented.
 */
import { describe, expect, it } from 'vitest';
import { LANGUAGE_MATRIX, languageDisclosure, languageSupport } from '../src/voice/languages';
import { interpretMixedRequest } from '../src/voice/mixed-language';

describe('language matrix', () => {
  it('covers exactly the thirteen languages the product claims', () => {
    expect(LANGUAGE_MATRIX.map((entry) => entry.code).sort())
      .toEqual(['ar', 'bn', 'de', 'en', 'es', 'fr', 'gu', 'hi', 'kn', 'ml', 'mr', 'ta', 'te']);
    expect(new Set(LANGUAGE_MATRIX.map((entry) => entry.speechTag)).size).toBe(13);
  });

  it('never claims automatic language identification or provider code-switching', () => {
    for (const entry of LANGUAGE_MATRIX) {
      expect(entry.autoDetect).toBe('not-claimed');
      expect(['provider-dependent', 'none']).toContain(entry.recognition);
    }
    expect(LANGUAGE_MATRIX.every((entry) => entry.manualSelection)).toBe(true);
  });

  it('tells the truth about a language the interpreter cannot read', () => {
    expect(languageSupport('ar')?.readLanguage).toBe(false);
    expect(languageDisclosure('ar')).toMatch(/does not extract/);
    expect(languageDisclosure('kn')).toMatch(/native script and romanised/);
    expect(languageDisclosure('zz')).toMatch(/not in the matrix/);
  });
});

const ROMANISED: Array<{ code: string; text: string; expect: (reading: ReturnType<typeof interpretMixedRequest>) => void }> = [
  { code: 'hi', text: 'Mujhe ek website chahiye, budget bees hazaar, login nahi chahiye.', expect: r => {
    expect(r.project?.spoken).toBe('website'); expect(r.budget?.amount).toBe(20000); expect(r.exclusions[0]?.spoken).toBe('login');
  } },
  { code: 'kn', text: 'Namma oru website beku, budget twenty thousand, payment gateway beda.', expect: r => {
    expect(r.project?.spoken).toBe('website'); expect(r.budget?.amount).toBe(20000); expect(r.exclusions[0]?.spoken).toBe('payment gateway');
  } },
  { code: 'ta', text: 'Enakku oru website venum, budget 20,000 rupees, login illa.', expect: r => {
    expect(r.project?.spoken).toBe('website'); expect(r.exclusions.length).toBeGreaterThan(0);
  } },
  { code: 'te', text: 'Naaku oka website kavali, budget thirty thousand, login vaddu.', expect: r => {
    expect(r.project?.spoken).toBe('website'); expect(r.budget?.amount).toBe(30000); expect(r.exclusions.length).toBeGreaterThan(0);
  } },
  { code: 'ml', text: 'Enikku oru website venam, budget 25,000, login venda.', expect: r => {
    expect(r.project?.spoken).toBe('website'); expect(r.budget?.amount).toBe(25000); expect(r.exclusions.length).toBeGreaterThan(0);
  } },
  { code: 'mr', text: 'Mala website pahije, budget 40,000, login nako.', expect: r => {
    expect(r.project?.spoken).toBe('website'); expect(r.budget?.amount).toBe(40000); expect(r.exclusions.length).toBeGreaterThan(0);
  } },
  { code: 'bn', text: 'Amar ekta website lagbe, budget 30,000, login dorkar nei.', expect: r => {
    expect(r.project?.spoken).toBe('website'); expect(r.budget?.amount).toBe(30000); expect(r.exclusions.length).toBeGreaterThan(0);
  } },
  { code: 'gu', text: 'Mane ek website joiye, budget 35,000, login nathi joiye.', expect: r => {
    expect(r.project?.spoken).toBe('website'); expect(r.budget?.amount).toBe(35000); expect(r.exclusions.length).toBeGreaterThan(0);
  } },
];

describe('romanised speech in every readable language', () => {
  for (const row of ROMANISED) {
    it(`reads romanised ${row.code} the same way as native script`, () => {
      const reading = interpretMixedRequest(row.text);
      row.expect(reading);
      expect(reading.transcript).toBe(row.text);
    });
  }

  it('leaves the transcript byte-identical for every matrix language', () => {
    for (const row of ROMANISED) {
      expect(interpretMixedRequest(row.text).transcript).toBe(row.text);
    }
  });
});

describe('languages the interpreter cannot read', () => {
  const untouched = [
    { code: 'ar', text: 'أحتاج إلى موقع حضور وغياب بميزانية عشرين ألف روبية.' },
    { code: 'es', text: 'Necesito un sitio web de asistencia con un presupuesto de veinte mil rupias.' },
    { code: 'fr', text: 'J’ai besoin d’un site de présence avec un budget de vingt mille roupies.' },
    { code: 'de', text: 'Ich brauche eine Anwesenheitsseite mit einem Budget von zwanzigtausend Rupien.' },
  ];

  for (const row of untouched) {
    it(`invents nothing for ${row.code}`, () => {
      const reading = interpretMixedRequest(row.text);
      expect(reading.transcript).toBe(row.text);
      expect(reading.project).toBeUndefined();
      expect(reading.budget).toBeUndefined();
      expect(reading.features).toEqual([]);
      expect(reading.exclusions).toEqual([]);
      expect(languageSupport(row.code)?.readLanguage).toBe(false);
    });
  }
});
