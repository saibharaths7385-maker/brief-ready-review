import { it, expect } from 'vitest';
import { analyzeRequest } from '../src/engine/analyze';
import { detectConflicts } from '../src/engine/conflicts';
import { processAnswer, computeApproval } from '../src/engine/clarification';
import { compareSnapshots, createSnapshot } from '../src/engine/scope';
import { detectLanguage } from '../src/i18n/detect';
import type { Analysis, ClarificationQuestion, Project, Requirement } from '../src/types';

/**
 * Audit regression suite (2026-12-25).
 *
 * Each test locks in the FIXED behaviour for a problem found in the
 * independent audit of the Round 3 delivery. Pre-fix behaviour is noted
 * in comments so a regression failure points straight at the old bug.
 */

const NOW = '2026-12-22T12:00:00.000Z';

function projectFor(rawText: string, updatedAt = '2026-12-22T11:00:00.000Z'): Project {
  const analysis = analyzeRequest(rawText, null, 'message:1', 'en');
  return {
    id: 'proj-audit', name: 'Audit', createdAt: '2026-12-22T10:00:00.000Z',
    updatedAt, rawText, projectTypeOverride: null, analysis,
    brief: null, tasks: [], questions: analysis.questions.map(q => ({ ...q })), removedQuestions: [],
  };
}

function req(id: string, text: string, extra: Partial<Requirement> = {}): Requirement {
  return { id, text, category: 'features', status: 'confirmed', explanation: '', optional: false, conditional: false, source: 'client', ...extra };
}
function snap(version: number, rawText: string, requirements: Requirement[]) {
  const analysis = { projectType: 'website', confidence: 0.8, requirements, ambiguities: [], missing: [], questions: [], risks: [], readiness: { score: 60, criteria: [], deductions: [], disclaimer: '' }, suggestions: [], sourceText: rawText } as unknown as Analysis;
  return createSnapshot({ projectId: 'p', version, rawText, sourceRef: 'm', requirements, analysis, readinessScore: 60, brief: null, changeStatus: version === 1 ? 'initial' : 'revision' });
}

it('R1: budget answer without a figure is rejected, never proposed', () => {
  // Pre-fix: status=proposed, readiness 21→31, candidate "[budget] I have 3 dogs."
  // fabricated by synthesis (analyzeRequest('I have 3 dogs.') extracts nothing).
  const p = projectFor('Build a college attendance website for students and teachers.');
  const missing = p.analysis!.missing.find(m => m.key === 'budget');
  expect(missing).toBeDefined();
  const q: ClarificationQuestion = { id: 'qb', text: missing!.question, priority: 'important', sourceId: missing!.id };
  const { answer, proposal } = processAnswer(p, q, 'I have 3 dogs.', NOW);
  expect(answer.status).toBe('needs-clarification');
  expect(answer.validation.ok).toBe(false);
  expect(proposal).toBeNull();
  expect(answer.validation.issues.some(i => /no positive figure/i.test(i))).toBe(true);
});

it('R2: identical deadlines in different formats do not conflict', () => {
  // Pre-fix: 3 of 4 pairs produced false deadline conflicts (format not normalized).
  const pairs: Array<[string, string]> = [
    ['Delivery deadline is 30 December 2026.', 'Delivery deadline is December 30, 2026.'],
    ['Delivery deadline is 30/12/2026.', 'Delivery deadline is December 30, 2026.'],
    ['Delivery deadline is Dec 30, 2026.', 'Delivery deadline is December 30 2026.'],
    ['Final delivery is on 30th December.', 'Final delivery is on December 30.'],
  ];
  for (const [a, b] of pairs) {
    const an = analyzeRequest(`${a} ${b}`, null, 'm', 'en');
    const c = detectConflicts(an.requirements, [], `${a} ${b}`);
    expect(c, `pair: ${a} / ${b}`).toHaveLength(0);
  }
});

it('R3: contradictory React statements produce exactly one conflict', () => {
  // Pre-fix: two overlapping conflicts (duplicate pass double-counted).
  const text = 'Use React for the dashboard. The dashboard must not use React.';
  const an = analyzeRequest(text, null, 'm', 'en');
  const c = detectConflicts(an.requirements, [], text);
  expect(c).toHaveLength(1);
  expect(`${c[0].first.text} ${c[0].second.text}`.toLowerCase()).toContain('react');
});

it('R4: Kannada negation is an excluded requirement, not commercial', () => {
  // Pre-fix: category=commercial, excluded=false, conflicts=0 — polarity lost.
  const text = 'ಆನ್‌ಲೈನ್ ಪಾವತಿ ಸೇರಿಸಬಾರದು. ವಿದ್ಯಾರ್ಥಿಗಳ ಹಾಜರಾತಿ ಟ್ರ್ಯಾಕ್ ಮಾಡಬೇಕು.';
  const an = analyzeRequest(text, null, 'm', 'en');
  expect(an.extractionLanguage).toBe('kn');
  const excl = an.requirements.filter(r => r.excluded);
  expect(excl.length).toBeGreaterThan(0);
  for (const r of excl) expect(r.category).not.toBe('commercial');
  expect(detectConflicts(an.requirements, [], text)).toHaveLength(0);
});

