import { describe, it, expect } from 'vitest';
import { analyzeRequest } from '../src/engine/analyze';
import { detectConflicts, applyConflictResolution } from '../src/engine/conflicts';
import { processAnswer, computeApproval } from '../src/engine/clarification';
import { applyAcceptedChange, compareSnapshots, createSnapshot } from '../src/engine/scope';
import type { Analysis, ClarificationQuestion, Project, Requirement } from '../src/types';

/**
 * Audit round 2 (2026-12-22) — the five reported corrections plus the bugs
 * that were still failing. Each test states the pre-fix behaviour.
 */

const NOW = '2026-12-22T12:00:00.000Z';

function projectFor(rawText: string): Project {
  const analysis = analyzeRequest(rawText, null, 'message:1', 'en');
  return {
    id: 'proj-r2', name: 'Round 2', createdAt: '2026-12-22T10:00:00.000Z',
    updatedAt: '2026-12-22T11:00:00.000Z', rawText, projectTypeOverride: null, analysis,
    brief: null, tasks: [], questions: analysis.questions.map(q => ({ ...q })), removedQuestions: [],
  };
}

function askFor(p: Project, key: string): ClarificationQuestion {
  const missing = p.analysis!.missing.find(m => m.key === key);
  if (!missing) throw new Error(`no ${key} gap in fixture`);
  return { id: `q-${key}`, text: missing.question, priority: 'important', sourceId: missing.id };
}

/* ── 1. Grounded answers only ──────────────────────────────────────── */

describe('correction 1 — an unrelated sentence is never accepted as a requirement', () => {
  it('rejects “I like pizza.” for a scope, features and acceptance question', () => {
    // Pre-fix: every non-empty answer was synthesised into a confirmed
    // requirement of whatever category the question implied.
    const p = projectFor('Build a college attendance website for students and teachers.');
    for (const key of ['scope', 'features', 'acceptance']) {
      const { answer, proposal } = processAnswer(p, askFor(p, key), 'I like pizza.', NOW);
      expect(answer.status, key).toBe('needs-clarification');
      expect(proposal, key).toBeNull();
      expect(answer.candidates, key).toHaveLength(0);
      expect(answer.validation.issues.join(' ')).toMatch(/could not map/i);
    }
  });

  it('still accepts a grounded answer to the same scope question', () => {
    const p = projectFor('Build a college attendance website for students and teachers.');
    const { answer, proposal } = processAnswer(
      p, askFor(p, 'scope'),
      'Only students and teachers can log in; parents are excluded from the first version.', NOW,
    );
    expect(answer.status).toBe('proposed');
    expect(proposal).not.toBeNull();
  });

  it('rejects a budget answer that carries no verifiable figure', () => {
    const p = projectFor('Build a college attendance website.');
    const { answer, proposal } = processAnswer(p, askFor(p, 'budget'), 'I have 3 dogs.', NOW);
    expect(answer.status).toBe('needs-clarification');
    expect(answer.validation.issues.some(i => /no positive figure/i.test(i))).toBe(true);
    expect(proposal).toBeNull();
  });
});

/* ── 2. Accurate deadline explanation ──────────────────────────────── */

function snap(version: number, rawText: string, requirements: Requirement[]) {
  return createSnapshot({
    projectId: 'p', version, rawText, sourceRef: 'm', requirements,
    analysis: {
      projectType: 'website', requirements, ambiguities: [], missing: [], questions: [], risks: [],
    } as unknown as Analysis,
    readinessScore: 60, brief: null, changeStatus: version === 1 ? 'initial' : 'revision',
  });
}
const req = (id: string, text: string, category: Requirement['category'] = 'features'): Requirement =>
  ({ id, text, category, status: 'confirmed', explanation: '', optional: false, conditional: false, source: 'client' });

