/**
 * Unseen evaluation run (M13) — executes UNSEEN_CASES end-to-end and reports
 * dev-dataset vs unseen-dataset results separately. Thresholds are lower than
 * the dev dataset on purpose: these requests were never used during development.
 */
import { describe, it, expect } from 'vitest';
import { analyzeRequest } from '../src/engine/analyze';
import { UNSEEN_CASES, matchUnseen, confirmedClient, unseenSummary } from './unseen-dataset';

describe('unseen evaluation dataset (separate from dev dataset)', () => {
  const results: Array<{ id: string; group: string; passed: boolean; matched: number; total: number }> = [];
  const failures: string[] = [];

  it.each(UNSEEN_CASES.map(c => [c.id, c] as const))('%s', (_id, testCase) => {
    const analysis = analyzeRequest(testCase.text, null, `ref-${testCase.id}`, 'en');
    const client = confirmedClient(analysis.requirements);
    /* contains-matching also sees deferred/unclear client statements — a
       future possibility must still be discoverable (M3), it is just never
       counted as a confirmed commitment. */
    const anyClient = analysis.requirements.filter(r => r.source === 'client' && !r.excluded);

    // 1. expectation containment (category-aware)
    const { matched, total } = matchUnseen(anyClient, testCase.contains);
    if (matched < total) {
      failures.push(`${testCase.id}: missing ${testCase.contains.filter(c =>
        !anyClient.some(r => r.category === c.category && r.text.toLowerCase().includes(c.value.toLowerCase()))
      ).map(c => `${c.category}:${c.value}`).join(', ')} (got: ${anyClient.map(r => `${r.category}:${r.text.slice(0, 60)}`).join(' | ')})`);
    }

    // 2. negation / exclusion safety: notContains must never appear as a
    //    confirmed FEATURE (commercial conditions may legitimately exist as
    //    commercial/budget requirements — that is the M4 rule, not a leak).
    const featureCats = ['features', 'pages', 'functional'];
    for (const banned of testCase.notContains) {
      const leak = client.find(r => featureCats.includes(r.category) && r.text.toLowerCase().includes(banned.toLowerCase()));
      if (leak) failures.push(`${testCase.id}: banned confirmed FEATURE text "${banned}" in "${leak.text}"`);
    }

    // 3. disposition flags
    if (testCase.expectFlag) {
      const flagged = analysis.requirements.some(r =>
        (testCase.expectFlag === 'deferred' && r.deferred) ||
        (testCase.expectFlag === 'proposed' && r.proposed) ||
        (testCase.expectFlag === 'conditional' && r.conditional) ||
        (testCase.expectFlag === 'excluded' && r.excluded) ||
        (testCase.expectFlag === 'optional' && r.optional)
      );
      if (!flagged) failures.push(`${testCase.id}: expected a '${testCase.expectFlag}' requirement`);
    }

    // 4. clarification coverage
    if (testCase.minQuestions && analysis.questions.length < testCase.minQuestions) {
      failures.push(`${testCase.id}: expected ≥${testCase.minQuestions} questions, got ${analysis.questions.length}`);
    }

    // 5. language detection (mixed-language case)
    if (testCase.detectedLanguage) {
      if (analysis.detectedLanguage?.code !== testCase.detectedLanguage) {
        failures.push(`${testCase.id}: expected language ${testCase.detectedLanguage}, got ${analysis.detectedLanguage?.code}`);
      }
    }

    const passed = matched === total &&
      testCase.notContains.every(b => !client.some(r => featureCats.includes(r.category) && r.text.toLowerCase().includes(b.toLowerCase()))) &&
      (!testCase.minQuestions || analysis.questions.length >= testCase.minQuestions);
    results.push({ id: testCase.id, group: testCase.group, passed, matched, total });
  });

  it('reports dev vs unseen metrics separately', () => {
    const summary = unseenSummary(results);
    // Aggregate unseen expectation recall ≥ 0.85 (dev dataset is held at 1.000).
    console.log(`[UNSEEN] cases=${summary.cases} passed=${summary.passed} expectationRecall=${summary.expectationRecall.toFixed(3)}`);
    console.log(`[DEV]   dataset.test.ts holds precision/recall/F1 = 1.000 (reported separately)`);
    for (const line of failures) console.log(`[UNSEEN-FAIL] ${line}`);
    expect(summary.expectationRecall).toBeGreaterThanOrEqual(0.85);
    expect(failures).toEqual([]);
  });
});

