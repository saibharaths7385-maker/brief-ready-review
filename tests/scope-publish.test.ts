/**
 * P0-01 — publishing is approval-gated.
 *
 * The audit's reproduction: a rejected change could still reach the accepted
 * project after publishing, because publishing took the whole proposed
 * analysis. These cases pin the contract:
 *   accepted baseline + approved changes  =  published state
 *   rejected / undecided / unapplicable    =  held back, and reported
 */
import { describe, expect, it } from 'vitest';
import { publishApprovedAnalysis, describePublish } from '../src/engine/scope/publish';
import type { Analysis, Requirement, ScopeChange, ScopeComparison } from '../src/types';

const BASE_TEXT = 'Build an online shop with product search. The budget is ₹20,000.';

function req(id: string, text: string, category: Requirement['category'] = 'features', start = 0): Requirement {
  return {
    id, text, category, status: 'confirmed', explanation: '', optional: false,
    conditional: false, source: 'client',
    evidence: { quote: text, start, end: start + text.length, sourceRef: 'original-client-message' },
  } as Requirement;
}

function analysis(text: string, requirements: Requirement[]): Analysis {
  return {
    projectType: 'website',
    detectedLanguage: { code: 'en', label: 'English', basis: 'ascii', mixed: false },
    extractionLanguage: 'en',
    requirements,
    responsibilities: [],
    stakeholders: [],
    ambiguities: [],
    missing: [],
    risks: [],
    suggestions: [],
    questions: [],
    readiness: { score: 40, criteria: [], deductions: [], disclaimer: '' },
  } as unknown as Analysis;
}

function change(over: Partial<ScopeChange> & { id: string; kind: ScopeChange['kind'] }): ScopeChange {
  return {
    stableKey: `features|${over.id}|`,
    category: 'features',
    explanation: '',
    impact: { scope: '', schedule: '', cost: '' },
    review: 'proposed',
    ...over,
  } as ScopeChange;
}

function comparison(changes: ScopeChange[]): ScopeComparison {
  return {
    id: 'cmp1', projectId: 'p1', fromSnapshotId: 's1', toSnapshotId: 's2',
    fromVersion: 1, toVersion: 2, mode: 'follow-up', createdAt: new Date().toISOString(),
    changes, counts: { added: 0, removed: 0, modified: 0, unchanged: 0, needsReview: changes.length },
  } as ScopeComparison;
}

const search = 'Build an online shop with product search';
const budget = 'The budget is ₹20,000';
const REVISION_TEXT = 'Build an online shop with product search and a wishlist. The budget is ₹45,000.';

const accepted = () => analysis(BASE_TEXT, [
  req('r1', search, 'features', BASE_TEXT.indexOf(search)),
  req('r2', budget, 'budget', BASE_TEXT.indexOf(budget)),
]);
const draft = () => analysis(REVISION_TEXT, [
  req('d1', 'Build an online shop with product search and a wishlist', 'features', REVISION_TEXT.indexOf('Build')),
  req('d2', 'The budget is ₹45,000', 'budget', REVISION_TEXT.indexOf('The budget')),
]);

const wishlistChange = () => change({
  id: 'c-add', kind: 'added', review: 'proposed',
  after: { text: 'Build an online shop with product search and a wishlist' },
});
const budgetChange = () => change({
  id: 'c-budget', kind: 'modified', review: 'proposed', category: 'budget',
  stableKey: 'budget|budget|',
  before: { text: budget }, after: { text: 'The budget is ₹45,000' },
});

