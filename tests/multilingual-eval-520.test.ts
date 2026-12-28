/**
 * The 520-request multilingual evaluation, run as a test.
 *
 * Structure: thirteen languages × (thirty labelled + ten held-out) requests,
 * generated from hand-authored fragments (`evaluation/fragments.ts`) by
 * `evaluation/corpus.ts`. The expectations are read off the fragments, never
 * off engine output.
 *
 * The assertions are floors, deliberately set *below* today's measured values
 * so the suite records regressions without pretending to be a quality target.
 * The measured numbers live in `evaluation/results.json` and are quoted in
 * `MULTILINGUAL_EVALUATION_REPORT.md`.
 */
import { describe, expect, it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CORPUS, LABELLED_TEMPLATES, UNSEEN_TEMPLATES } from '../evaluation/corpus';
import { FRAGMENTS } from '../evaluation/fragments';
import { runEvaluation, toMarkdown, asciiDigits, numbersIn } from '../evaluation/metrics';
import { LOCALES } from '../src/i18n';

const report = runEvaluation();
/** Aggregate over all 520 requests. */
const all = report.overall.all;

describe('corpus construction', () => {
  it('is 520 requests: 30 labelled + 10 held-out for each of the 13 languages', () => {
    expect(CORPUS).toHaveLength(520);
    expect(FRAGMENTS).toHaveLength(13);
    expect(LABELLED_TEMPLATES).toHaveLength(10);
    expect(UNSEEN_TEMPLATES).toHaveLength(10);
    for (const { code } of LOCALES) {
      const own = CORPUS.filter(item => item.language === code);
      expect(own.filter(i => i.split === 'labelled'), code).toHaveLength(30);
      expect(own.filter(i => i.split === 'unseen'), code).toHaveLength(10);
    }
  });

  it('never repeats a request text', () => {
    const texts = new Set(CORPUS.map(item => item.text));
    expect(texts.size).toBe(CORPUS.length);
  });

  it('carries a gold label for every item, with at least one expectation', () => {
    for (const item of CORPUS) {
      const { amount, features, exclusion, deadlineYear, expectConflict, scopeMarker } = item.gold;
      const expectations = [amount, exclusion, deadlineYear, scopeMarker].filter(v => v !== null).length
        + features.length + (expectConflict ? 1 : 0);
      expect(expectations, item.id).toBeGreaterThan(0);
      /* A label must be derivable from the text alone. */
      if (amount !== null) expect(asciiDigits(item.text).replace(/[,\s]/g, ''), item.id).toContain(String(amount));
      if (deadlineYear !== null) expect(asciiDigits(item.text), item.id).toContain(String(deadlineYear));
    }
  });

  it('labels only hold numbers that the request actually states', () => {
    for (const item of CORPUS.filter(i => i.gold.amount !== null)) {
      expect(numbersIn(item.text), item.id).toContain(item.gold.amount!);
    }
  });
});

describe('measured quality (floors, not targets)', () => {
  it('reads the stated budget in at least 90% of the requests that state one', () => {
    expect(all.budget.recall).toBeGreaterThanOrEqual(0.9);
  });

  it('keeps every quote a literal substring of the client text', () => {
    expect(all.evidenceFaithfulness).toBeGreaterThanOrEqual(0.99);
  });

  it('flags contradictions without flooding non-conflicting requests', () => {
    expect(all.conflict.recall).toBeGreaterThanOrEqual(0.9);
    expect(all.conflict.precision).toBeGreaterThanOrEqual(0.85);
  });

  it('captures exclusions and deadlines', () => {
    expect(all.exclusionAccuracy).toBeGreaterThanOrEqual(0.8);
    expect(all.deadlineAccuracy).toBeGreaterThanOrEqual(0.9);
  });

  it('recalls features in every language it claims to extract', () => {
    expect(all.features.recall).toBeGreaterThanOrEqual(0.6);
    for (const [code, block] of Object.entries(report.perLanguage)) {
      expect(block.all.features.recall, code).toBeGreaterThan(0);
      expect(block.all.averageRequirements, code).toBeGreaterThan(0.5);
    }
  });

  it('does not repeat requirements to inflate recall', () => {
    expect(all.featureDuplicateRate).toBeLessThanOrEqual(0.05);
  });

  it('the held-out split is measured separately and is not better than the labelled split by luck', () => {
    expect(report.overall.unseen.items).toBe(130);
    expect(report.overall.labelled.items).toBe(390);
    /* A held-out score above the labelled one by a wide margin would suggest a
       leak between the two; keep them in the same ballpark. */
    expect(report.overall.unseen.features.recall).toBeLessThanOrEqual(report.overall.labelled.features.recall + 0.25);
  });

  it('writes the measured results next to the corpus', () => {
    const dir = join(process.cwd(), 'evaluation');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'results.json'), JSON.stringify({ ...report, items: undefined }, null, 2));
    writeFileSync(join(dir, 'results.md'), `${toMarkdown(report)}\n`);
    expect(report.corpusSize).toBe(520);
  });
});
