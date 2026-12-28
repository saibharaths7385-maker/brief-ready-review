/**
 * §9 — the metric code itself.
 *
 * These are tests of the *measurement*, not measurements of recognition: every
 * pair below is synthetic, and the summary is produced with source 'simulated'.
 * Real-audio evaluation is BLOCKED — there is no reference audio in this
 * workspace, and no number here may be quoted as recognition accuracy.
 */
import { describe, expect, it } from 'vitest';
import {
  characterErrorRate, corpusCoverage, datesPreserved, editDistance, numbersPreserved,
  summarise, wordErrorRate, type CorpusManifest, type EvaluationPair,
} from '../src/voice/evaluation';

describe('word and character error rates', () => {
  it('is zero for an exact match and one for an empty hypothesis', () => {
    expect(wordErrorRate('include a chat feature', 'include a chat feature')).toBe(0);
    expect(wordErrorRate('include a chat feature', '')).toBe(1);
  });

  it('counts substitutions, deletions and insertions', () => {
    expect(wordErrorRate('a b c d', 'a b c x')).toBeCloseTo(0.25, 5);
    expect(wordErrorRate('a b c d', 'a b c')).toBeCloseTo(0.25, 5);
    expect(wordErrorRate('a b c', 'a b c d')).toBeCloseTo(1 / 3, 5);
    expect(editDistance(['a', 'b'], ['a', 'c', 'd'])).toBe(2);
  });

  it('treats an empty reference honestly', () => {
    expect(wordErrorRate('', '')).toBe(0);
    expect(wordErrorRate('', 'anything')).toBe(1);
    expect(characterErrorRate('', '')).toBe(0);
  });

  it('measures characters, not words', () => {
    expect(characterErrorRate('budget', 'budged')).toBeCloseTo(1 / 6, 5);
  });

  it('works on Devanagari and Tamil without assuming ASCII', () => {
    expect(wordErrorRate('बजट चालीस हज़ार', 'बजट चालीस हज़ार')).toBe(0);
    expect(wordErrorRate('பட்ஜெட் நாற்பது', 'பட்ஜெட் நாற்பதாயிரம்')).toBeGreaterThan(0);
  });
});

describe('numbers and dates', () => {
  it('flags a changed figure, which is the failure that matters most', () => {
    /* Figures are compared as written; a reference keeps numbers in digits. */
    expect(numbersPreserved('budget 20,000 rupees', 'budget 20,000 rupees')).toBe(true);
    expect(numbersPreserved('budget twenty thousand rupees', 'budget twenty five thousand rupees')).toBeNull();
    expect(numbersPreserved('The budget is ₹45,000', 'The budget is ₹54,000')).toBe(false);
    expect(numbersPreserved('The budget is ₹1,50,000', 'The budget is ₹150000')).toBe(true);
  });

  it('returns null when there is nothing to check', () => {
    expect(numbersPreserved('include a chat feature', 'include a chat feature')).toBeNull();
    expect(datesPreserved('include a chat feature', 'include a chat feature')).toBeNull();
  });

  it('compares dates in the forms people say them', () => {
    expect(datesPreserved('delivery 15 January 2027', 'delivery on 15 January 2027')).toBe(true);
    expect(datesPreserved('delivery 15 January 2027', 'delivery 16 January 2027')).toBe(false);
    expect(datesPreserved('due 2027-01-15', 'due 2027-01-15')).toBe(true);
  });
});

describe('summary', () => {
  const pairs: EvaluationPair[] = [
    { id: 'en-1', language: 'en', reference: 'budget is 20000 rupees', hypothesis: 'budget is 20000 rupees', latencyMs: 400 },
    { id: 'en-2', language: 'en', reference: 'delivery 15 January 2027', hypothesis: 'delivery 15 January', latencyMs: 600 },
    { id: 'hi-1', language: 'hi', reference: 'बजट चालीस हज़ार', hypothesis: 'बजट चालीस हज़ार', latencyMs: 500 },
    { id: 'mix-1', language: 'hi', mixed: true, languages: ['hi', 'en'], reference: 'budget twenty thousand hai', hypothesis: 'budget 20,000 hai', latencyMs: 700 },
  ];

  it('aggregates per language and for mixed samples', () => {
    const summary = summarise(pairs, 'simulated', new Date('2026-12-26T00:00:00Z'));
    expect(summary.overall.samples).toBe(4);
    expect(summary.byLanguage.en?.samples).toBe(2);
    expect(summary.byLanguage.hi?.samples).toBe(2);
    expect(summary.mixed?.samples).toBe(1);
    expect(summary.overall.wer).toBeGreaterThan(0);
    expect(summary.overall.wer).toBeLessThan(1);
  });

  it('computes latency percentiles only from samples that have one', () => {
    const summary = summarise(pairs, 'simulated');
    expect(summary.overall.latencyP50Ms).toBeGreaterThanOrEqual(400);
    expect(summary.overall.latencyP95Ms).toBeGreaterThanOrEqual(summary.overall.latencyP50Ms ?? 0);
    expect(summarise([{ id: 'x', language: 'en', reference: 'a', hypothesis: 'a' }], 'simulated').overall.latencyP50Ms).toBeNull();
  });

  it('always labels simulated results as simulated', () => {
    expect(summarise(pairs, 'simulated').label).toMatch(/SIMULATED/);
    expect(summarise(pairs, 'real').label).toMatch(/Measured on recorded speech/);
  });
});

describe('corpus coverage', () => {
  const languages = ['en', 'hi', 'kn'];
  const manifest: CorpusManifest = {
    version: 1, perLanguageTarget: 10, mixedTarget: 50,
    samples: [
      { id: 'en-1', language: 'en', audio: 'en/1.wav', reference: 'a' },
      { id: 'hi-1', language: 'hi', audio: 'hi/1.wav', reference: 'a' },
      { id: 'mix-1', language: 'hi', mixed: true, audio: 'mix/1.wav', reference: 'a' },
    ],
  };

  it('reports exactly which languages are short and by how much', () => {
    const coverage = corpusCoverage(manifest, languages);
    expect(coverage.complete).toBe(false);
    expect(coverage.counts.en).toBe(1);
    expect(coverage.mixed).toBe(1);
    expect(coverage.mixedShortfall).toBe(49);
    expect(coverage.missing.map((entry) => entry.language).sort()).toEqual(['en', 'hi', 'kn']);
  });
});
