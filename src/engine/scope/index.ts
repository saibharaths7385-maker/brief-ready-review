import type {
  Analysis, Brief, Project, Requirement, RequirementSnapshot,
  ScopeChange, ScopeComparison, SnapshotChangeStatus,
} from '../../types';
import { isEvidenceValid } from '../evidence';
import {
  contentHash, normalizeRequirement, parseDates, parseNumbers, tokenOverlap,
} from '../conflicts';

/* ═══════════ Scope Change Tracker.
 *  Snapshots are immutable records of accepted states; comparisons use a
 *  stable normalized requirement identity (never regenerated random ids). ═══════════ */

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.keys(value as object)) {
      deepFreeze((value as Record<string, unknown>)[key]);
    }
  }
  return value;
}

export interface SnapshotInput {
  projectId: string;
  version: number;
  rawText: string;
  sourceRef: string;
  requirements: Requirement[];
  analysis: Analysis;
  readinessScore: number;
  brief?: Brief | null;
  parentSnapshotId?: string;
  changeStatus: SnapshotChangeStatus;
  label?: string;
  notes?: string;
  createdAt?: string;
}

export function createSnapshot(input: SnapshotInput): RequirementSnapshot {
  const id = `snap-${contentHash(`${input.projectId}|${input.version}|${input.rawText}`)}`;
  const snapshot: RequirementSnapshot = {
    id,
    createdAt: input.createdAt ?? new Date().toISOString(),
    ...input,
  };
  return deepFreeze(snapshot);
}

export function isSnapshotFrozen(snapshot: RequirementSnapshot): boolean {
  return Object.isFrozen(snapshot)
    && Object.isFrozen(snapshot.requirements)
    && Object.isFrozen(snapshot.analysis);
}

/* ─────────── comparison ─────────── */

const REMOVAL_VERB_RE = /\b(?:removes?|removing|removed|drops?|dropping|dropped|deletes?|deleting|deleted|excludes?|excluding|excluded|no longer|without)\b/iu;

function mentionsRemoval(rawText: string, tokens: string[]): boolean {
  if (!REMOVAL_VERB_RE.test(rawText)) return false;
  const distinctive = tokens.filter((t) => t.length >= 4);
  for (const token of distinctive) {
    const verbThenToken = new RegExp(
      String.raw`\b(?:removes?|removing|drops?|deletes?|excludes?|no longer)\b[^.!?]{0,70}\b${token}\b`, 'iu',
    );
    const tokenThenVerb = new RegExp(
      String.raw`\b${token}\b[^.!?]{0,40}\b(?:removed?|dropped?|deleted?|excluded?|no longer)\b`, 'iu',
    );
    if (verbThenToken.test(rawText) || tokenThenVerb.test(rawText)) return true;
  }
  return false;
}

function formatAmount(n: { kind: string; value: number; unit: string; currency?: string }): string {
  const symbol = n.currency === 'INR' ? '₹' : n.currency === 'USD' ? '$' : n.currency === 'EUR' ? '€' : '';
  const formatted = n.value.toLocaleString('en-US');
  const prefix = n.kind === 'max' ? 'up to ' : n.kind === 'min' ? 'at least ' : '';
  if (symbol) return `${prefix}${symbol}${formatted}`;
  return `${prefix}${n.value} ${n.unit}`;
}

/** The qualifiers that make a requirement optional / conditional / deferred.
 *  Accepts a normalized requirement too (it carries the original object). */
function dispositionOf(input: Requirement | { requirement: Requirement }): Partial<NonNullable<ScopeChange['after']>> {
  const req = 'requirement' in input ? input.requirement : input;
  return {
    ...(req.optional ? { optional: true } : {}),
    ...(req.conditional ? { conditional: true } : {}),
    ...(req.condition ? { condition: req.condition } : {}),
    ...(req.conditionKind ? { conditionKind: req.conditionKind } : {}),
    ...(req.deferred ? { deferred: true } : {}),
    ...(req.proposed ? { proposed: true } : {}),
    ...(req.recurring ? { recurring: req.recurring } : {}),
    ...(req.milestone ? { milestone: true } : {}),
    ...(req.excluded ? { excluded: true } : {}),
    ...(req.interpretedAmount ? { interpretedAmount: req.interpretedAmount } : {}),
  };
}

