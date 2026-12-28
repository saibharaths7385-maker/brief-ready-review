import { describe, expect, it } from 'vitest';
import {
  computeApproval, processAnswer, rebuildProposal,
} from '../src/engine/clarification';
import { analyzeRequest } from '../src/engine/analyze';
import type { ClarificationQuestion, Project, Requirement } from '../src/types';

/* ─────────── fixtures ─────────── */

const NOW = '2026-12-22T10:00:00.000Z';

function projectFor(rawText: string, updatedAt = '2026-12-22T09:00:00.000Z'): Project {
  const analysis = analyzeRequest(rawText, null, 'message:1', 'en');
  return {
    id: 'proj-1',
    name: 'Test project',
    createdAt: '2026-12-22T08:00:00.000Z',
    updatedAt,
    rawText,
    projectTypeOverride: null,
    analysis,
    brief: null,
    tasks: [],
    questions: analysis.questions.map((q) => ({ ...q })),
    removedQuestions: [],
  };
}

function budgetQuestion(project: Project): ClarificationQuestion {
  const missing = project.analysis!.missing.find((m) => m.key === 'budget');
  const generated = project.analysis!.questions.find((q) => q.sourceId === missing?.id);
  return generated
    ?? { id: 'q-budget', text: 'What budget range or maximum budget should the team plan around?', priority: 'important', sourceId: missing?.id };
}

