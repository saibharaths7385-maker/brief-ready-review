/**
 * Two defects found by external review of the previous build — reproduced here
 * first, then fixed.
 *
 * BUG 1 — evidence corruption across SUCCESSIVE revisions.
 *   A requirement whose sentence the client never repeated keeps the earlier
 *   message as its evidence source. On the SECOND publish the publisher took
 *   the *current* message as the new source without checking that the quote is
 *   actually in it, so the offsets pointed into a text that never contained the
 *   sentence.
 *
 * BUG 2 — conditional requirements become mandatory after publishing.
 *   “Include a chat feature if the budget allows” is extracted as conditional.
 *   Approving it as a scope change re-created the requirement with
 *   `conditional: false` hard-coded, so the accepted brief treated an optional,
 *   condition-bound item as a commitment.
 */
import { describe, expect, it } from 'vitest';
import { analyzeRequest } from '../src/engine/analyze';
import { publishApprovedAnalysis } from '../src/engine/scope/publish';
import type { Analysis, Requirement, ScopeChange, ScopeComparison } from '../src/types';

const T1 = 'Add a login page. Support must answer within 4 hours.';
const T2 = 'Add a login page. Add a dashboard.';
const T3 = 'Add a login page. Add a dashboard. Add monthly reports.';

function change(over: Partial<ScopeChange> & { id: string; kind: ScopeChange['kind'] }): ScopeChange {
  return {
    stableKey: `features|${over.id}|`, category: 'features', explanation: '',
    impact: { scope: '', schedule: '', cost: '' }, review: 'proposed', ...over,
  } as ScopeChange;
}

function comparison(changes: ScopeChange[]): ScopeComparison {
  return {
    id: 'cmp', projectId: 'p', fromSnapshotId: 's1', toSnapshotId: 's2', fromVersion: 1, toVersion: 2,
    mode: 'follow-up', createdAt: new Date().toISOString(), changes,
    counts: { added: 0, removed: 0, modified: 0, unchanged: 0, needsReview: 0 },
  } as ScopeComparison;
}

/** Every quotation must resolve inside the text it names (the current message
 *  when no earlier source is recorded). */
const evidenceOk = (analysis: Analysis, currentText: string) => analysis.requirements.every((r) => {
  if (!r.evidence) return true;
  const text = r.evidence.sourceText ?? currentText;
  return text.slice(r.evidence.start, r.evidence.end) === r.evidence.quote;
});

describe('BUG 1 — evidence survives two successive revisions', () => {
  it('keeps the FIRST message as the source of a quotation the client never repeated', () => {
    const accepted = analyzeRequest(T1, null, 'm', 'en');
    const support = accepted.requirements.find((r) => /4 hours/.test(r.text))!;
    expect(support, 'the support requirement must exist in the first analysis').toBeTruthy();

    /* First revision: the support sentence is not repeated; a dashboard is added. */
    const draft1 = analyzeRequest(T2, null, 'm', 'en');
    const plan1 = publishApprovedAnalysis({
      accepted, draft: draft1,
      comparison: comparison([change({ id: 'c1', kind: 'added', review: 'accepted', after: { text: 'Add a dashboard' } })]),
      draftText: T2, acceptedText: T1,
    });
    const afterFirst = plan1.analysis.requirements.find((r) => /4 hours/.test(r.text))!;
    expect(afterFirst.evidence?.sourceText, 'first publish names the first message').toBe(T1);
    expect(T1.slice(afterFirst.evidence!.start, afterFirst.evidence!.end)).toBe(afterFirst.evidence!.quote);

    /* Second revision: the sentence is still not repeated and the current
       message (T2) does NOT contain it. The source must stay T1. */
    const draft2 = analyzeRequest(T3, null, 'm', 'en');
    const plan2 = publishApprovedAnalysis({
      accepted: plan1.analysis, draft: draft2,
      comparison: comparison([change({ id: 'c2', kind: 'added', review: 'accepted', after: { text: 'Add monthly reports' } })]),
      draftText: T3, acceptedText: T2,
    });
    const afterSecond = plan2.analysis.requirements.find((r) => /4 hours/.test(r.text))!;
    expect(afterSecond.evidence?.sourceText, 'second publish must not re-point the quote').toBe(T1);
    expect(T1.slice(afterSecond.evidence!.start, afterSecond.evidence!.end)).toBe(afterSecond.evidence!.quote);
    expect(evidenceOk(plan2.analysis, T3)).toBe(true);
  });

  it('re-anchors to the new message when the client does repeat the sentence', () => {
    const accepted = analyzeRequest(T1, null, 'm', 'en');
    const plan = publishApprovedAnalysis({
      accepted,
      draft: analyzeRequest(`${T1} Add a dashboard.`, null, 'm', 'en'),
      comparison: comparison([]),
      draftText: `${T1} Add a dashboard.`, acceptedText: T1,
    });
    const support = plan.analysis.requirements.find((r) => /4 hours/.test(r.text))!;
    expect(support.evidence?.sourceText).toBeUndefined();
    expect(`${T1} Add a dashboard.`.slice(support.evidence!.start, support.evidence!.end)).toBe(support.evidence!.quote);
  });
});