function evidenceFor(text: string, rawText: string | undefined) {
  if (!rawText) return undefined;
  const norm = normalizeRequirement({
    id: 'tmp', text, category: 'features', status: 'confirmed',
    explanation: '', optional: false, conditional: false, source: 'client',
  } as Requirement);
  const ev = norm.evidence;
  return ev && isEvidenceValid(rawText, ev) ? ev : undefined;
}

/* The id includes the two quoted texts: two *different* rewrites of the same
 * stable key inside one comparison must never share an id (review state would
 * leak from one change to the other). */
function changeId(
  kind: string, key: string, fromVersion: number, toVersion: number, detail = '',
): string {
  return `chg-${contentHash(`${kind}|${key}|${fromVersion}|${toVersion}|${detail}`)}`;
}

const IMPACTS: Record<string, ScopeChange['impact']> = {
  added: {
    scope: 'New item in scope — confirm it is covered by the current estimate.',
    schedule: 'No delivery date is changed automatically; confirm whether this item shifts milestones.',
    cost: 'No cost figure is stated for this item; confirm the commercial impact before committing.',
  },
  removed: {
    scope: 'Item no longer in scope — confirm nothing already accepted depends on it.',
    schedule: 'Confirm whether the freed capacity changes the delivery plan.',
    cost: 'No cost figure is stated; confirm whether the estimate changes.',
  },
  modified: {
    scope: 'The stated content of this item changed — confirm the new wording is the accepted requirement.',
    schedule: 'No direct schedule change is stated for this modification.',
    cost: 'No direct cost change is stated for this modification.',
  },
  unchanged: {
    scope: 'No change detected between the two versions.',
    schedule: 'Not affected by this comparison.',
    cost: 'Not affected by this comparison.',
  },
  'needs-review': {
    scope: 'Automatic matching was ambiguous — review this item manually.',
    schedule: 'Not classified automatically.',
    cost: 'Not classified automatically.',
  },
};

function numericChangeExplanation(before: string, after: string): string | undefined {
  const b = parseNumbers(before)[0];
  const a = parseNumbers(after)[0];
  if (!b || !a || b.unit !== a.unit) return undefined;
  /* A bare number with no unit ("15" → "2") is part of a date or an ordinal,
     not a stated value — the date explanation handles those. */
  if (b.unit === 'count' && !b.currency) return undefined;
  if (b.value === a.value && b.kind === a.kind) return undefined;
  const label = b.unit === 'INR' || b.unit === 'USD' || b.unit === 'EUR'
    ? 'Budget'
    : b.unit === 'pages' ? 'Page count' : b.unit === 'weeks' || b.unit === 'days' || b.unit === 'months'
      ? 'Stated timing' : 'Stated value';
  return `${label} changed from ${formatAmount(b)} to ${formatAmount(a)}.`;
}

/**
 * Explain a date change by quoting the two dates the client actually wrote.
 *
 * The parser (shared with the conflict engine) understands day-first
 * (“15 January 2026”), month-first (“January 15, 2026”), ISO and slashed
 * dates in English, Hindi and Kannada, and it never lets the year digits of
 * one date leak into the day of another. Both quotes are raw slices of the
 * requirement text, so the explanation can only repeat what was written.
 */
function timelineExplanation(before: string, after: string): string | undefined {
  const b = parseDates(before);
  const a = parseDates(after);
  if (!b.length || !a.length) return undefined;
  const sameDate = (x: (typeof b)[number], y: (typeof a)[number]): boolean => {
    if (x.iso && y.iso) return x.iso === y.iso;
    if (x.month !== y.month || x.day !== y.day) return false;
    return (x.year ?? 0) === (y.year ?? 0) || x.year === undefined || y.year === undefined;
  };
  for (const x of b) {
    for (const y of a) {
      if (!sameDate(x, y)) return `Stated date changed from ${x.raw} to ${y.raw}.`;
    }
  }
  return undefined;
}

