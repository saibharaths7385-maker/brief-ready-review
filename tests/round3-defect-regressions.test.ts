import { describe, it, expect } from 'vitest';
import { analyzeRequest } from '../src/engine/analyze';
import { extractRequirements } from '../src/engine/extraction';
import { detectConflicts } from '../src/engine/conflicts';
import { normalizeRequirement } from '../src/engine/conflicts/normalize';
import { applyAcceptedChange, compareSnapshots, createSnapshot } from '../src/engine/scope';
import type { Analysis, Requirement } from '../src/types';

/**
 * Regressions for the defects the independent corpus exposed (Task 1, Task 2).
 * Each test names the pre-fix behaviour so a future change cannot quietly bring
 * it back.
 */

const text = (input: string) => extractRequirements(input).map(r => `${r.category}:${r.text}`);
const analysis = (input: string) => analyzeRequest(input, null, 'regression', 'en');
const conflicts = (input: string) => {
  const a = analysis(input);
  return detectConflicts(a.requirements, a.responsibilities ?? [], input);
};

describe('Task 1 — extraction and classification defects', () => {
  it('keeps an optional item when the tail says “not essential”', () => {
    // Pre-fix: only the negation survived, as an exclusion; the receipt vanished.
    const reqs = analysis('A receipt emailed to the customer would be nice, but not essential.').requirements;
    const receipt = reqs.find(r => /receipt/i.test(r.text));
    expect(receipt).toBeDefined();
    expect(receipt!.optional).toBe(true);
    expect(receipt!.excluded).not.toBe(true);
  });

  it('keeps an undecided responsibility and asks about it', () => {
    // Pre-fix: the whole sentence was dropped, so nobody was asked for the images.
    const a = analysis("We haven't decided who will provide product images yet.");
    const seen = JSON.stringify(a.requirements) + JSON.stringify(a.responsibilities ?? []);
    expect(seen).toMatch(/product images/i);
    const asked = a.questions.map(q => q.text).join(' ');
    expect(asked.length).toBeGreaterThan(0);
    expect(a.requirements.every(r => !(r.status === 'confirmed' && /product images/i.test(r.text)))).toBe(true);
  });

  it('records a “might” supplier as unconfirmed and never as a commitment', () => {
    const a = analysis('The vendor might supply the stock spreadsheet; please ask us before importing anything.');
    const reqs = a.requirements.filter(r => /stock spreadsheet/i.test(r.text));
    expect(reqs.length).toBeGreaterThan(0);
    expect(reqs.every(r => r.status !== 'confirmed' || r.proposed || r.conditional)).toBe(true);
    expect(a.questions.some(q => /spreadsheet|vendor/i.test(q.text))).toBe(true);
  });

  it('separates a customer subscription from the project budget', () => {
    const out = text('Members pay ₹499 per month. My maximum project budget is ₹18,000.');
    expect(out.some(entry => entry.startsWith('commercial:₹499'))).toBe(true);
    expect(out.some(entry => entry.startsWith('budget:') && entry.includes('18,000'))).toBe(true);
  });

  it('separates total funds from a scoped cap', () => {
    // Pre-fix: the two figures were one budget entity, so this read as a contradiction.
    const input = 'We have ₹50,000 across marketing and development. Spend no more than ₹20,000 on the website.';
    expect(conflicts(input)).toHaveLength(0);
    const reqs = analysis(input).requirements;
    expect(reqs.filter(r => r.category === 'budget')).toHaveLength(2);
  });

  it('keeps a recurring project fee as a budget requirement', () => {
    // Pre-fix: every recurring figure became a commercial subscription.
    const out = text('The project fee is $2,000 per month');
    expect(out[0]).toBe('budget:$2,000 per month');
  });

  it('reads a figure after “not exceed” as a ceiling, not a subscription', () => {
    const input = 'Users pay ₹99 per month for premium access. Build cost should not exceed ₹28,000.';
    const cap = analysis(input).requirements.find(r => r.category === 'budget')!;
    expect(cap.text).toMatch(/28,000/);
    expect(cap.recurring).toBeFalsy();
  });

  it('does not turn a single passive subject into two requirements', () => {
    // Pre-fix: "Search is required." produced both a bare "Search" and the sentence.
    const out = text('Search is required.');
    expect(out).toHaveLength(1);
    expect(out[0]).toBe('functional:Search is required');
  });

  it('keeps a named deliverable stated in the passive', () => {
    expect(text('A booking form is required.')).toContain('features:booking form');
  });

  it('keeps the head of a conditional feature', () => {
    const req = analysis('We need a booking calendar. Live chat only if the budget allows.').requirements
      .find(r => /live chat/i.test(r.text));
    expect(req).toBeDefined();
    expect(req!.conditional).toBe(true);
  });

  it('treats membership pricing as customer-side revenue', () => {
    const req = analysis('Membership fees are ₹399 monthly.').requirements[0];
    expect(req.category).toBe('commercial');
    expect(req.recurring).toBeTruthy();
  });

  it('does not read the month of May as a modal “may”', () => {
    const req = analysis('Delivery is due 10 May 2027.').requirements.find(r => r.category === 'timeline')!;
    expect(req.proposed).not.toBe(true);
  });

  it('keeps a figure that follows a scale letter', () => {
    // Pre-fix: “₹399 monthly” was truncated to “₹399 m”.
    expect(text('Membership fees are ₹399 monthly.')[0]).toBe('commercial:₹399 monthly');
  });
});

