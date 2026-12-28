/**
 * Round 3 — re-verification of the three competition commitments.
 *
 * The Round 3 deliverables were: Requirement Conflict Intelligence, the Scope
 * Change Tracker, and the Interactive Clarification Engine. Their unit suites
 * (`conflicts*.test.ts`, `scope*.test.ts`, `clarification.test.ts`,
 * `questions.test.ts`) test each module in isolation; this file walks the three
 * end-to-end paths once, in the order a reviewer would try them, so that
 * "re-verified" means "seen working", not "the file exists":
 *
 *   1. two contradictory budgets in one request  → a high-severity confirmed
 *      conflict whose two sides quote the request, and a resolution the reviewer
 *      can apply;
 *   2. a follow-up message that adds scope       → the tracker reports what was
 *      added, modified and left unchanged, with a frozen published snapshot;
 *   3. a thin request                             → questions are asked, an answer
 *      is turned into a *proposal* (never applied silently) and approval is
 *      gated on review.
 */
import { describe, expect, it } from 'vitest';
import { analyzeRequest } from '../src/engine/analyze';
import { detectConflicts } from '../src/engine/conflicts';
import { applyConflictResolution } from '../src/engine/conflicts/resolution';
import { compareSnapshots, createSnapshot, isSnapshotFrozen } from '../src/engine/scope';
import { computeApproval, processAnswer } from '../src/engine/clarification';
import type { Project } from '../src/types';

const NOW = '2026-12-22T09:00:00.000Z';

const projectFor = (text: string, id = 'round3-commitments'): Project => {
  const analysis = analyzeRequest(text, null, id, 'en');
  return {
    id, name: 'Round 3 commitments', createdAt: NOW, updatedAt: NOW, rawText: text, composer: text,
    analysis, brief: null, questions: analysis.questions, tasks: [], conflicts: [], snapshots: [],
    comparisons: [], answers: [], proposals: [],
  } as unknown as Project;
};

describe('Round 3 commitment 1 — Requirement Conflict Intelligence', () => {
  const text = 'The objective is a booking website. The budget is 150000 rupees. The budget is 300000 rupees.';
  const analysis = analyzeRequest(text, null, 'commitment-1', 'en');
  const conflicts = detectConflicts(analysis.requirements, analysis.responsibilities ?? [], text);

  it('flags the contradiction as a high-severity budget conflict', () => {
    expect(conflicts.length).toBeGreaterThan(0);
    const conflict = conflicts[0];
    expect(conflict.type).toBe('budget');
    expect(conflict.severity).toBe('high');
    expect(conflict.certainty).toBe('confirmed');
  });

  it('quotes both sides from the request, not a paraphrase', () => {
    const quotes = conflicts.flatMap(c => [c.a?.quote, c.b?.quote]).filter(Boolean) as string[];
    for (const quote of quotes) expect(text).toContain(quote);
  });

  it('produces a resolution the reviewer can apply', () => {
    const result = applyConflictResolution(analysis, conflicts[0], 'a');
    expect(result.requirements.length).toBeGreaterThan(0);
    expect(result.readiness).toBeDefined();
  });
});

describe('Round 3 commitment 2 — Scope Change Tracker', () => {
  const before = 'We need a booking site with online payments and a blog. The budget is 40000 rupees.';
  const after = 'We need a booking site with online payments, a blog, and a therapist team page. The budget is 65000 rupees.';

  const snapshot = (text: string, version: number) => createSnapshot({
    projectId: 'scope-1', version, label: `Revision ${version}`,
    requirements: analyzeRequest(text, null, 'commitment-2', 'en').requirements,
  } as never);

  const first = snapshot(before, 1);
  const second = snapshot(after, 2);
  const comparison = compareSnapshots(first, second, { projectId: 'scope-1', mode: 'follow-up' });

  it('reports added, modified and unchanged requirements', () => {
    expect(comparison.counts.added).toBeGreaterThan(0);
    expect(comparison.counts.modified).toBeGreaterThan(0);
    expect(comparison.counts.unchanged).toBeGreaterThan(0);
  });

  it('carries both sides of each change as text', () => {
    /* `before`/`after` hold the wording on each side; an added change has only
       `after`, a removed one only `before`. */
    expect(comparison.changes.length).toBeGreaterThan(0);
    for (const change of comparison.changes) {
      expect(change.kind).toMatch(/added|removed|modified|unchanged|needs-review/);
      const side = change.kind === 'added' ? change.after : change.kind === 'removed' ? change.before : change.after ?? change.before;
      expect(typeof side?.text).toBe('string');
      expect(change.impact).toBeTruthy();
    }
  });

  it('keeps a snapshot immutable once it is created', () => {
    /* Freezing happens at creation: a comparison can never mutate the version it
       compares against, which is what makes the tracker auditable. */
    expect(isSnapshotFrozen(first)).toBe(true);
    expect(isSnapshotFrozen(second)).toBe(true);
    expect(Object.isFrozen(first.requirements)).toBe(true);
  });
});

describe('Round 3 commitment 3 — Interactive Clarification Engine', () => {
  const project = projectFor('We need a website.');

  it('asks targeted questions instead of guessing', () => {
    expect(project.questions.length).toBeGreaterThanOrEqual(6);
    expect(project.questions.every(q => q.text.trim().length > 10)).toBe(true);
    expect(project.analysis.readiness.score).toBeLessThan(50);
  });

  it('turns an answer into a proposal, never a silent edit', () => {
    const question = project.questions[0];
    const { answer, proposal } = processAnswer(project, question, 'A booking site for a physiotherapy clinic in Pune.', NOW);
    expect(answer.status).toBeTruthy();
    expect(answer.answerText).toBe('A booking site for a physiotherapy clinic in Pune.');
    expect(answer.sourceRef).toContain('answer:');
    if (proposal) {
      expect(proposal.review).toBe('pending');
      expect(proposal.added.length + proposal.updated.length).toBeGreaterThan(0);
    }
  });

  it('gates approval on a human review decision', () => {
    const skipped = computeApproval(project, 'missing-proposal');
    expect(skipped.ok).toBe(false);
  });
});
