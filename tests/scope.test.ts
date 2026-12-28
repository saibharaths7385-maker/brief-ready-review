import { describe, expect, it } from 'vitest';
import {
  compareSnapshots, createSnapshot, isSnapshotFrozen, latestSnapshot,
  nextSnapshotVersion, snapshotMatchesCurrent,
} from '../src/engine/scope';
import type {
  Analysis, Project, Requirement, RequirementSnapshot, ProjectType,
} from '../src/types';

/* ─────────── helpers ─────────── */

function req(id: string, text: string, extra: Partial<Requirement> = {}): Requirement {
  return {
    id,
    text,
    category: 'features',
    status: 'confirmed',
    explanation: 'Stated in the request.',
    optional: false,
    conditional: false,
    source: 'client',
    ...extra,
  };
}

function analysisOf(requirements: Requirement[], sourceText: string): Analysis {
  return {
    projectType: 'website' as ProjectType,
    confidence: 0.8,
    requirements,
    ambiguities: [],
    missing: [],
    questions: [],
    risks: [],
    readiness: { score: 60, level: 'partial', summary: 'test' } as Analysis['readiness'],
    suggestions: [],
    sourceText,
  } as Analysis;
}

function snap(
  version: number,
  rawText: string,
  requirements: Requirement[],
  projectId = 'proj-1',
): RequirementSnapshot {
  return createSnapshot({
    projectId,
    version,
    rawText,
    sourceRef: 'message:1',
    requirements,
    analysis: analysisOf(requirements, rawText),
    readinessScore: 60,
    brief: null,
    changeStatus: version === 1 ? 'initial' : 'revision',
  });
}

describe('Scope Change Tracker — snapshots', () => {
  it('creates immutable snapshots (deep-frozen)', () => {
    const s = snap(1, 'Build a shop.', [req('r1', 'Product search.')]);
    expect(isSnapshotFrozen(s)).toBe(true);
    expect(() => {
      (s.requirements as Requirement[]).push(req('rX', 'hack'));
    }).toThrow();
    expect(() => {
      (s.analysis as Analysis).confidence = 1;
    }).toThrow();
  });

  it('snapshot ids are deterministic for the same project, version and text', () => {
    const a = snap(2, 'Second message.', [req('x', 'A.')]);
    const b = snap(2, 'Second message.', [req('y', 'A.')]);
    expect(a.id).toBe(b.id);
    expect(a.id).toMatch(/^snap-/);
  });

  it('nextSnapshotVersion counts existing history and latestSnapshot returns the last', () => {
    const one = snap(1, 'a', [req('r', 'A')]);
    const two = snap(2, 'b', [req('r', 'B')]);
    const project = { snapshots: [one, two] } as Project;
    expect(nextSnapshotVersion(project)).toBe(3);
    expect(latestSnapshot(project)?.version).toBe(2);
    expect(nextSnapshotVersion({} as Project)).toBe(1);
  });

  it('snapshotMatchesCurrent detects identical re-analysis and rejects changed text', () => {
    const s = snap(1, 'Build a shop with search.', [req('r1', 'Product search.')]);
    expect(snapshotMatchesCurrent(s, 'Build a shop with search.', [req('other', 'Product search.')])).toBe(true);
    expect(snapshotMatchesCurrent(s, 'Different message.', [req('r1', 'Product search.')])).toBe(false);
    expect(snapshotMatchesCurrent(undefined, 'x', [])).toBe(false);
  });
});