describe('Task 2 — conflict detection across budgets, deadlines and quantities', () => {
  it('keeps a staged payment out of the contradiction list', () => {
    expect(conflicts('We will pay ₹30,000 up front and ₹20,000 on delivery. That is the whole project budget.')).toHaveLength(0);
  });

  it('gives each funded workstream its own scope', () => {
    const input = 'Marketing has ₹25,000 and development has ₹45,000. The website must come out of the development pot only.';
    expect(conflicts(input)).toHaveLength(0);
    const reqs = analysis(input).requirements.filter(r => r.category === 'budget');
    const scopes = reqs.map(r => normalizeRequirement(r, input).entity);
    expect(new Set(scopes).size).toBe(2);
  });

  it('does not describe a build budget as recurring because a renewal is mentioned', () => {
    const input = 'Our budget is ₹60,000 including the ₹9,000 annual domain and hosting renewal.';
    const main = analysis(input).requirements.find(r => r.text.includes('60,000'))!;
    expect(main.recurring).toBeFalsy();
    expect(normalizeRequirement(main, input).entity).toBe('budget');
  });

  it('records both deadlines stated in one sentence and reports the clash', () => {
    const input = 'Delivery is due 10 May 2027 and also due 10 May 2028.';
    const timelines = analysis(input).requirements.filter(r => r.category === 'timeline');
    expect(timelines.length).toBe(2);
    expect(conflicts(input).some(c => c.type === 'timeline')).toBe(true);
  });

  it('reports a launch month stated two different ways', () => {
    const input = 'The launch is planned for January 2027. We also told the board it launches January 2028.';
    expect(conflicts(input).some(c => c.type === 'timeline')).toBe(true);
  });

  it('reports two different page-load ceilings', () => {
    const out = conflicts('Page load must be under 2 seconds. Page load must be under 6 seconds.');
    expect(out.length).toBeGreaterThan(0);
    expect(out[0].type).toBe('numeric');
  });

  it('reports two different catalogue capacities', () => {
    const input = 'The site must support 500 products. The catalogue will hold 2000 products.';
    expect(conflicts(input).some(c => c.type === 'numeric')).toBe(true);
  });

  it('reports a budget restated as a different amount', () => {
    const input = 'The budget is ₹20,000. The budget is ₹45,000.';
    const out = conflicts(input);
    expect(out).toHaveLength(1);
    expect(out[0].type).toBe('budget');
  });

  it('still accepts a ceiling beside a smaller planned figure', () => {
    // The compatibility rule from the previous round is preserved: a maximum and
    // a figure below it are one plan, not two contradictory numbers.
    for (const [a, b] of [
      ['The maximum budget is ₹45,000.', 'The budget is ₹20,000.'],
      ['The budget is between ₹20,000 and ₹45,000.', 'The budget is ₹45,000.'],
      ['We need at least ₹20,000.', 'The budget is ₹45,000.'],
    ]) {
      expect(conflicts(`${a} ${b}`), `${a} ${b}`).toHaveLength(0);
    }
  });

  it('does not turn a clarifying negation of the same figure into a conflict', () => {
    const input = 'The client charges ₹350 a month per user. Do not confuse that with the ₹25,000 website budget.';
    expect(conflicts(input)).toHaveLength(0);
  });

  it('applies an accepted removal to a uniquely matched requirement', () => {
    // Pre-fix: the duplicated bare "Search" made the removal ambiguous and it was
    // silently refused.
    const req = (id: string, text: string, category: Requirement['category'] = 'features'): Requirement =>
      ({ id, text, category, status: 'confirmed', explanation: '', optional: false, conditional: false, source: 'client' });
    const snapshot = (version: number, rawText: string, requirements: Requirement[]) => createSnapshot({
      projectId: 'p', version, rawText, sourceRef: 'm', requirements,
      analysis: { projectType: 'website', requirements, ambiguities: [], missing: [], questions: [], risks: [] } as unknown as Analysis,
      readinessScore: 60, brief: null, changeStatus: version === 1 ? 'initial' : 'revision',
    });
    const v1 = snapshot(1, 'Build the site. Search is required.', [req('a', 'Build the site.'), req('b', 'Search is required.')]);
    const v2 = snapshot(2, 'Build the site. Search is no longer needed.', [req('c', 'Build the site.')]);
    const comparison = compareSnapshots(v1, v2, { projectId: 'p', mode: 'follow-up' });
    const removal = comparison.changes.find(change => change.kind === 'removed')!;
    const applied = applyAcceptedChange(analysis('Build the site. Search is required.'), removal);
    expect(applied.applied).toBe(true);
    expect(applied.requirements.some(r => /Search/i.test(r.text))).toBe(false);
  });
});
