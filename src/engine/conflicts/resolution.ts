import type {
  Analysis, ConflictRecord, Readiness, Requirement, Responsibility,
} from '../../types';
import { calculateReadiness } from '../readiness';
import { normalizeRequirement, stableRequirementKey } from './normalize';

/* ═══════════ Conflict resolution → accepted state.
 *  Resolving a conflict used to stamp a status and a note on the record while
 *  the two contradictory requirements both stayed in the accepted analysis, so
 *  the brief still contained the rejected statement. This module makes the
 *  choice explicit: the statement that does not stand is removed from the
 *  accepted requirements (or responsibilities) and readiness is recomputed
 *  from whatever remains. Nothing is invented and nothing is re-worded. ═══════════ */

export type ConflictChoice = 'first' | 'second' | 'both';

/**
 * What actually happened to the accepted state. Only 'removed' and
 * 'kept-both' are automatic outcomes; 'ambiguous' and 'missing' mean the
 * reviewer has to finish the job by hand, so the caller must NOT mark the
 * conflict resolved.
 */
export type ConflictResolutionOutcome = 'removed' | 'kept-both' | 'ambiguous' | 'missing';

export interface ConflictResolutionResult {
  requirements: Requirement[];
  responsibilities: Responsibility[];
  readiness: Readiness;
  /** Requirement/responsibility ids dropped from the accepted state. */
  removed: string[];
  changed: boolean;
  outcome: ConflictResolutionOutcome;
  /** True when the engine refused to guess — the conflict stays open. */
  needsManualReview: boolean;
  summary: string;
}

const RESPONSIBILITY_PREFIX = 'responsibility:';

/**
 * Find the ONE accepted requirement a conflict side refers to.
 *
 * Order matters. The stored id is authoritative. If a re-analysis regenerated
 * ids, the exact text is next. The stable key is only a last resort, and only
 * when it is unambiguous — every budget requirement shares the key
 * `budget|budget|`, so matching on the key alone used to delete BOTH
 * contradictory budgets instead of the rejected one.
 */
type Target =
  | { status: 'found'; index: number; via: 'id' | 'text' | 'key' }
  | { status: 'ambiguous'; count: number }
  | { status: 'missing' };

function pickTarget(
  requirements: Requirement[],
  side: { requirementId: string; text: string },
): Target {
  const byId = requirements.findIndex((r) => r.id === side.requirementId);
  if (byId >= 0) return { status: 'found', index: byId, via: 'id' };

  const wanted = side.text.trim();
  const byText = requirements.findIndex((r) => r.text.trim() === wanted);
  if (byText >= 0) return { status: 'found', index: byText, via: 'text' };

  const key = stableRequirementKey({
    id: side.requirementId, text: side.text, category: 'features', status: 'confirmed',
    explanation: '', optional: false, conditional: false, source: 'client',
  });
  const byKey = requirements
    .map((r, index) => ({ r, index }))
    .filter(({ r }) => stableRequirementKey(r) === key);
  if (byKey.length === 1) return { status: 'found', index: byKey[0].index, via: 'key' };
  if (byKey.length > 1) return { status: 'ambiguous', count: byKey.length };
  return { status: 'missing' };
}

export function applyConflictResolution(
  analysis: Analysis,
  conflict: ConflictRecord,
  choice: ConflictChoice,
): ConflictResolutionResult {
  const requirements = (analysis.requirements ?? []).map((r) => ({ ...r }));
  const responsibilities = (analysis.responsibilities ?? []).map((r) => ({ ...r }));
  const readinessOf = () =>
    calculateReadiness(requirements, analysis.ambiguities ?? [], analysis.missing ?? []);

  if (choice === 'both') {
    return {
      requirements,
      responsibilities,
      readiness: readinessOf(),
      removed: [],
      changed: false,
      outcome: 'kept-both',
      needsManualReview: false,
      summary: 'Both statements kept — nothing was removed from the accepted state.',
    };
  }

  const losing = choice === 'first' ? conflict.second : conflict.first;
  const removed: string[] = [];
  let summary: string;
  let outcome: ConflictResolutionOutcome = 'removed';

  if (losing.requirementId.startsWith(RESPONSIBILITY_PREFIX)) {
    const id = losing.requirementId.slice(RESPONSIBILITY_PREFIX.length);
    const idx = responsibilities.findIndex((r) => r.id === id || r.task.trim() === losing.text.trim());
    if (idx >= 0) {
      removed.push(responsibilities[idx].id);
      responsibilities.splice(idx, 1);
      summary = `Removed the responsibility “${losing.text}” that the resolved conflict rejected.`;
    } else {
      summary = 'The rejected responsibility is no longer present — only the conflict record changed.';
      outcome = 'missing';
    }
  } else {
    const target = pickTarget(requirements, losing);
    if (target.status === 'found') {
      removed.push(requirements[target.index].id);
      requirements.splice(target.index, 1);
      summary = `Removed “${losing.text}” from the accepted requirements — the conflicting statement now stands on its own.`;
    } else if (target.status === 'ambiguous') {
      outcome = 'ambiguous';
      summary = `Not resolved: ${target.count} accepted requirements match the rejected statement. Remove the one that should go by hand — the conflict stays open so it is never resolved by guesswork.`;
    } else {
      outcome = 'missing';
      summary = 'Not resolved: the rejected statement is no longer in the accepted requirements. Review the conflict by hand before closing it.';
    }
  }

  return {
    requirements,
    responsibilities,
    readiness: readinessOf(),
    removed,
    changed: removed.length > 0,
    outcome: removed.length > 0 ? outcome : (outcome === 'removed' ? 'missing' : outcome),
    needsManualReview: outcome === 'ambiguous' || outcome === 'missing',
    summary,
  };
}

/** Convenience for tests/UI: the two statements of a conflict, in order. */
export function conflictSides(conflict: ConflictRecord): Array<{ index: 1 | 2; text: string }> {
  return [
    { index: 1, text: conflict.first.text },
    { index: 2, text: conflict.second.text },
  ];
}

/** Accept loose user input ("1", "second", "both") for the side choice. */
export function parseConflictChoice(input: string): ConflictChoice | null {
  const t = input.trim().toLowerCase();
  if (t === '1' || t === 'first' || t === 'a') return 'first';
  if (t === '2' || t === 'second' || t === 'b') return 'second';
  if (t === 'both' || t === 'keep both' || t === '0') return 'both';
  return null;
}

/** Stable identity of the requirement a conflict side points at (test helper). */
export function sideKey(side: { requirementId: string; text: string }): string {
  return `${side.requirementId}|${normalizeRequirement({
    id: side.requirementId, text: side.text, category: 'features', status: 'confirmed',
    explanation: '', optional: false, conditional: false, source: 'client',
  }).key}`;
}
