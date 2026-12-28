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
  removedRequirements: Requirement[];
  removedResponsibilities: Responsibility[];
  changed: boolean;
  outcome: ConflictResolutionOutcome;
  /** True when the engine refused to guess — the conflict stays open. */
  needsManualReview: boolean;
  summary: string;
}

export interface ConflictRestorationResult {
  requirements: Requirement[];
  responsibilities: Responsibility[];
  readiness: Readiness;
  changed: boolean;
  needsManualReview: boolean;
  summary: string;
}

export interface ReplayedConflictResolutions {
  analysis: Analysis;
  conflicts: ConflictRecord[];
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
    if (conflict.certainty === 'confirmed') {
      return {
        requirements,
        responsibilities,
        readiness: readinessOf(),
        removed: [],
        removedRequirements: [],
        removedResponsibilities: [],
        changed: false,
        outcome: 'ambiguous',
        needsManualReview: true,
        summary: 'Not resolved: both statements are confirmed contradictions. Choose which statement stands or clarify the scope before closing this conflict.',
      };
    }
    return {
      requirements,
      responsibilities,
      readiness: readinessOf(),
      removed: [],
      removedRequirements: [],
      removedResponsibilities: [],
      changed: false,
      outcome: 'kept-both',
      needsManualReview: false,
      summary: 'Both statements kept — nothing was removed from the accepted state.',
    };
  }

  const losing = choice === 'first' ? conflict.second : conflict.first;
  const removed: string[] = [];
  const removedRequirements: Requirement[] = [];
  const removedResponsibilities: Responsibility[] = [];
  let summary: string;
  let outcome: ConflictResolutionOutcome = 'removed';

  if (losing.requirementId.startsWith(RESPONSIBILITY_PREFIX)) {
    const id = losing.requirementId.slice(RESPONSIBILITY_PREFIX.length);
    const idx = responsibilities.findIndex((r) => r.id === id || r.task.trim() === losing.text.trim());
    if (idx >= 0) {
      removed.push(responsibilities[idx].id);
      removedResponsibilities.push(responsibilities.splice(idx, 1)[0]);
      summary = `Removed the responsibility “${losing.text}” that the resolved conflict rejected.`;
    } else if (conflict.resolution?.choice === choice && conflict.resolution.removedResponsibilities.length > 0) {
      summary = 'The rejected responsibility was already removed by this resolution; no additional change was needed.';
    } else {
      summary = 'The rejected responsibility is no longer present — only the conflict record changed.';
      outcome = 'missing';
    }
  } else {
    const target = pickTarget(requirements, losing);
    if (target.status === 'found') {
      removed.push(requirements[target.index].id);
      removedRequirements.push(requirements.splice(target.index, 1)[0]);
      summary = `Removed “${losing.text}” from the accepted requirements — the conflicting statement now stands on its own.`;
    } else if (conflict.resolution?.choice === choice && conflict.resolution.removedRequirements.length > 0) {
      summary = 'The rejected requirement was already removed by this resolution; no additional change was needed.';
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
    removedRequirements,
    removedResponsibilities,
    changed: removed.length > 0,
    outcome: removed.length > 0 ? outcome
      : conflict.resolution?.choice === choice && (conflict.resolution.removedRequirements.length > 0 || conflict.resolution.removedResponsibilities.length > 0)
        ? 'removed'
        : (outcome === 'removed' ? 'missing' : outcome),
    needsManualReview: (outcome === 'ambiguous' || outcome === 'missing')
      && !(conflict.resolution?.choice === choice
        && (conflict.resolution.removedRequirements.length > 0 || conflict.resolution.removedResponsibilities.length > 0)),
    summary,
  };
}

export function restoreConflictResolution(
  analysis: Analysis,
  conflict: ConflictRecord,
): ConflictRestorationResult {
  const requirements = (analysis.requirements ?? []).map((r) => ({ ...r }));
  const responsibilities = (analysis.responsibilities ?? []).map((r) => ({ ...r }));
  const resolution = conflict.resolution;
  if (!resolution) {
    return {
      requirements,
      responsibilities,
      readiness: calculateReadiness(requirements, analysis.ambiguities ?? [], analysis.missing ?? []),
      changed: false,
      needsManualReview: true,
      summary: 'Cannot reopen safely: this conflict has no saved resolution snapshot. Restore the rejected statement manually before resolving it again.',
    };
  }
  let changed = false;
  for (const saved of resolution.removedRequirements) {
    if (requirements.some((r) => r.id === saved.id || (r.category === saved.category && r.text.trim() === saved.text.trim()))) continue;
    requirements.push({ ...saved });
    changed = true;
  }
  for (const saved of resolution.removedResponsibilities) {
    if (responsibilities.some((r) => r.id === saved.id || (r.task.trim() === saved.task.trim() && r.owner === saved.owner))) continue;
    responsibilities.push({ ...saved });
    changed = true;
  }
  return {
    requirements,
    responsibilities,
    readiness: calculateReadiness(requirements, analysis.ambiguities ?? [], analysis.missing ?? []),
    changed,
    needsManualReview: false,
    summary: changed
      ? 'Restored the rejected statement(s) from the saved resolution snapshot; the conflict is open for a new decision.'
      : 'The rejected statement(s) are already present; reopening is safe and made no duplicate changes.',
  };
}

/** Reapply saved decisions to a fresh analysis before it becomes accepted state. */
export function replayConflictResolutions(
  analysis: Analysis,
  conflicts: ConflictRecord[],
): ReplayedConflictResolutions {
  let current = analysis;
  const reopen = (conflict: ConflictRecord, note: string): ConflictRecord => ({
    ...conflict,
    status: 'open',
    note,
    history: [...conflict.history.slice(-99), { at: new Date().toISOString(), status: 'open', note }],
  });
  const updated = conflicts.map((conflict) => {
    if (conflict.status !== 'resolved') return conflict;
    if (!conflict.resolution) {
      return reopen(conflict, 'Reanalysis found a resolved conflict without a saved resolution snapshot. It was reopened rather than silently accepting an unverified state.');
    }
    if (conflict.resolution.choice === 'both' && conflict.certainty === 'confirmed') {
      return reopen(conflict, 'Both sides of a confirmed contradiction cannot be accepted together. Choose one statement or clarify the conflict.');
    }
    const result = applyConflictResolution(current, conflict, conflict.resolution.choice);
    if (result.needsManualReview) {
      return reopen(conflict, result.summary);
    }
    if (result.changed) {
      current = {
        ...current,
        requirements: result.requirements,
        responsibilities: result.responsibilities,
        readiness: result.readiness,
      };
    }
    const losingSide = conflict.resolution.choice === 'first' ? conflict.second : conflict.first;
    const removedRequirements = result.removedRequirements.length
      ? result.removedRequirements
      : conflict.resolution.removedRequirements.map((saved) =>
          saved.text.trim() === losingSide.text.trim() && losingSide.evidence
            ? { ...saved, evidence: losingSide.evidence }
            : saved);
    return {
      ...conflict,
      resolution: {
        ...conflict.resolution,
        removedRequirements,
        removedResponsibilities: result.removedResponsibilities.length
          ? result.removedResponsibilities
          : conflict.resolution.removedResponsibilities,
      },
    };
  });
  return { analysis: current, conflicts: updated };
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