describe('BUG 2 — a conditional requirement stays conditional after publishing', () => {
  const CONDITIONAL = 'Include a chat feature if the budget allows.';

  function draftWithConditional(): Analysis {
    const analysis = analyzeRequest(CONDITIONAL, null, 'm', 'en');
    const chat = analysis.requirements.find((r) => /chat/i.test(r.text));
    expect(chat, 'the chat requirement must be extracted').toBeTruthy();
    /* The extractor is the source of truth for the conditional reading. */
    expect(chat!.conditional, 'extraction marks it conditional').toBe(true);
    return analysis;
  }

  it('keeps conditional: true and the condition wording when the change is approved', () => {
    const draft = draftWithConditional();
    const chat = draft.requirements.find((r) => /chat/i.test(r.text))!;
    const acceptedBase = analyzeRequest('Add a login page.', null, 'm', 'en');

    const plan = publishApprovedAnalysis({
      accepted: acceptedBase, draft,
      comparison: comparison([change({
        id: 'c-chat', kind: 'added', review: 'accepted', after: { text: chat.text },
      })]),
      draftText: CONDITIONAL, acceptedText: 'Add a login page.',
    });

    const published = plan.analysis.requirements.find((r) => /chat/i.test(r.text))!;
    expect(published.conditional).toBe(true);
    expect(published.condition ?? '').toMatch(/budget allows/i);
  });

  it('does not turn an unconditional requirement into a commitment-free one', () => {
    const draft = analyzeRequest('Include a dashboard.', null, 'm', 'en');
    const dash = draft.requirements.find((r) => /dashboard/i.test(r.text))!;
    expect(dash.conditional).toBe(false);
    const plan = publishApprovedAnalysis({
      accepted: analyzeRequest('Add a login page.', null, 'm', 'en'),
      draft,
      comparison: comparison([change({ id: 'c-dash', kind: 'added', review: 'accepted', after: { text: dash.text } })]),
      draftText: 'Include a dashboard.', acceptedText: 'Add a login page.',
    });
    const published = plan.analysis.requirements.find((r) => /dashboard/i.test(r.text))!;
    expect(published.conditional).toBe(false);
    expect(published.optional).toBe(false);
  });

  it('carries other dispositions too (deferred and optional)', () => {
    const deferredText = 'We may add a mobile app in a later phase.';
    const draft = analyzeRequest(deferredText, null, 'm', 'en');
    const mobile = draft.requirements.find((r) => /mobile app/i.test(r.text));
    expect(mobile, 'deferred wording must be extracted').toBeTruthy();
    const plan = publishApprovedAnalysis({
      accepted: analyzeRequest('Add a login page.', null, 'm', 'en'),
      draft,
      comparison: comparison([change({ id: 'c-mob', kind: 'added', review: 'accepted', after: { text: mobile.text } })]),
      draftText: deferredText, acceptedText: 'Add a login page.',
    });
    const published = plan.analysis.requirements.find((r) => r.text === mobile!.text)!;
    expect(published.conditional).toBe(mobile.conditional);
    expect(Boolean(published.deferred)).toBe(Boolean(mobile.deferred));
    expect(Boolean(published.optional)).toBe(Boolean(mobile.optional));
  });
});
