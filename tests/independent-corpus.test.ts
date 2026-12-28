import { describe, it, expect } from 'vitest';
import { runIndependent, independentMarkdown } from '../evaluation/independent-metrics';
import { INDEPENDENT_SIZE } from '../evaluation/independent-corpus';

/**
 * Task 3 — independent evaluation.
 *
 * A fresh 100-item corpus written in vocabulary and sentence shapes that the
 * shipped 520-item benchmark does not use. The thresholds below are floors, not
 * targets: they fail the build if any measured capability regresses, while the
 * corpus itself is never edited to raise a score.
 */
describe('independent corpus (100 unseen requests)', () => {
  const report = runIndependent();

  it('scores every capability above its floor', () => {
    expect(report.corpusSize).toBe(INDEPENDENT_SIZE);
    expect(report.corpusSize).toBeGreaterThanOrEqual(100);
    const all = report.overall;
    expect(all.featureRecall).toBeGreaterThanOrEqual(0.95);
    expect(all.optionalRecall).toBeGreaterThanOrEqual(0.95);
    expect(all.undecidedRecall).toBeGreaterThanOrEqual(0.95);
    expect(all.uncertainRecall).toBeGreaterThanOrEqual(0.95);
    expect(all.moneyPresentRate).toBeGreaterThanOrEqual(0.98);
    expect(all.moneyRoleRate).toBeGreaterThanOrEqual(0.95);
    expect(all.deadlineAccuracy).toBeGreaterThanOrEqual(0.95);
    expect(all.conflictAccuracy).toBeGreaterThanOrEqual(0.95);
    expect(all.falseConfirmations).toBe(0);
    expect(all.fabricated).toBe(0);
    expect(all.fullyCorrect / report.corpusSize).toBeGreaterThanOrEqual(0.95);
  });

  it('reports the table used in the delivery document', () => {
    const markdown = independentMarkdown(report);
    expect(markdown).toContain('| **all** | 100 |');
    // Printed so the delivery report can quote the exact measured run.
    // eslint-disable-next-line no-console
    console.log(markdown);
  });
});