describe('Scope Change Tracker — comparison', () => {
  const raw1 = 'Build an online shop. Allow product search. The budget is ₹20,000. Allow login.';
  const raw2 = 'Build an online shop. Add online payments. Remove the login feature. The budget is ₹45,000.';
  const v1Reqs = [
    req('r1', 'Build an online shop.'),
    req('r2', 'Allow product search.'),
    req('r3', 'The budget is ₹20,000.', { category: 'budget' }),
    req('r4', 'Allow login.'),
  ];
  const v2Reqs = [
    req('q1', 'Build an online shop.'),
    req('q2', 'Add online payments.'),
    req('q3', 'The budget is ₹45,000.', { category: 'budget' }),
    req('q4', 'Remove the login feature.', { excluded: true }),
  ];

  it('follow-up mode reports added, removed, modified and unchanged with correct counts', () => {
    const from = snap(1, raw1, v1Reqs);
    const to = snap(2, raw2, v2Reqs);
    const cmp = compareSnapshots(from, to, { projectId: 'proj-1', mode: 'follow-up' });
    expect(cmp.mode).toBe('follow-up');
    const byKind = (k: string) => cmp.changes.filter((c) => c.kind === k);
    expect(byKind('added').some((c) => /online payments/i.test(c.after?.text ?? ''))).toBe(true);
    expect(byKind('removed').some((c) => /login/i.test(c.before?.text ?? ''))).toBe(true);
    expect(byKind('modified').some((c) => /₹20,000/.test(c.before?.text ?? '') && /₹45,000/.test(c.after?.text ?? ''))).toBe(true);
    expect(byKind('unchanged').some((c) => /product search/i.test(c.before?.text ?? ''))).toBe(true);
    expect(byKind('unchanged').some((c) => /online shop/i.test(c.before?.text ?? ''))).toBe(true);
    expect(cmp.counts.added).toBe(byKind('added').length);
    expect(cmp.counts.removed).toBe(byKind('removed').length);
    expect(cmp.counts.modified).toBe(1);
    expect(cmp.counts.unchanged).toBeGreaterThanOrEqual(2);
  });

  it('stable matching works even when requirement ids are regenerated', () => {
    const from = snap(1, raw1, v1Reqs);
    const to = snap(2, raw2, v2Reqs.map((r) => req(`regen-${r.id}`, r.text, r)));
    const cmp = compareSnapshots(from, to, { projectId: 'proj-1', mode: 'follow-up' });
    // The unchanged online-shop requirement must not appear as added+removed.
    const shopEntries = cmp.changes.filter((c) => /online shop/i.test(c.before?.text ?? c.after?.text ?? ''));
    expect(shopEntries).toHaveLength(1);
    expect(shopEntries[0].kind).toBe('unchanged');
    // Budget still detected as modified (same stable key, different value).
    expect(cmp.changes.some((c) => c.kind === 'modified' && c.category === 'budget')).toBe(true);
  });

  it('follow-up mode carries unmentioned requirements instead of removing them', () => {
    const from = snap(1, raw1, v1Reqs);
    const to = snap(2, 'Add online payments.', [req('q2', 'Add online payments.')]);
    const cmp = compareSnapshots(from, to, { projectId: 'proj-1', mode: 'follow-up' });
    expect(cmp.changes.filter((c) => c.kind === 'removed')).toHaveLength(0);
    const carried = cmp.changes.filter((c) => c.kind === 'unchanged');
    expect(carried.length).toBeGreaterThanOrEqual(3);
    expect(carried.every((c) => c.explanation.includes('follow-up'))).toBe(true);
  });

  it('full-revision mode treats omissions as removals', () => {
    const from = snap(1, raw1, v1Reqs);
    const to = snap(2, 'Add online payments.', [req('q2', 'Add online payments.')]);
    const cmp = compareSnapshots(from, to, { projectId: 'proj-1', mode: 'full-revision' });
    expect(cmp.mode).toBe('full-revision');
    expect(cmp.counts.removed).toBeGreaterThanOrEqual(3);
    expect(cmp.changes.some((c) => c.kind === 'removed' && /product search/i.test(c.before?.text ?? ''))).toBe(true);
    expect(cmp.changes.some((c) => c.kind === 'added')).toBe(true);
  });

  it('modified budget carries a factual explanation without invented totals', () => {
    const from = snap(1, raw1, v1Reqs);
    const to = snap(2, raw2, v2Reqs);
    const cmp = compareSnapshots(from, to, { projectId: 'proj-1', mode: 'follow-up' });
    const budget = cmp.changes.find((c) => c.kind === 'modified' && c.category === 'budget')!;
    expect(budget.explanation).toBe('Budget changed from ₹20,000 to ₹45,000.');
    expect(budget.impact.cost).toMatch(/confirm approval/i);
    // Qualitative impacts only — no invented totals or estimates.
    for (const c of cmp.changes) {
      expect(c.impact.scope).not.toMatch(/will cost/i);
      expect(c.impact.schedule).not.toMatch(/will take \d/i);
    }
  });

  it('evidence quotes are verbatim slices of each snapshot raw text', () => {
    const from = snap(1, raw1, v1Reqs.map((r) => ({
      ...r,
      evidence: {
        quote: r.text, start: raw1.indexOf(r.text), end: raw1.indexOf(r.text) + r.text.length, sourceRef: 'message:1',
      },
    })));
    const to = snap(2, raw2, v2Reqs.map((r) => ({
      ...r,
      evidence: {
        quote: r.text, start: raw2.indexOf(r.text), end: raw2.indexOf(r.text) + r.text.length, sourceRef: 'message:1',
      },
    })));
    const cmp = compareSnapshots(from, to, { projectId: 'proj-1', mode: 'follow-up' });
    for (const c of cmp.changes) {
      if (c.before?.evidence) {
        expect(from.rawText.slice(c.before.evidence.start, c.before.evidence.end)).toBe(c.before.evidence.quote);
      }
      if (c.after?.evidence) {
        expect(to.rawText.slice(c.after.evidence.start, c.after.evidence.end)).toBe(c.after.evidence.quote);
      }
    }
  });

  it('comparison and change ids are deterministic for the same inputs', () => {
    const build = () => compareSnapshots(snap(1, raw1, v1Reqs), snap(2, raw2, v2Reqs),
      { projectId: 'proj-1', mode: 'follow-up', createdAt: '2026-12-22T00:00:00.000Z' });
    const a = build();
    const b = build();
    expect(a.id).toBe(b.id);
    expect(a.changes.map((c) => c.id)).toEqual(b.changes.map((c) => c.id));
    expect(a.changes.every((c) => c.id.startsWith('chg-'))).toBe(true);
  });

  it('flags ambiguous duplicate keys as needs-review', () => {
    const from = snap(1, 'Two search items.', [
      req('r1', 'Allow product search.'),
      req('r2', 'Allow product search.'),
    ]);
    const to = snap(2, 'Two search items.', [req('q1', 'Allow product search.')]);
    const cmp = compareSnapshots(from, to, { projectId: 'proj-1', mode: 'follow-up' });
    expect(cmp.counts.needsReview).toBeGreaterThanOrEqual(1);
    expect(cmp.changes.some((c) => c.kind === 'needs-review')).toBe(true);
  });

  it('starts every change as proposed so review state is explicit', () => {
    const cmp = compareSnapshots(snap(1, raw1, v1Reqs), snap(2, raw2, v2Reqs),
      { projectId: 'proj-1', mode: 'follow-up' });
    expect(cmp.changes.length).toBeGreaterThan(0);
    expect(cmp.changes.every((c) => c.review === 'proposed')).toBe(true);
  });

  it('detects removal when the later version restates the item negatively', () => {
    const from = snap(1, 'Allow login. Product search.', [
      req('r1', 'Allow login.'),
      req('r2', 'Product search.'),
    ]);
    const to = snap(2, 'Login must not be included. Product search.', [
      req('q1', 'Login must not be included.', { excluded: true }),
      req('q2', 'Product search.'),
    ]);
    const cmp = compareSnapshots(from, to, { projectId: 'proj-1', mode: 'follow-up' });
    const removed = cmp.changes.filter((c) => c.kind === 'removed');
    expect(removed).toHaveLength(1);
    expect(removed[0].before?.text).toBe('Allow login.');
    expect(removed[0].after?.text).toBe('Login must not be included.');
  });

  it('produces a frozen comparison result', () => {
    const cmp = compareSnapshots(snap(1, raw1, v1Reqs), snap(2, raw2, v2Reqs),
      { projectId: 'proj-1', mode: 'follow-up' });
    expect(Object.isFrozen(cmp)).toBe(true);
    expect(Object.isFrozen(cmp.changes)).toBe(true);
  });
});
