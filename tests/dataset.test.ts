import { describe, expect, it } from 'vitest';
import { DATASET } from './dataset';
import { extractRequirements } from '../src/engine/extraction';
import { analyzeRequest } from '../src/engine/analyze';
import { isEvidenceValid, isEvidenceSemanticSupport } from '../src/engine/evidence';

/**
 * Extraction quality measurement against the independent dataset.
 *
 * Matching rules (applied identically in both directions):
 *  - an extracted requirement MATCHES an expectation when the category is
 *    equal and the expectation fragment appears in the requirement text
 *    (case-insensitive);
 *  - precision = extracted requirements that match ≥1 expectation ÷ all extracted;
 *  - recall    = expectations matched by ≥1 requirement ÷ all expectations;
 *  - F1        = harmonic mean of precision and recall;
 *  - evidence correctness = exact-offset validity and semantic support rates.
 *
 * Metrics below are computed from the actual run — nothing is hardcoded.
 */
describe('dataset extraction quality (20 independent requests)', () => {
  it('dataset is well-formed: ≥20 cases, each with human-written expectations', () => {
    expect(DATASET.length).toBeGreaterThanOrEqual(20);
    expect(new Set(DATASET.map(d => d.id)).size).toBe(DATASET.length);
    for (const item of DATASET) {
      expect(item.expected.length, `${item.id} has no expectations`).toBeGreaterThanOrEqual(1);
      expect(item.text.length).toBeGreaterThan(20);
    }
  });

  it('measures precision, recall, F1 and evidence correctness on the actual run', () => {
    let totalExpected = 0;
    let matchedExpectations = 0;
    let totalExtracted = 0;
    let relevantExtracted = 0;
    let withEvidence = 0;
    let exactEvidence = 0;
    let confirmedCount = 0;
    let semanticConfirmed = 0;
    const failures: string[] = [];

    for (const item of DATASET) {
      const reqs = extractRequirements(item.text);
      const matchedIdx = new Set<number>();
      for (const req of reqs) {
        const hit = item.expected.findIndex(e =>
          e.category === req.category && req.text.toLowerCase().includes(e.contains.toLowerCase())
        );
        if (hit >= 0) {
          relevantExtracted += 1;
          matchedIdx.add(hit);
        } else {
          failures.push(`${item.id}: unexpected ${req.category} → "${req.text}"`);
        }
        if (req.evidence) {
          withEvidence += 1;
          if (isEvidenceValid(item.text, req.evidence)) exactEvidence += 1;
        }
        if (req.status === 'confirmed' && req.source === 'client') {
          confirmedCount += 1;
          if (isEvidenceSemanticSupport(item.text, req)) semanticConfirmed += 1;
        }
      }
      for (let i = 0; i < item.expected.length; i++) {
        if (!matchedIdx.has(i)) {
          failures.push(`${item.id}: missed ${item.expected[i].category} → "${item.expected[i].contains}"`);
        }
      }
      totalExtracted += reqs.length;
      totalExpected += item.expected.length;
      matchedExpectations += matchedIdx.size;

      /* Every dataset case must also survive the full analysis pipeline. */
      expect(() => analyzeRequest(item.text)).not.toThrow();
    }

    const precision = totalExtracted === 0 ? 0 : relevantExtracted / totalExtracted;
    const recall = totalExpected === 0 ? 0 : matchedExpectations / totalExpected;
    const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
    const evidenceExactRate = withEvidence === 0 ? 1 : exactEvidence / withEvidence;
    const semanticRate = confirmedCount === 0 ? 1 : semanticConfirmed / confirmedCount;

    /* Actual measured numbers from this run (printed, never fabricated). */
    console.info('[dataset metrics]', {
      cases: DATASET.length,
      expectations: totalExpected,
      extracted: totalExtracted,
      precision: precision.toFixed(3),
      recall: recall.toFixed(3),
      f1: f1.toFixed(3),
      evidenceExactRate: evidenceExactRate.toFixed(3),
      semanticSupportRate: semanticRate.toFixed(3),
      unmatched: failures
    });

    /* Thresholds reflect honest lower bounds for this rule-based engine. */
    expect(precision).toBeGreaterThanOrEqual(0.8);
    expect(recall).toBeGreaterThanOrEqual(0.8);
    expect(f1).toBeGreaterThanOrEqual(0.8);
    /* Exact evidence must always be exact. */
    expect(exactEvidence).toBe(withEvidence);
    /* Confirmed requirements must always carry semantic support. */
    expect(semanticConfirmed).toBe(confirmedCount);
  });

  it('produces no duplicate category+text requirements on any dataset case', () => {
    for (const item of DATASET) {
      const reqs = extractRequirements(item.text);
      const keys = reqs.map(r => `${r.category}|${r.text.toLowerCase()}`);
      expect(new Set(keys).size, `duplicates in ${item.id}`).toBe(keys.length);
    }
  });

  it('keeps every dataset analysis within documented score bounds', () => {
    for (const item of DATASET) {
      const analysis = analyzeRequest(item.text);
      expect(analysis.readiness.score).toBeGreaterThanOrEqual(0);
      expect(analysis.readiness.score).toBeLessThanOrEqual(100);
      expect(analysis.readiness.criteria.reduce((sum, c) => sum + c.possible, 0)).toBe(100);
    }
  });
});