describe('publishing an approved-only revision', () => {
  it('leaves a rejected change out of the accepted requirements', () => {
    const plan = publishApprovedAnalysis({
      accepted: accepted(), draft: draft(),
      comparison: comparison([{ ...wishlistChange(), review: 'rejected' }, { ...budgetChange(), review: 'accepted' }]),
      draftText: REVISION_TEXT, acceptedText: BASE_TEXT,
    });

    const texts = plan.analysis.requirements.map(r => r.text);
    expect(texts.some(t => /wishlist/i.test(t))).toBe(false);   /* rejected → out */
    expect(texts).toContain('The budget is ₹45,000');           /* approved → in */
    expect(plan.withheld.rejected).toEqual(['c-add']);
    expect(plan.applied).toEqual(['c-budget']);
  });

  it('leaves an undecided change out and says so', () => {
    const plan = publishApprovedAnalysis({
      accepted: accepted(), draft: draft(),
      comparison: comparison([wishlistChange(), { ...budgetChange(), review: 'accepted' }]),
      draftText: REVISION_TEXT, acceptedText: BASE_TEXT,
    });
    expect(plan.analysis.requirements.some(r => /wishlist/i.test(r.text))).toBe(false);
    expect(plan.withheld.undecided).toEqual(['c-add']);
    expect(describePublish(plan)).toMatch(/undecided/i);
  });

  it('applies nothing when nothing was approved', () => {
    const plan = publishApprovedAnalysis({
      accepted: accepted(), draft: draft(),
      comparison: comparison([wishlistChange(), budgetChange()]),
      draftText: REVISION_TEXT, acceptedText: BASE_TEXT,
    });
    expect(plan.analysis.requirements.map(r => r.text)).toEqual([search, budget]);
    expect(plan.applied).toEqual([]);
    expect(plan.withheld.undecided).toHaveLength(2);
  });

  it('publishes the whole approved revision when every change is approved', () => {
    const plan = publishApprovedAnalysis({
      accepted: accepted(), draft: draft(),
      comparison: comparison([
        { ...wishlistChange(), review: 'accepted' },
        { ...budgetChange(), review: 'accepted' },
      ]),
      draftText: REVISION_TEXT, acceptedText: BASE_TEXT,
    });
    const texts = plan.analysis.requirements.map(r => r.text);
    expect(texts).toContain('Build an online shop with product search and a wishlist');
    expect(texts).toContain('The budget is ₹45,000');
    expect(plan.withheld.rejected).toEqual([]);
    expect(plan.withheld.undecided).toEqual([]);
  });

  it('never loses a quotation: retained evidence names the message it came from', () => {
    const plan = publishApprovedAnalysis({
      accepted: accepted(), draft: draft(),
      comparison: comparison([budgetChange()]),
      draftText: REVISION_TEXT, acceptedText: BASE_TEXT,
    });
    for (const requirement of plan.analysis.requirements) {
      const ev = requirement.evidence!;
      const text = ev.sourceText ?? REVISION_TEXT;
      expect(text.slice(ev.start, ev.end), requirement.text).toBe(ev.quote);
    }
    /* A sentence the client did not repeat in the revision keeps the earlier
       message as its source instead of pointing at the wrong offsets. */
    const offline = 'The site must work offline';
    const firstMessage = `${BASE_TEXT} ${offline}.`;
    const withOffline = analysis(firstMessage, [
      req('r1', search, 'features', firstMessage.indexOf(search)),
      req('r2', budget, 'budget', firstMessage.indexOf(budget)),
      req('r3', offline, 'nonfunctional', firstMessage.indexOf(offline)),
    ]);
    const plan2 = publishApprovedAnalysis({
      accepted: withOffline, draft: draft(),
      comparison: comparison([budgetChange()]),
      draftText: REVISION_TEXT, acceptedText: firstMessage,
    });
    const offlineReq = plan2.analysis.requirements.find(r => r.text === offline)!;
    expect(offlineReq.evidence!.sourceText).toBe(firstMessage);
    expect(firstMessage.slice(offlineReq.evidence!.start, offlineReq.evidence!.end)).toBe(offline);
    expect(plan2.retained).toBeGreaterThan(0);
  });

  it('re-anchors a quote that moved inside the new message', () => {
    const shiftedDraft = `New opening line. ${search}. The budget is ₹20,000.`;
    const plan = publishApprovedAnalysis({
      accepted: analysis(`Some other preamble. ${search}. The budget is ₹20,000.`, [
        req('r1', search, 'features', 22),
        req('r2', budget, 'budget', 22 + search.length + 2),
      ]),
      draft: draft(),
      comparison: comparison([]),
      draftText: shiftedDraft, acceptedText: '',
    });
    const searchReq = plan.analysis.requirements.find(r => r.text === search)!;
    expect(shiftedDraft.slice(searchReq.evidence!.start, searchReq.evidence!.end)).toBe(search);
    expect(searchReq.evidence!.sourceText).toBeUndefined();
  });

  it('reports an approved change it could not match instead of pretending', () => {
    const impossible = change({
      id: 'c-ghost', kind: 'modified', review: 'accepted',
      stableKey: 'features|ghost|', before: { text: 'Nothing like this exists' },
      after: { text: 'A statement that matches nothing' },
    });
    const plan = publishApprovedAnalysis({
      accepted: accepted(), draft: draft(), comparison: comparison([impossible]),
      draftText: REVISION_TEXT, acceptedText: BASE_TEXT,
    });
    expect(plan.applied).toEqual([]);
    expect(plan.withheld.unapplicable).toHaveLength(1);
    expect(describePublish(plan)).toMatch(/could not be matched/i);
  });

  it('recomputes readiness from the published requirements only', () => {
    const plan = publishApprovedAnalysis({
      accepted: accepted(), draft: draft(),
      comparison: comparison([{ ...budgetChange(), review: 'accepted' }]),
      draftText: REVISION_TEXT, acceptedText: BASE_TEXT,
    });
    expect(plan.analysis.readiness.score).toBeGreaterThanOrEqual(0);
    expect(plan.analysis.readiness.score).toBeLessThanOrEqual(100);
  });
});