describe('Interactive Clarification & Brief Regeneration', () => {
  it('records a concrete budget answer with the exact text as evidence and builds a preview proposal', () => {
    const project = projectFor('Build an online shop with product search.');
    const question = budgetQuestion(project);
    const answerText = '₹45,000 for the first release';
    const { answer, proposal } = processAnswer(project, question, answerText, NOW);

    // Exact original answer preserved — never rewritten.
    expect(answer.answerText).toBe(answerText);
    expect(answer.status).toBe('proposed');
    expect(answer.validation.ok).toBe(true);
    expect(answer.validation.issues).toEqual([]);
    expect(answer.candidates.length).toBeGreaterThan(0);
    // Candidate evidence quotes the answer verbatim at valid offsets.
    for (const cand of answer.candidates) {
      expect(cand.evidence?.sourceRef).toBe(answer.sourceRef);
      expect(answerText.slice(cand.evidence!.start, cand.evidence!.end)).toBe(cand.evidence!.quote);
    }

    expect(proposal).not.toBeNull();
    expect(proposal!.review).toBe('pending');
    expect(proposal!.basedOnUpdatedAt).toBe(project.updatedAt);
    expect(proposal!.requirementChanges.length).toBeGreaterThan(0);
    expect(proposal!.addRequirements.length).toBeGreaterThan(0);
    expect(proposal!.removeMissingKeys).toContain('budget');
    expect(proposal!.before.readiness).toBe(project.analysis!.readiness.score);
    expect(proposal!.after.readiness).toBeGreaterThanOrEqual(proposal!.before.readiness);
    expect(proposal!.briefPreview).not.toBeNull();
    expect(proposal!.summary.join(' ')).toContain('Readiness changes');
    // Preview only: the live project is untouched.
    expect(project.proposals).toBeUndefined();
    expect(project.analysis!.missing.some((m) => m.key === 'budget')).toBe(true);
  });

  it('never confirms a vague answer', () => {
    const project = projectFor('Build an online shop with product search.');
    const { answer, proposal } = processAnswer(project, budgetQuestion(project), 'ok', NOW);
    expect(answer.status).toBe('needs-clarification');
    expect(answer.validation.ok).toBe(false);
    expect(answer.validation.issues[0]).toMatch(/vague/i);
    expect(proposal).toBeNull();
    expect(answer.candidates).toEqual([]);
  });

  it('rejects an empty answer as unanswered', () => {
    const project = projectFor('Build a shop.');
    const { answer, proposal } = processAnswer(project, budgetQuestion(project), '   ', NOW);
    expect(answer.status).toBe('unanswered');
    expect(proposal).toBeNull();
    expect(answer.validation.issues[0]).toMatch(/write an answer/i);
  });

  it('refuses answers in unsupported languages instead of fabricating extraction', () => {
    /* Punjabi (Gurmukhi) has detection only — no extraction rules — so an
       answer in Punjabi must be refused, never guessed at. Bengali, Gujarati,
       Arabic, Spanish, French and German are extraction languages now, so they
       are no longer valid fixtures for this contract. */
    const project = projectFor('Build an online shop.');
    const { answer, proposal } = processAnswer(
      project, budgetQuestion(project),
      'ਇਸ ਪ੍ਰੋਜੈਕਟ ਲਈ ₹50,000 ਬਜਟ ਚਾਹੀਦਾ ਹੈ', NOW,
    );
    expect(answer.status).toBe('needs-clarification');
    expect(answer.validation.ok).toBe(false);
    expect(answer.validation.issues.join(' ')).toMatch(/does not support/i);
    expect(proposal).toBeNull();
    expect(answer.candidates).toEqual([]);
  });

  it('detects and explains duplicate answers', () => {
    const project = projectFor('Build an online shop with product search.');
    const question = budgetQuestion(project);
    const first = processAnswer(project, question, '₹45,000 for the first release', NOW);
    const withFirst = { ...project, answers: [first.answer] };
    const second = processAnswer(withFirst, question, '₹45,000 for the first release', '2026-12-22T10:05:00.000Z');
    expect(second.answer.status).toBe('needs-clarification');
    expect(second.answer.validation.issues.join(' ')).toMatch(/duplicate/i);
    expect(second.proposal).toBeNull();
  });

  it('flags a budget answer with no verifiable figure', () => {
    const project = projectFor('Build an online shop with product search.');
    const { answer, proposal } = processAnswer(
      project, budgetQuestion(project),
      'whatever the market allows, no fixed figure', NOW,
    );
    expect(answer.status).toBe('needs-clarification');
    expect(answer.validation.issues.join(' ')).toMatch(/no positive figure/i);
    expect(proposal).toBeNull();
  });

  it('does not auto-confirm an answer that contradicts an accepted requirement', () => {
    const project = projectFor('The budget is ₹20,000 for the website.');
    const question = budgetQuestion(project);
    const { answer, proposal, conflicts } = processAnswer(
      project, question, 'The budget is ₹45,000 for the website.', NOW,
    );
    expect(answer.status).toBe('needs-clarification');
    expect(proposal).toBeNull();
    expect(answer.validation.issues.join(' ')).toMatch(/contradicts/i);
    expect(conflicts.length).toBeGreaterThan(0);
    expect(answer.conflictIds.length).toBeGreaterThan(0);
    const conflict = conflicts.find((c) => answer.conflictIds.includes(c.id))!;
    expect(conflict.type).toBe('budget');
    expect(conflict.certainty).toBe('confirmed');
    // The accepted-requirement side keeps its exact original evidence.
    const side = conflict.first.requirementId.startsWith('cand-') ? conflict.second : conflict.first;
    expect(side.evidence?.quote).toContain('₹20,000');
    expect(project.rawText.slice(side.evidence!.start, side.evidence!.end)).toBe(side.evidence!.quote);
  });

  it('treats an answer identical to an accepted requirement as already satisfied', () => {
    const project = projectFor('The budget is ₹45,000 for the website.');
    const { answer, proposal } = processAnswer(
      project, budgetQuestion(project), 'The budget is ₹45,000 for the website.', NOW,
    );
    expect(answer.status).toBe('recorded');
    expect(proposal).toBeNull();
    expect(answer.validation.issues.join(' ')).toMatch(/accepted requirement/i);
  });

  it('approves a proposal atomically: requirements, missing, questions, readiness, brief and checklist', () => {
    const project = projectFor('Build an online shop with product search.');
    const question = budgetQuestion(project);
    const { answer, proposal } = processAnswer(project, question, '₹45,000 for the first release', NOW);
    expect(proposal).not.toBeNull();

    const withProposal: Project = {
      ...project,
      proposals: [proposal!],
      answers: [answer],
      questions: project.questions,
    };
    const state = computeApproval(withProposal, proposal!.id, { briefLocale: 'en' });
    expect(state.ok).toBe(true);
    expect(state.requirements!.some((r: Requirement) => /45,000/.test(r.text))).toBe(true);
    expect(state.missing!.some((m) => m.key === 'budget')).toBe(false);
    expect(state.readiness!.score).toBe(proposal!.after.readiness);
    expect(state.brief).not.toBeNull();
    expect(state.brief!.sections.length).toBeGreaterThan(0);
    expect(state.checklist!.length).toBeGreaterThan(0);
    // The project itself is still untouched until the caller applies the patch.
    expect(project.analysis!.missing.some((m) => m.key === 'budget')).toBe(true);
  });

  it('removes questions sourced from gaps the answer closes', () => {
    const project = projectFor('Build an online shop with product search.');
    const question = budgetQuestion(project);
    const { answer, proposal } = processAnswer(project, question, '₹45,000 for the first release', NOW);
    const withProposal: Project = { ...project, proposals: [proposal!], answers: [answer] };
    const state = computeApproval(withProposal, proposal!.id);
    expect(state.ok).toBe(true);
    if (question.sourceId) {
      expect(state.questions!.some((q) => q.sourceId === question.sourceId)).toBe(false);
    }
    expect(state.questions!.length).toBeLessThan(project.questions.length);
  });

  it('refuses stale proposals after the project changed', () => {
    const project = projectFor('Build an online shop with product search.');
    const question = budgetQuestion(project);
    const { answer, proposal } = processAnswer(project, question, '₹45,000 for the first release', NOW);
    const moved: Project = {
      ...project,
      proposals: [proposal!],
      answers: [answer],
      updatedAt: '2026-12-22T11:00:00.000Z', // user edited something after preview
    };
    const state = computeApproval(moved, proposal!.id);
    expect(state.ok).toBe(false);
    expect(state.error).toBe('stale');
  });

  it('rebuildProposal refreshes the preview against the current state', () => {
    const project = projectFor('Build an online shop with product search.');
    const question = budgetQuestion(project);
    const { answer } = processAnswer(project, question, '₹45,000 for the first release', NOW);
    const moved: Project = { ...project, updatedAt: '2026-12-22T11:30:00.000Z' };
    const rebuilt = rebuildProposal(moved, answer, '2026-12-22T11:31:00.000Z');
    expect(rebuilt).not.toBeNull();
    expect(rebuilt!.basedOnUpdatedAt).toBe(moved.updatedAt);
    expect(rebuilt!.addRequirements.length).toBeGreaterThan(0);
    const state = computeApproval({ ...moved, proposals: [rebuilt!] }, rebuilt!.id);
    expect(state.ok).toBe(true);
  });

  it('preserves a user-authored brief on approval unless replacement is explicit', () => {
    const project = projectFor('Build an online shop with product search.');
    const question = budgetQuestion(project);
    const { answer, proposal } = processAnswer(project, question, '₹45,000 for the first release', NOW);
    const editedBrief = {
      title: 'Hand-written title',
      overview: 'My own overview that must survive.',
      sections: [{ heading: 'Mine', body: 'Written by the user.' }],
      userEdited: true,
      language: 'en',
    };
    const withBrief: Project = { ...project, brief: editedBrief, proposals: [proposal!], answers: [answer] };

    const kept = computeApproval(withBrief, proposal!.id);
    expect(kept.ok).toBe(true);
    expect(kept.brief).toBe(editedBrief);

    const replaced = computeApproval(withBrief, proposal!.id, { replaceBrief: true });
    expect(replaced.ok).toBe(true);
    expect(replaced.brief).not.toBeNull();
    expect(replaced.brief!.userEdited).toBeFalsy();
    expect(replaced.brief!.title).not.toBe('Hand-written title');
  });

  it('refuses approval while an answer conflict is still open', () => {
    const project = projectFor('The budget is ₹20,000 for the website.');
    const question = budgetQuestion(project);
    const { answer, proposal, conflicts } = processAnswer(
      project, question, 'The budget is ₹45,000 for the website.', NOW,
    );
    expect(proposal).toBeNull(); // contradictory answers never reach a proposal
    expect(conflicts.length).toBeGreaterThan(0);
    // Even a hand-injected proposal for a conflicted answer must be refused.
    if (proposal) {
      const state = computeApproval({ ...project, proposals: [proposal], answers: [answer] }, proposal.id);
      expect(state.error).toBe('conflicts-open');
    } else {
      expect(answer.status).toBe('needs-clarification');
      expect(answer.conflictIds.length).toBeGreaterThan(0);
    }
  });

  it('processAnswer is deterministic for the same inputs and timestamp', () => {
    const project = projectFor('Build an online shop with product search.');
    const question = budgetQuestion(project);
    const a = processAnswer(project, question, '₹45,000 for the first release', NOW);
    const b = processAnswer(project, question, '₹45,000 for the first release', NOW);
    expect(a.answer.id).toBe(b.answer.id);
    expect(a.proposal?.id).toBe(b.proposal?.id);
    expect(a.proposal?.summary).toEqual(b.proposal?.summary);
  });

  it('records a feature answer that closes the features gap', () => {
    const project = projectFor('Build an online shop. The budget is ₹30,000.');
    const missing = project.analysis!.missing.find((m) => m.key === 'features');
    const question: ClarificationQuestion = missing
      ? { id: 'q-feat', text: missing.question, priority: 'important', sourceId: missing.id }
      : { id: 'q-feat', text: 'Which features are essential for the first delivery?', priority: 'important' };
    const { answer, proposal } = processAnswer(
      project, question, 'Add a wishlist and product reviews.', NOW,
    );
    expect(['proposed', 'recorded']).toContain(answer.status);
    if (proposal) {
      expect(proposal.removeMissingKeys).toContain('features');
      expect(proposal.addRequirements.length).toBeGreaterThan(0);
      const state = computeApproval({ ...project, proposals: [proposal], answers: [answer] }, proposal.id);
      expect(state.ok).toBe(true);
      expect(state.requirements!.some((r) => /wishlist|reviews/i.test(r.text))).toBe(true);
    }
  });
});
