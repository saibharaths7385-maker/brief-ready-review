/**
 * §7 — what survives a reload.
 *
 * A stored project is filtered through the zod schema on every save and load. Any
 * field missing from that schema is silently dropped, which is how `requirementKey`
 * was lost once before (B-07) and how `excluded`/`conditional` disappeared from a
 * saved scope comparison. These cases fail if the schema stops carrying the
 * speech interpretation.
 */
import { describe, expect, it } from 'vitest';
import { ProjectSchema } from '../src/storage/schema';
import { analyzeRequest } from '../src/engine/analyze';

const SPEC = 'I need an attendance website, budget twenty thousand hai, Kannada support ಬೇಕು, but payment gateway nahi chahiye.';

function project() {
  const analysis = analyzeRequest(SPEC, null, 'msg', 'en', { fromSpeech: true });
  return {
    id: 'p1', name: 'Attendance', rawText: SPEC,
    createdAt: '2026-12-22T00:00:00.000Z', updatedAt: '2026-12-22T00:00:00.000Z',
    projectTypeOverride: null, analysis, brief: null,
    tasks: [], questions: analysis.questions,
    answers: [], proposals: [], snapshots: [], comparisons: [], conflicts: [],
    briefHistory: [],
  };
}

describe('a saved project keeps what the voice reading produced', () => {
  it('keeps the interpreted budget amount', () => {
    const parsed = ProjectSchema.parse(project());
    const budget = parsed.analysis.requirements.find(requirement => requirement.category === 'budget');
    expect(budget?.interpretedAmount).toEqual({ amount: 20000, currency: 'INR', assumed: true, display: '₹20,000' });
  });

  it('keeps the exclusion flag', () => {
    const parsed = ProjectSchema.parse(project());
    const gateway = parsed.analysis.requirements.find(requirement => /payment gateway/i.test(requirement.text));
    expect(gateway?.excluded).toBe(true);
  });

  it('keeps a scope change’s framing, not only its wording', () => {
    const base = project();
    const withComparison = {
      ...base,
      comparisons: [{
        id: 'cmp-1', projectId: 'p1', fromSnapshotId: 's1', toSnapshotId: 's2',
        fromVersion: 1, toVersion: 2, createdAt: '2026-12-22T00:00:00.000Z',
        mode: 'follow-up',
        counts: { added: 2, removed: 0, modified: 0, unchanged: 0, needsReview: 0 },
        changes: [
          {
            id: 'chg-1', kind: 'added', stableKey: 'constraints|chat feature|', category: 'constraints',
            after: { text: 'chat feature', excluded: true },
            explanation: 'New in version 2.', impact: { scope: '', schedule: '', cost: '' },
            review: 'proposed',
          },
          {
            id: 'chg-2', kind: 'added', stableKey: 'budget|thirty thousand|', category: 'budget',
            after: { text: 'budget thirty thousand hai', interpretedAmount: { amount: 30000, currency: 'INR', assumed: true, display: '₹30,000' } },
            explanation: 'New in version 2.', impact: { scope: '', schedule: '', cost: '' },
            review: 'proposed',
          },
        ],
      }],
    };
    const parsed = ProjectSchema.parse(withComparison);
    const changes = parsed.comparisons[0]!.changes;
    expect(changes[0]!.after?.excluded).toBe(true);
    expect(changes[1]!.after?.interpretedAmount?.amount).toBe(30000);
  });
});