it('R5: Hindi payment contradiction is detected', () => {
  // Pre-fix: categories differed + statements unsignaled → 0 conflicts.
  const text = 'वेबसाइट में ऑनलाइन भुगतान शामिल करना है। वेबसाइट में ऑनलाइन भुगतान शामिल नहीं करना है।';
  const an = analyzeRequest(text, null, 'm', 'en');
  const c = detectConflicts(an.requirements, [], text);
  expect(c).toHaveLength(1);
});

it('R6: Hindi objective sentence is extracted as objective', () => {
  // Pre-fix: role शिक्षक + करना है fired the role path first, keywordउपस्थिति
  // mapped it to "functional"; missing[] still listed objective.
  const text = 'छात्रों के लिए कॉलेज उपस्थिति वेबसाइट बनानी है। इसका उद्देश्य शिक्षकों की उपस्थिति को ऑनलाइन ट्रैक करना है। छात्र अपनी उपस्थिति देख सकते हैं।';
  const an = analyzeRequest(text, null, 'm', 'en');
  expect(an.extractionLanguage).toBe('hi');
  expect(an.missing.map(m => m.key)).not.toContain('objective');
  const obj = an.requirements.find(r => r.category === 'objective');
  expect(obj).toBeDefined();
  expect(obj!.text).toContain('उद्देश्य');
});

it('R7: Telugu text is detected as Telugu', () => {
  // Pre-fix: code=unknown, basis=ascii (no Telugu block in SCRIPT_RANGES).
  const d = detectLanguage('విద్యార్థుల హాజరును ట్రాక్ చేయడానికి వెబ్‌సైట్ కావాలి.');
  expect(d.code).toBe('te');
  expect(d.basis).toBe('script');
});

it('R8: deadline change across versions is a modification, not an addition', () => {
  // Pre-fix: new deadline id → kind=added, old text → unchanged (real change hidden).
  const v1 = snap(1, 'Build the site. Delivery deadline is December 30.', [
    req('a', 'Build the site.'),
    req('b', 'Delivery deadline is December 30.', { category: 'timeline' }),
  ]);
  const v2 = snap(2, 'Build the site. Delivery deadline is January 15.', [
    req('c', 'Build the site.'),
    req('d', 'Delivery deadline is January 15.', { category: 'timeline' }),
  ]);
  const cmp = compareSnapshots(v1, v2, { projectId: 'p', mode: 'follow-up' });
  const modified = cmp.changes.filter(c => c.kind === 'modified');
  expect(modified).toHaveLength(1);
  expect(modified[0].before?.text).toContain('December 30');
  expect(modified[0].after?.text).toContain('January 15');
  expect(cmp.changes.some(c => c.kind === 'added')).toBe(false);
});

it('R9: answering a vague question removes it from project.questions on approval', () => {
  // Pre-fix: removeQuestionIds only had the generated id — the vague question
  // lives in project.questions (no sourceId), so it survived approval.
  const p = projectFor('Build a college attendance website.');
  const vagueQ: ClarificationQuestion = { id: 'qv', text: 'How fast should the pages load?', priority: 'important', kind: 'vague' };
  p.questions = [...p.questions, vagueQ];
  const { answer, proposal } = processAnswer(p, vagueQ, 'Pages should load within 2 seconds on mobile.', NOW);
  expect(proposal).not.toBeNull();
  expect(proposal!.removeQuestionIds).toContain('qv');
  // Apply-side filter exactly as App.tsx does it:
  const remaining = p.questions.filter(q => !new Set(proposal!.removeQuestionIds).has(q.id));
  expect(remaining.some(q => q.id === 'qv')).toBe(false);
  const st = computeApproval({ ...p, proposals: [proposal!], answers: [answer] }, proposal!.id);
  expect(st.ok).toBe(true);
});

it('R10: unrelated answer is rejected with needs-clarification', () => {
  const p = projectFor('Build a college attendance website for students and teachers.');
  const missing = p.analysis!.missing.find(m => m.key === 'timeline');
  expect(missing).toBeDefined();
  const q: ClarificationQuestion = { id: 'qt', text: missing!.question, priority: 'critical', sourceId: missing!.id };
  const { answer, proposal } = processAnswer(p, q, 'I like pizza.', NOW);
  expect(answer.status).toBe('needs-clarification');
  expect(proposal).toBeNull();
});

it('R11: rejected proposal cannot be approved again', () => {
  const p = projectFor('Build a college attendance website.');
  const missing = p.analysis!.missing.find(m => m.key === 'budget');
  const q: ClarificationQuestion = { id: 'qb', text: missing?.question ?? 'Budget?', priority: 'important', sourceId: missing?.id };
  const { answer, proposal } = processAnswer(p, q, '₹50,000 total.', NOW);
  expect(proposal).not.toBeNull();
  const rejected = { ...p, proposals: [proposal!], answers: [answer] };
  const after = rejected.proposals!.map(x => x.id === proposal!.id ? { ...x, review: 'rejected' as const } : x);
  const st = computeApproval({ ...rejected, proposals: after }, proposal!.id);
  expect(st.ok).toBe(false);
  expect(st.error).toBe('already-reviewed');
});
