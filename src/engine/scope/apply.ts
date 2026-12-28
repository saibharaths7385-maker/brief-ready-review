import type { Analysis, Readiness, Requirement, ScopeChange } from '../../types';
import { calculateReadiness } from '../readiness';
import { contentHash, contentTokens, stableRequirementKey, tokenOverlap } from '../conflicts';

/* ═══════════ Scope review → accepted state.
 *  Accepting a scope change used to update the review badge only, so the
 *  accepted analysis (and therefore the brief, the checklist and the readiness
 *  score) still described the previous version. This module applies the
 *  reviewed change to the accepted requirements:
 *    added    → the new requirement enters the accepted state;
 *    modified → the matched requirement keeps its id and takes the new text;
 *    removed  → the matched requirement leaves the accepted state;
 *    needs-review / unchanged → never applied automatically.
 *  Rejecting a change changes nothing but the review state. ═══════════ */

export interface ApplyScopeChangeResult {
  requirements: Requirement[];
  readiness: Readiness;
  applied: boolean;
  /** Why nothing was applied (empty when applied). */
  reason?: string;
  summary: string;
}

function readinessFor(analysis: Analysis, requirements: Requirement[]): Readiness {
  return calculateReadiness(requirements, analysis.ambiguities ?? [], analysis.missing ?? []);
}

/**
 * Which accepted requirement does this change refer to?
 *
 * The stable key is authoritative, but the re-analysis that produced the
 * snapshot can file the same sentence under a nearby category (a “Search is
 * required” line can land in `functional` in one run and `features` in the
 * next). Falling back to the quoted text keeps the review binding to the
 * requirement the reviewer is looking at, and the caller still refuses when
 * the match is not unique.
 */
function matchesChange(r: Requirement, change: ScopeChange): boolean {
  if (stableRequirementKey(r) === change.stableKey) return true;
  const before = change.before?.text?.trim();
  if (!before) return false;
  if (r.text.trim() === before) return true;
  const a = contentTokens(r.text);
  const b = contentTokens(before);
  return a.length > 0 && b.length > 0 && tokenOverlap(a, b) >= 0.8;
}

function matchingRequirements(requirements: Requirement[], change: ScopeChange): Requirement[] {
  const byStableKey = requirements.filter((r) => stableRequirementKey(r) === change.stableKey);
  if (byStableKey.length) return byStableKey;

  const before = change.before?.text?.trim();
  const byCategoryAndText = before
    ? requirements.filter((r) => r.category === change.category && r.text.trim() === before)
    : [];
  if (byCategoryAndText.length) return byCategoryAndText;

  return requirements.filter((r) => matchesChange(r, change));
}

export function applyAcceptedChange(analysis: Analysis, change: ScopeChange): ApplyScopeChangeResult {
  const requirements = (analysis.requirements ?? []).map((r) => ({ ...r }));
  const refuse = (reason: string): ApplyScopeChangeResult => ({
    requirements,
    readiness: readinessFor(analysis, requirements),
    applied: false,
    reason,
    summary: reason,
  });

  if (change.kind === 'unchanged') return refuse('Nothing changed between the two versions — nothing to apply.');
  if (change.kind === 'needs-review') {
    return refuse('Automatic matching was ambiguous — apply this change by editing the requirement manually.');
  }

  const text = change.after?.text?.trim() ?? '';
  const matches = matchingRequirements(requirements, change);

  if (change.kind === 'added') {
    if (!text) return refuse('The change carries no new wording — nothing to apply.');
    if (matches.some((r) => r.text.trim() === text)) {
      return refuse('This requirement is already in the accepted state.');
    }
    const added: Requirement = {
      id: `req-${contentHash(`scope|${change.stableKey}|${text}`)}`,
      text,
      category: change.category,
      status: 'confirmed',
      explanation: 'Accepted from a reviewed scope change.',
      /* A reviewed change never upgrades the client's framing: “if the budget
         allows” stays conditional after it is accepted. */
      optional: change.after?.optional ?? false,
      conditional: change.after?.conditional ?? false,
      source: 'client',
      ...(change.after?.evidence ? { evidence: change.after.evidence } : {}),
      ...(change.after?.condition ? { condition: change.after.condition } : {}),
      ...(change.after?.conditionKind ? { conditionKind: change.after.conditionKind } : {}),
      ...(change.after?.deferred ? { deferred: true } : {}),
      ...(change.after?.proposed ? { proposed: true } : {}),
      ...(change.after?.recurring ? { recurring: change.after.recurring } : {}),
      ...(change.after?.milestone ? { milestone: true } : {}),
      ...(change.after?.excluded ? { excluded: true } : {}),
      ...(change.after?.interpretedAmount ? { interpretedAmount: change.after.interpretedAmount } : {}),
    };
    requirements.push(added);
    return {
      requirements,
      readiness: readinessFor(analysis, requirements),
      applied: true,
      summary: `Added “${text}” to the accepted requirements.`,
    };
  }

  if (change.kind === 'modified') {
    if (!text) return refuse('The change carries no new wording — nothing to apply.');
    if (matches.length === 0) return refuse('The requirement this change modifies is no longer in the accepted state.');
    if (matches.length > 1) {
      return refuse('More than one requirement matches this change — apply it manually so the right one is edited.');
    }
    const target = matches[0];
    const idx = requirements.findIndex((r) => r.id === target.id);
    requirements[idx] = {
      ...target,
      text,
      category: change.category,
      status: 'confirmed',
      /* The new wording's framing wins over the old one. */
      optional: change.after?.optional ?? target.optional,
      conditional: change.after?.conditional ?? target.conditional,
      ...(change.after?.condition ? { condition: change.after.condition } : { condition: target.condition }),
      ...(change.after?.conditionKind ? { conditionKind: change.after.conditionKind } : {}),
      /* New wording takes the new quotation. When the change carries none, the
         OLD quote is dropped: a quotation that contradicts the requirement it
         supports is worse than no quotation. */
      ...(change.after?.evidence ? { evidence: change.after.evidence } : { evidence: undefined }),
      /* A reworded budget keeps the spoken reading; a reworded ruling-out keeps
         being a ruling-out. */
      ...(change.after?.excluded ? { excluded: true } : {}),
      ...(change.after?.interpretedAmount ? { interpretedAmount: change.after.interpretedAmount } : {}),
    };
    return {
      requirements,
      readiness: readinessFor(analysis, requirements),
      applied: true,
      summary: `Updated the ${change.category} requirement to “${text}”.`,
    };
  }

  /* removed */
  const kept = matches;
  if (!kept.length) return refuse('The requirement this change removes is no longer in the accepted state.');
  if (kept.length > 1) {
    return refuse('More than one requirement matches this removal — apply it manually so the right one is dropped.');
  }
  const target = kept[0];
  const remaining = requirements.filter((r) => r.id !== target.id);
  return {
    requirements: remaining,
    readiness: readinessFor(analysis, remaining),
    applied: true,
    summary: `Removed “${target.text}” from the accepted requirements.`,
  };
}