describe('correction 2 — the date explanation quotes the dates the client wrote', () => {
  it('explains a day-first deadline change without inventing a date', () => {
    // Pre-fix: “Stated date changed from January 20 to February 20.” — the
    // month-first matcher grabbed the year digits of 2026.
    const v1 = snap(1, 'Delivery deadline is 15 January 2026.', [req('a', 'Delivery deadline is 15 January 2026.', 'timeline')]);
    const v2 = snap(2, 'Delivery deadline is 15 February 2026.', [req('b', 'Delivery deadline is 15 February 2026.', 'timeline')]);
    const cmp = compareSnapshots(v1, v2, { projectId: 'p', mode: 'follow-up' });
    const modified = cmp.changes.filter(c => c.kind === 'modified');
    expect(modified).toHaveLength(1);
    expect(modified[0].explanation).toBe('Stated date changed from 15 January 2026 to 15 February 2026.');
    expect(modified[0].explanation).not.toMatch(/January 20\b/);
  });

  it('explains a month-first change and a slashed change correctly', () => {
    const cases: Array<[string, string, string]> = [
      ['Delivery deadline is January 15, 2026.', 'Delivery deadline is March 2, 2026.', 'Stated date changed from January 15, 2026 to March 2, 2026.'],
      ['Delivery deadline is 30/12/2026.', 'Delivery deadline is 05/01/2027.', 'Stated date changed from 30/12/2026 to 05/01/2027.'],
    ];
    for (const [before, after, expected] of cases) {
      const cmp = compareSnapshots(
        snap(1, before, [req('a', before, 'timeline')]),
        snap(2, after, [req('b', after, 'timeline')]),
        { projectId: 'p', mode: 'follow-up' },
      );
      const modified = cmp.changes.filter(c => c.kind === 'modified');
      expect(modified[0].explanation).toBe(expected);
    }
  });

  it('gives every change in one comparison a unique id', () => {
    const cmp = compareSnapshots(
      snap(1, 'Budget is ₹40,000. Delivery deadline is 15 January 2026.', [
        req('a', 'Budget is ₹40,000.', 'budget'), req('b', 'Delivery deadline is 15 January 2026.', 'timeline'),
      ]),
      snap(2, 'Budget is ₹60,000. Delivery deadline is 15 February 2026.', [
        req('c', 'Budget is ₹60,000.', 'budget'), req('d', 'Delivery deadline is 15 February 2026.', 'timeline'),
      ]),
      { projectId: 'p', mode: 'follow-up' },
    );
    const ids = cmp.changes.map(c => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

/* ── 3. Resolving a conflict updates the requirements ──────────────── */

describe('correction 3 — a resolution changes the accepted state, not just the badge', () => {
  const KN = 'ವೆಬ್‌ಸೈಟ್‌ನಲ್ಲಿ ಪಾವತಿ ಸೇರಿಸಬೇಕು. ವೆಬ್‌ಸೈಟ್‌ನಲ್ಲಿ ಪಾವತಿ ಸೇರಿಸಬಾರದು.';

  it('detects the Kannada payment contradiction in all its written forms', () => {
    // Pre-fix: 0 conflicts. Hindi/Kannada requirements tokenised to an EMPTY
    // set (combining marks were treated as separators), so entity matching —
    // and with it conflict detection — never fired for those languages.
    const forms = [
      KN,
      'ಆನ್‌ಲೈನ್ ಪಾವತಿ ಸೇರಿಸಬೇಕು. ಆನ್‌ಲೈನ್ ಪಾವತಿ ಸೇರಿಸಬಾರದು.',
      'ಪೇಮೆಂಟ್ ಗೇಟ್‌ವೇ ಬೇಕು. ಪೇಮೆಂಟ್ ಗೇಟ್‌ವೇ ಬೇಡ.',
      'ವಿದ್ಯಾರ್ಥಿ ಶುಲ್ಕ ಪಾವತಿ ಆನ್‌ಲೈನ್ ಮಾಡಬೇಕು. ವಿದ್ಯಾರ್ಥಿ ಶುಲ್ಕ ಪಾವತಿ ಆನ್‌ಲೈನ್ ಮಾಡಬಾರದು.',
    ];
    for (const text of forms) {
      const an = analyzeRequest(text, null, 'm', 'en');
      const conflicts = detectConflicts(an.requirements, [], text);
      expect(conflicts, text).toHaveLength(1);
    }
  });

  it('removes the rejected statement from the accepted requirements', () => {
    // Pre-fix: the conflict was marked resolved and BOTH contradictory
    // requirements stayed in the accepted analysis (and in the brief).
    const an = analyzeRequest(KN, null, 'm', 'en');
    const conflict = detectConflicts(an.requirements, [], KN)[0];
    const before = an.requirements.length;
    /* “first” = keep the first statement; the second leaves the analysis. */
    const result = applyConflictResolution(an, conflict, 'first');
    expect(result.changed).toBe(true);
    expect(result.requirements.length).toBe(before - 1);
    expect(result.requirements.some(r => r.text === conflict.second.text)).toBe(false);
    expect(result.requirements.some(r => r.text === conflict.first.text)).toBe(true);
    expect(result.readiness.score).toBeGreaterThanOrEqual(0);
  });

  it('the other direction keeps the exclusion and drops the inclusion', () => {
    const an = analyzeRequest(KN, null, 'm', 'en');
    const conflict = detectConflicts(an.requirements, [], KN)[0];
    const result = applyConflictResolution(an, conflict, 'second');
    expect(result.requirements).toHaveLength(1);
    expect(result.requirements[0].text).toBe(conflict.second.text);
  });

  it('keeps both statements when the reviewer chooses “both”', () => {
    const an = analyzeRequest(KN, null, 'm', 'en');
    const conflict = detectConflicts(an.requirements, [], KN)[0];
    const result = applyConflictResolution(an, conflict, 'both');
    expect(result.changed).toBe(false);
    expect(result.requirements).toHaveLength(an.requirements.length);
  });
});

/* ── 4. Accepting a scope change updates the accepted state ────────── */

describe('correction 4 — accepting a scope change applies it to the requirements', () => {
  function comparison() {
    const v1 = snap(1, 'Build the site. Delivery deadline is 15 January 2026. Search is required.', [
      req('a', 'Build the site.'), req('b', 'Delivery deadline is 15 January 2026.', 'timeline'),
      req('c', 'Search is required.'),
    ]);
    /* “search is no longer needed” states the removal explicitly — otherwise
       follow-up mode correctly carries the item over. */
    const v2 = snap(2, 'Build the site. Delivery deadline is 15 February 2026. Wishlist is required. Search is no longer needed.', [
      req('d', 'Build the site.'), req('e', 'Delivery deadline is 15 February 2026.', 'timeline'),
      req('f', 'Wishlist is required.'),
    ]);
    return compareSnapshots(v1, v2, { projectId: 'p', mode: 'follow-up' });
  }

  it('adds, modifies and removes according to the reviewed change', () => {
    const an = analyzeRequest('Build the site. Delivery deadline is 15 January 2026. Search is required.', null, 'm', 'en');
    const cmp = comparison();

    const modified = cmp.changes.find(c => c.kind === 'modified')!;
    const afterModify = applyAcceptedChange(an, modified);
    expect(afterModify.applied).toBe(true);
    expect(afterModify.requirements.some(r => r.text.includes('15 February 2026'))).toBe(true);
    expect(afterModify.requirements.some(r => r.text.includes('15 January 2026'))).toBe(false);

    const added = cmp.changes.find(c => c.kind === 'added')!;
    const afterAdd = applyAcceptedChange(an, added);
    expect(afterAdd.applied).toBe(true);
    expect(afterAdd.requirements.some(r => /Wishlist/i.test(r.text))).toBe(true);

    const removed = cmp.changes.find(c => c.kind === 'removed')!;
    const afterRemove = applyAcceptedChange(an, removed);
    expect(afterRemove.applied).toBe(true);
    expect(afterRemove.requirements.some(r => /Search/i.test(r.text))).toBe(false);
  });

  it('never applies an ambiguous (needs-review) or unchanged item', () => {
    const an = analyzeRequest('Build the site.', null, 'm', 'en');
    const needsReview = {
      id: 'x', kind: 'needs-review' as const, stableKey: 'features|build|', category: 'features' as const,
      explanation: '', impact: { scope: '', schedule: '', cost: '' }, review: 'proposed' as const,
    };
    const result = applyAcceptedChange(an, needsReview);
    expect(result.applied).toBe(false);
    expect(result.reason).toMatch(/ambiguous/i);
    expect(result.requirements).toHaveLength(an.requirements.length);
  });
});

/* ── Undecided values and answered vague questions ─────────────────── */

describe('undecided answers never become requirements', () => {
  it('rejects a figure that rides along with “not decided yet”', () => {
    const p = projectFor('Build a college attendance website for students and teachers.');
    for (const text of [
      'Budget not decided yet, maybe around ₹50,000.',
      'बजट तय नहीं हुआ, लगभग ₹50,000.',
    ]) {
      const { answer, proposal } = processAnswer(p, askFor(p, 'budget'), text, NOW);
      expect(answer.status, text).toBe('needs-clarification');
      expect(proposal, text).toBeNull();
      expect(answer.validation.issues.join(' ')).toMatch(/not decided/i);
    }
  });
});

describe('answering a vague question clears the ambiguity it came from', () => {
  it('drops the ambiguity on approval, not only the question', () => {
    const p = projectFor('Build a modern, user-friendly college attendance website for students.');
    const ambiguity = p.analysis!.ambiguities[0];
    expect(ambiguity).toBeDefined();
    const vague: ClarificationQuestion = {
      id: 'qv', text: ambiguity.question, priority: 'important', kind: 'vague', sourceId: ambiguity.id,
    };
    p.questions = [...p.questions, vague];
    const { answer, proposal } = processAnswer(p, vague, 'Use a clean catalogue-style layout with large photos.', NOW);
    expect(proposal).not.toBeNull();
    expect(proposal!.removeAmbiguityIds).toContain(ambiguity.id);

    const state = computeApproval({ ...p, proposals: [proposal!], answers: [answer] }, proposal!.id);
    expect(state.ok).toBe(true);
    expect(state.ambiguities!.some(a => a.id === ambiguity.id)).toBe(false);
  });
});

/* ── Round 3 final pass: resolution, compatible limits, money-only budgets ── */

describe('final pass — conflict resolution keeps exactly the chosen statement', () => {
  it('keeps the chosen budget and removes only the other one', () => {
    // Reported bug: resolving deleted BOTH budgets. Every budget requirement
    // shares the stable key `budget|budget|`, so key matching hit both.
    const text = 'Budget is ₹20,000. Budget is ₹45,000.';
    const an = analyzeRequest(text, null, 'm', 'en');
    const conflict = detectConflicts(an.requirements, [], text)[0];
    expect(conflict).toBeDefined();
    expect(an.requirements).toHaveLength(2);

    const keepFirst = applyConflictResolution(an, conflict, 'first');
    expect(keepFirst.removed).toHaveLength(1);
    expect(keepFirst.requirements).toHaveLength(1);
    expect(keepFirst.requirements[0].text).toBe(conflict.first.text);

    const keepSecond = applyConflictResolution(an, conflict, 'second');
    expect(keepSecond.removed).toHaveLength(1);
    expect(keepSecond.requirements).toHaveLength(1);
    expect(keepSecond.requirements[0].text).toBe(conflict.second.text);
  });

  it('keeps the chosen deadline and removes only the other one', () => {
    const text = 'Final delivery deadline is 30 December 2026. Final delivery deadline is 15 January 2027.';
    const an = analyzeRequest(text, null, 'm', 'en');
    const conflict = detectConflicts(an.requirements, [], text)[0];
    expect(conflict).toBeDefined();
    const result = applyConflictResolution(an, conflict, 'first');
    expect(result.removed).toHaveLength(1);
    expect(result.requirements.some(r => r.text === conflict.second.text)).toBe(false);
    expect(result.requirements.some(r => r.text === conflict.first.text)).toBe(true);
  });
});

describe('final pass — compatible budget limits are not contradictions', () => {
  const compatible: Array<[string, string]> = [
    ['The maximum budget is ₹45,000.', 'The budget is ₹20,000.'],
    ['The budget is at most ₹45,000.', 'The expected budget is ₹20,000.'],
    ['Budget up to ₹45,000.', 'Budget is around ₹40,000.'],
    ['The budget is between ₹20,000 and ₹45,000.', 'The budget is ₹45,000.'],
    ['Budget is ₹20,000 to ₹45,000.', 'Budget is ₹30,000.'],
    ['Budget range is ₹20,000 – ₹45,000.', 'Budget is ₹25,000.'],
    ['The budget is ₹45,000 maximum.', 'The budget is ₹45,000.'],
    ['We need at least ₹20,000.', 'The budget is ₹45,000.'],
  ];
  for (const [a, b] of compatible) {
    it(`no conflict: ${a} / ${b}`, () => {
      const text = `${a} ${b}`;
      const an = analyzeRequest(text, null, 'm', 'en');
      expect(detectConflicts(an.requirements, [], text)).toHaveLength(0);
    });
  }

  it('still reports a genuine budget contradiction', () => {
    const text = 'The budget is ₹20,000. The budget is ₹45,000.';
    const an = analyzeRequest(text, null, 'm', 'en');
    expect(detectConflicts(an.requirements, [], text)).toHaveLength(1);
  });

  it('still reports a figure above a stated maximum', () => {
    const text = 'The maximum budget is ₹45,000. The budget is ₹60,000.';
    const an = analyzeRequest(text, null, 'm', 'en');
    const conflicts = detectConflicts(an.requirements, [], text);
    expect(conflicts.length).toBeGreaterThanOrEqual(1);
    expect(conflicts[0].type).toBe('budget');
  });
});

describe('final pass — a budget answer must state money, not a count', () => {
  it('rejects an unrelated large count', () => {
    const p = projectFor('Build a college attendance website for students and teachers.');
    const { answer, proposal } = processAnswer(p, askFor(p, 'budget'), 'I have 5000 followers.', NOW);
    expect(answer.status).toBe('needs-clarification');
    expect(proposal).toBeNull();
    expect(answer.validation.issues.join(' ')).toMatch(/no positive figure/i);
  });

  it('accepts money written with a currency mark, a word, or a magnitude', () => {
    const p = projectFor('Build a college attendance website for students and teachers.');
    for (const text of ['₹50,000 total.', 'Our budget is 50000 rupees.', 'Around 3 lakh.']) {
      const { answer, proposal } = processAnswer(p, askFor(p, 'budget'), text, NOW);
      expect(answer.status, text).toBe('proposed');
      expect(proposal, text).not.toBeNull();
    }
  });

  it('accepts a bare amount only when the answer says it is the budget', () => {
    const p = projectFor('Build a college attendance website for students and teachers.');
    expect(processAnswer(p, askFor(p, 'budget'), 'The budget is 50000.', NOW).answer.status).toBe('proposed');
    expect(processAnswer(p, askFor(p, 'budget'), 'We have 50000 students.', NOW).answer.status).toBe('needs-clarification');
  });
});
