/**
 * Round 3 regression guard — multilingual exclusions and required-feature recall.
 *
 * Independent testing of the delivered build found that only 130 of 195 explicit
 * exclusions were recognised, and that 294 of 1014 expected feature markers were
 * never extracted. Both defects were traced to the locale rule tables (missing
 * negation forms, missing object nouns) and to the shared classifier, not to the
 * corpus. This file locks the corrected behaviour in place:
 *
 *   1. every gold exclusion must be *named* by a requirement marked `excluded`
 *      (entity-level, not "some exclusion exists somewhere");
 *   2. excluded wording must never reach a requirement that is not marked
 *      `excluded` — a negative requirement may never become an approved feature;
 *   3. every gold feature marker must appear in at least one requirement, in all
 *      thirteen languages;
 *   4. nothing may be invented: requirement text and evidence spans must come
 *      from the request, character for character.
 *
 * The corpus lives in `evaluation/` and is the same data the published metrics
 * are computed from, so a regression here is a regression in the reported
 * numbers, not a private test fixture.
 */
import { describe, expect, it } from 'vitest';
import { CORPUS } from '../evaluation/corpus';
import { analyzeRequest } from '../src/engine/analyze';
import { runEvaluation } from '../evaluation/metrics';

const LANGS = ['en', 'hi', 'kn', 'ta', 'te', 'ml', 'mr', 'bn', 'gu', 'ar', 'es', 'fr', 'de'] as const;

const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();

interface Seen {
  language: string;
  id: string;
  text: string;
  excluded: string[];
  unexcluded: string[];
  all: string[];
}

const analysed = new Map<string, Seen>();

for (const item of CORPUS) {
  const analysis = analyzeRequest(item.text, null, 'audit', item.language);
  const excluded = analysis.requirements.filter(r => r.excluded === true).map(r => norm(r.text));
  const unexcluded = analysis.requirements.filter(r => r.excluded !== true).map(r => norm(r.text));
  analysed.set(item.id, {
    language: item.language,
    id: item.id,
    text: item.text,
    excluded,
    unexcluded,
    all: analysis.requirements.map(r => norm(r.text)),
  });
}

describe('Round 3 · explicit exclusions are named and never approved', () => {
  for (const language of LANGS) {
    it(`${language}: every excluded entity is carried by an excluded requirement`, () => {
      const failures: string[] = [];
      for (const item of CORPUS) {
        if (item.language !== language || !item.gold.exclusion) continue;
        const seen = analysed.get(item.id)!;
        const marker = norm(item.gold.exclusion);
        if (!seen.excluded.some(text => text.includes(marker))) {
          failures.push(`${item.id}: "${item.gold.exclusion}" not named by any excluded requirement`);
        }
      }
      expect(failures).toEqual([]);
    });

    it(`${language}: excluded wording never reaches an approved requirement`, () => {
      const failures: string[] = [];
      for (const item of CORPUS) {
        if (item.language !== language || !item.gold.exclusion) continue;
        const seen = analysed.get(item.id)!;
        const marker = norm(item.gold.exclusion);
        if (seen.unexcluded.some(text => text.includes(marker))) {
          failures.push(`${item.id}: excluded "${item.gold.exclusion}" appears unmarked`);
        }
      }
      expect(failures).toEqual([]);
    });
  }
});

describe('Round 3 · required features are all extracted', () => {
  for (const language of LANGS) {
    it(`${language}: every expected feature marker is present`, () => {
      const failures: string[] = [];
      for (const item of CORPUS) {
        if (item.language !== language) continue;
        const seen = analysed.get(item.id)!;
        for (const marker of item.gold.features) {
          if (!seen.all.some(text => text.includes(norm(marker)))) {
            failures.push(`${item.id}: marker "${marker}" missing`);
          }
        }
      }
      expect(failures).toEqual([]);
    });
  }
});

describe('Round 3 · evaluation methodology measures what it claims', () => {
  const report = runEvaluation();

  it('reports entity-level exclusion accuracy, not exclusion presence', () => {
    expect(report.overall.all.exclusionEntityAccuracy).toBe(1);
    expect(report.overall.all.exclusionAccuracy).toBe(1);
  });

  it('reports zero exclusion leaks and zero negated features', () => {
    expect(report.overall.all.exclusionLeaks).toBe(0);
    expect(report.overall.all.negationLeaks).toBe(0);
  });

  it('reports zero fabricated requirements', () => {
    expect(report.overall.all.fabricatedRequirements).toBe(0);
  });

  it('reports exact evidence offsets for every requirement', () => {
    expect(report.overall.all.evidenceOffsetsExact).toBe(1);
  });

  it('keeps the labelled and held-out splits above their floors', () => {
    expect(report.overall.labelled.features.recall).toBeGreaterThanOrEqual(0.95);
    expect(report.overall.unseen.features.recall).toBeGreaterThanOrEqual(0.95);
  });
});