export interface CompareOptions {
  projectId: string;
  mode: 'follow-up' | 'full-revision';
  createdAt?: string;
}

export function compareSnapshots(
  from: RequirementSnapshot,
  to: RequirementSnapshot,
  options: CompareOptions,
): ScopeComparison {
  const { projectId, mode } = options;
  const fromNorms = from.requirements.map((r) => normalizeRequirement(r));
  const toNorms = to.requirements.map((r) => normalizeRequirement(r));

  const indexBy = (norms: ReturnType<typeof normalizeRequirement>[]) => {
    const map = new Map<string, ReturnType<typeof normalizeRequirement>[]>();
    for (const n of norms) {
      const list = map.get(n.key) ?? [];
      list.push(n);
      map.set(n.key, list);
    }
    return map;
  };
  /**
   * A fixed entity (budget / deadline / page-count / technology) can legitimately
   * be stated twice in one request — "The budget is ₹20,000 and the budget should
   * be ₹45,000" — because both statements must be preserved for the conflict
   * centre. For version comparison those two statements are one subject, so they
   * are merged into a single unit. Without this, every duplicate pair became
   * `needs-review`, and a real change (₹20,000 → ₹45,000) could not be applied.
   */
  const mergeFixedGroups = (map: Map<string, ReturnType<typeof normalizeRequirement>[]>) => {
    for (const [key, list] of map) {
      if (list.length < 2) continue;
      if (!(key.startsWith('budget|') || key.startsWith('timeline|') || key.startsWith('pages|'))) continue;
      const texts: string[] = [];
      for (const item of list) {
        if (!texts.includes(item.text.trim())) texts.push(item.text.trim());
      }
      map.set(key, [{ ...list[0], text: texts.join(' / ') }]);
    }
  };
  const fromIndex = indexBy(fromNorms);
  const toIndex = indexBy(toNorms);
  mergeFixedGroups(fromIndex);
  mergeFixedGroups(toIndex);
  const keys = Array.from(new Set([...fromIndex.keys(), ...toIndex.keys()])).sort();

  const changes: ScopeChange[] = [];
  /** New-version keys already explained as a modification of an old item. */
  const pairedTo = new Set<string>();

  for (const key of keys) {
    const fromList = fromIndex.get(key) ?? [];
    const toList = toIndex.get(key) ?? [];

    // Ambiguous identity (duplicate normalized keys) → needs-review.
    if (fromList.length > 1 || toList.length > 1) {
      changes.push({
        id: changeId('needs-review', key, from.version, to.version),
        kind: 'needs-review',
        stableKey: key,
        category: (fromList[0] ?? toList[0]).category,
        before: fromList[0] ? { text: fromList[0].text } : undefined,
        after: toList[0] ? { text: toList[0].text } : undefined,
        explanation: 'Two requirements normalize to the same key, so automatic matching is ambiguous.',
        impact: IMPACTS['needs-review'],
        review: 'proposed',
      });
      continue;
    }

    const a = fromList[0];
    const b = toList[0];

    if (a && b) {
      // Same normalized identity but the polarity flipped: the item was
      // explicitly excluded (or re-included) rather than reworded.
      if (a.polarity !== b.polarity) {
        const toNegative = b.polarity === 'negative';
        changes.push({
          id: changeId(toNegative ? 'removed' : 'added', key, from.version, to.version, `${a.text}\u0000${b.text}`),
          kind: toNegative ? 'removed' : 'added',
          stableKey: key,
          category: a.category,
          before: { text: a.text, evidence: evidenceFor(a.text, from.rawText) },
          after: { text: b.text, evidence: evidenceFor(b.text, to.rawText), ...dispositionOf(b) },
          explanation: toNegative
            ? `“${a.text}” is excluded in version ${to.version}: “${b.text}”.`
            : `“${b.text}” replaces an earlier exclusion in version ${to.version}.`,
          impact: toNegative ? IMPACTS.removed : IMPACTS.added,
          review: 'proposed',
        });
        continue;
      }
      if (a.text.trim() === b.text.trim()) {
        changes.push({
          id: changeId('unchanged', key, from.version, to.version, `${a.text}\u0000${b.text}`),
          kind: 'unchanged',
          stableKey: key,
          category: a.category,
          before: { text: a.text, evidence: evidenceFor(a.text, from.rawText) },
          after: { text: b.text, evidence: evidenceFor(b.text, to.rawText), ...dispositionOf(b) },
          explanation: `“${a.text}” is present in both versions without changes.`,
          impact: IMPACTS.unchanged,
          review: 'proposed',
        });
      } else {
        const numeric = numericChangeExplanation(a.text, b.text)
          ?? timelineExplanation(a.text, b.text);
        changes.push({
          id: changeId('modified', key, from.version, to.version, `${a.text}\u0000${b.text}`),
          kind: 'modified',
          stableKey: key,
          category: a.category,
          before: { text: a.text, evidence: evidenceFor(a.text, from.rawText) },
          after: { text: b.text, evidence: evidenceFor(b.text, to.rawText), ...dispositionOf(b) },
          explanation: numeric ?? `Wording changed: “${a.text}” → “${b.text}”.`,
          impact: numeric && (a.category === 'budget' || key.startsWith('budget'))
            ? { ...IMPACTS.modified, cost: 'Cost planning follows the new stated figure — confirm approval.' }
            : numeric && a.category === 'timeline'
              ? { ...IMPACTS.modified, schedule: 'Scheduling follows the new stated date — confirm feasibility.' }
              : IMPACTS.modified,
          review: 'proposed',
        });
      }
      continue;
    }

    if (a && !b) {
      // Only in the earlier version: explicit removal in the new message,
      // or omitted under full-revision mode; otherwise carried over.
      const explicitRemoval = mentionsRemoval(to.rawText, a.tokens);
      const omitCounts = mode === 'full-revision';
      if (explicitRemoval || omitCounts) {
        changes.push({
          id: changeId('removed', key, from.version, to.version),
          kind: 'removed',
          stableKey: key,
          category: a.category,
          before: { text: a.text, evidence: evidenceFor(a.text, from.rawText) },
          explanation: explicitRemoval
            ? `“${a.text}” is explicitly removed in version ${to.version}.`
            : `“${a.text}” is absent from version ${to.version} and full-revision mode treats omissions as removals.`,
          impact: IMPACTS.removed,
          review: 'proposed',
        });
      } else {
        /* The sentence is gone, but a very similar NEW one appeared (same
           words, different figure or date): that is a modification, not
           “carried over unchanged plus a new item”. Without this pairing the
           accepted state kept “load within 2 seconds” AND gained “load within
           1 second” — two contradictory requirements from one rewrite. */
        const twin = toNorms.find((candidate) => candidate.category === a.category
          && !pairedTo.has(candidate.key)
          && tokenOverlap(a.tokens, candidate.tokens) >= 0.8
          && (candidate.text.trim() !== a.text.trim()));
        if (twin) {
          pairedTo.add(twin.key);
          changes.push({
            id: changeId('modified', key, from.version, to.version, `${a.text}\u0000${twin.text}`),
            kind: 'modified',
            stableKey: key,
            category: a.category,
            before: { text: a.text, evidence: evidenceFor(a.text, from.rawText) },
            after: { text: twin.text, evidence: evidenceFor(twin.text, to.rawText), ...dispositionOf(twin) },
            explanation: numericChangeExplanation(a.text, twin.text)
              ?? timelineExplanation(a.text, twin.text)
              ?? `Wording changed: “${a.text}” → “${twin.text}”.`,
            impact: IMPACTS.modified,
            review: 'proposed',
          });
          continue;
        }
        changes.push({
          id: changeId('unchanged', key, from.version, to.version, a.text),
          kind: 'unchanged',
          stableKey: key,
          category: a.category,
          before: { text: a.text, evidence: evidenceFor(a.text, from.rawText) },
          after: { text: a.text, evidence: evidenceFor(a.text, from.rawText) },
          explanation: `“${a.text}” is not mentioned in version ${to.version}; follow-up mode carries it over unchanged.`,
          impact: IMPACTS.unchanged,
          review: 'proposed',
        });
      }
      continue;
    }

    if (!a && b) {
      if (pairedTo.has(key)) continue;
      // New in the later version. A negative restatement of something that
      // existed before is a removal — detect it against the earlier texts.
      const removalOfEarlier = b.polarity === 'negative'
        && fromNorms.some((f) => tokenOverlap(f.tokens, b.tokens) >= 0.5 && f.polarity === 'positive');
      if (removalOfEarlier) {
        const earlier = fromNorms.find((f) => tokenOverlap(f.tokens, b.tokens) >= 0.5 && f.polarity === 'positive')!;
        changes.push({
          id: changeId('removed', earlier.key, from.version, to.version),
          kind: 'removed',
          stableKey: earlier.key,
          category: earlier.category,
          before: { text: earlier.text, evidence: evidenceFor(earlier.text, from.rawText) },
          after: { text: b.text, evidence: evidenceFor(b.text, to.rawText), ...dispositionOf(b) },
          explanation: `“${earlier.text}” is excluded in version ${to.version}: “${b.text}”.`,
          impact: IMPACTS.removed,
          review: 'proposed',
        });
      } else {
        changes.push({
          id: changeId('added', key, from.version, to.version),
          kind: 'added',
          stableKey: key,
          category: b.category,
          after: { text: b.text, evidence: evidenceFor(b.text, to.rawText), ...dispositionOf(b) },
          explanation: `New in version ${to.version}: “${b.text}”.`,
          impact: IMPACTS.added,
          review: 'proposed',
        });
      }
    }
  }

  const counts = {
    added: changes.filter((c) => c.kind === 'added').length,
    removed: changes.filter((c) => c.kind === 'removed').length,
    modified: changes.filter((c) => c.kind === 'modified').length,
    unchanged: changes.filter((c) => c.kind === 'unchanged').length,
    needsReview: changes.filter((c) => c.kind === 'needs-review').length,
  };

  const kindRank: Record<string, number> = {
    removed: 0, added: 1, modified: 2, 'needs-review': 3, unchanged: 4,
  };
  changes.sort((x, y) => {
    if (kindRank[x.kind] !== kindRank[y.kind]) return kindRank[x.kind] - kindRank[y.kind];
    return x.stableKey.localeCompare(y.stableKey);
  });

  return deepFreeze({
    id: `cmp-${contentHash(`${projectId}|${from.version}|${to.version}|${mode}`)}`,
    projectId,
    fromSnapshotId: from.id,
    toSnapshotId: to.id,
    fromVersion: from.version,
    toVersion: to.version,
    mode,
    createdAt: options.createdAt ?? new Date().toISOString(),
    changes,
    counts,
  });
}

/* ─────────── project-level helpers ─────────── */

export function latestSnapshot(project: Project): RequirementSnapshot | undefined {
  const list = project.snapshots ?? [];
  return list[list.length - 1];
}

/** The last snapshot that is part of the accepted history (drafts excluded). */
export function latestAcceptedSnapshot(project: Project): RequirementSnapshot | undefined {
  const list = (project.snapshots ?? []).filter((s) => s.changeStatus !== 'draft');
  return list[list.length - 1];
}

export function nextSnapshotVersion(project: Project): number {
  return (project.snapshots ?? []).reduce((max, s) => Math.max(max, s.version), 0) + 1;
}

/** True when `text` would not change the accepted state (identical re-analysis). */
export function snapshotMatchesCurrent(
  snapshot: RequirementSnapshot | undefined,
  text: string,
  requirements: Requirement[],
): boolean {
  if (!snapshot) return false;
  if (snapshot.rawText.trim() !== text.trim()) return false;
  const a = snapshot.requirements.map((r) => r.text.trim()).sort();
  const b = requirements.map((r) => r.text.trim()).sort();
  return a.length === b.length && a.every((t, i) => t === b[i]);
}

export { applyAcceptedChange } from './apply';
export type { ApplyScopeChangeResult } from './apply';
