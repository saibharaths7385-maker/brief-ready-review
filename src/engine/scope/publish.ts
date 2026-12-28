import type {
  Analysis, Requirement, Responsibility, ScopeComparison,
} from '../../types';
import { calculateReadiness } from '../readiness';
import { applyAcceptedChange } from './apply';

/* ═══════════ Publishing a reviewed revision.
 *
 *  The revision analysis is a PROPOSAL, not the new state. Publishing used to
 *  take the whole proposed analysis, so a change the reviewer had rejected —
 *  or never decided on — still entered the accepted requirements, the brief,
 *  the checklist and the readiness score. That is the exact defect the final
 *  audit reproduced: “rejecting a change still lets it reach the accepted
 *  project after publishing”.
 *
 *  Publishing now builds the new accepted state from:
 *      accepted baseline  +  only the changes reviewed as ACCEPTED.
 *  Rejected and still-undecided changes are held back and reported, so the
 *  reviewer is never told that something was approved when it was not.
 *
 *  Evidence integrity: quotes taken from the earlier client message stay
 *  verbatim; their offsets are re-anchored to the new message when the quote
 *  still appears there, and otherwise the quote keeps the text it came from
 *  (`evidence.sourceText`). Offsets are never moved onto unrelated characters
 *  and quotations are never translated.
 * ═══════════════════════════════════════════════════════════════════ */

export interface PublishPlan {
  /** The analysis that becomes the accepted state. */
  analysis: Analysis;
  /** Change ids that were applied (approved only). */
  applied: string[];
  /** Change ids held back, with the reason a reviewer needs to see. */
  withheld: { rejected: string[]; undecided: string[]; unapplicable: Array<{ id: string; reason: string }> };
  /** How many quotes were re-anchored to the new message. */
  rebased: number;
  /** How many quotes stay attached to the earlier message they came from. */
  retained: number;
}

export interface PublishInput {
  accepted: Analysis;
  draft: Analysis;
  comparison?: ScopeComparison | null;
  /** The client message the revision was analysed from. */
  draftText: string;
  /** The client message the accepted analysis was built from. */
  acceptedText: string;
}

/** Evidence objects are frozen on snapshots — never write through them. */
function cloneEvidence<T extends Requirement | Responsibility>(item: T): T {
  const evidence = (item as { evidence?: Record<string, unknown> }).evidence;
  return { ...item, ...(evidence ? { evidence: { ...evidence } } : {}) } as T;
}

function anchorEvidence<T extends Requirement | Responsibility>(item: T, draftText: string, acceptedText: string): 'rebased' | 'retained' | 'none' {
  const evidence = (item as { evidence?: { quote: string; start: number; end: number; sourceText?: string } }).evidence;
  if (!evidence?.quote) return 'none';

  /* 1 · already anchored to the message being published. */
  if (draftText.slice(evidence.start, evidence.end) === evidence.quote) {
    delete evidence.sourceText;
    return 'rebased';
  }

  /* 2 · already anchored to an EARLIER message that really contains the quote.
     This is the second-revision case: the requirement was already carried over
     once, and re-pointing its source at the current message (which does not
     contain the sentence) corrupted the quotation. Keep what is proven. */
  if (evidence.sourceText && evidence.sourceText.slice(evidence.start, evidence.end) === evidence.quote) {
    return 'retained';
  }

  /* 3 · the quote moved inside the message being published. */
  const at = draftText.indexOf(evidence.quote);
  if (at >= 0) {
    evidence.start = at;
    evidence.end = at + evidence.quote.length;
    delete evidence.sourceText;
    return 'rebased';
  }

  /* 4 · the sentence is only in the message that produced the accepted state. */
  const atAccepted = acceptedText.indexOf(evidence.quote);
  if (atAccepted >= 0) {
    evidence.start = atAccepted;
    evidence.end = atAccepted + evidence.quote.length;
    evidence.sourceText = acceptedText;
    return 'retained';
  }

  /* 5 · the quote is in neither text (it belongs to an older message that is no
     longer held here). Keep the recorded source untouched — never re-point a
     quotation at text that does not contain it. */
  return 'retained';
}

/**
 * Build the state that a publish would produce. Pure: nothing is mutated, so
 * the UI can call it to show a preview and the tests can call it directly.
 */
export function publishApprovedAnalysis(input: PublishInput): PublishPlan {
  const { accepted, draft, comparison, draftText, acceptedText } = input;

  let requirements: Requirement[] = (accepted.requirements ?? []).map(cloneEvidence);
  let responsibilities: Responsibility[] = (accepted.responsibilities ?? []).map(cloneEvidence);
  const applied: string[] = [];
  const rejected: string[] = [];
  const undecided: string[] = [];
  const unapplicable: Array<{ id: string; reason: string }> = [];

  let working: Analysis = { ...accepted, requirements, responsibilities };

  for (const change of comparison?.changes ?? []) {
    if (change.review === 'rejected') { rejected.push(change.id); continue; }
    if (change.review !== 'accepted') { undecided.push(change.id); continue; }
    const result = applyAcceptedChange(working, change);
    if (!result.applied) {
      unapplicable.push({ id: change.id, reason: result.reason ?? result.summary });
      continue;
    }
    applied.push(change.id);
    requirements = result.requirements;
    working = { ...working, requirements, readiness: result.readiness };
  }

  /* Belt and braces: a change record created before dispositions were stored
     (or one whose wording matched only loosely) still must not promote a
     conditional/optional/deferred item to a firm commitment. The draft analysis
     is the authority on how the client framed the sentence. */
  requirements = requirements.map((req) => {
    if (req.conditional || req.optional || req.deferred || req.proposed) return req;
    const drafted = (draft.requirements ?? []).find((r) => r.text.trim() === req.text.trim());
    if (!drafted) return req;
    return {
      ...req,
      ...(drafted.optional ? { optional: true } : {}),
      ...(drafted.conditional ? { conditional: true } : {}),
      ...(drafted.condition ? { condition: drafted.condition } : {}),
      ...(drafted.conditionKind ? { conditionKind: drafted.conditionKind } : {}),
      ...(drafted.deferred ? { deferred: true } : {}),
      ...(drafted.proposed ? { proposed: true } : {}),
      ...(drafted.recurring ? { recurring: drafted.recurring } : {}),
      ...(drafted.milestone ? { milestone: true } : {}),
    };
  });

  let rebased = 0;
  let retained = 0;
  for (const req of requirements) {
    const outcome = anchorEvidence(req, draftText, acceptedText);
    if (outcome === 'rebased') rebased += 1;
    if (outcome === 'retained') retained += 1;
  }
  for (const resp of responsibilities) {
    const outcome = anchorEvidence(resp, draftText, acceptedText);
    if (outcome === 'rebased') rebased += 1;
    if (outcome === 'retained') retained += 1;
  }

  return {
    analysis: {
      ...draft,
      requirements,
      responsibilities,
      readiness: calculateReadiness(requirements, draft.ambiguities ?? [], draft.missing ?? []),
    },
    applied,
    withheld: { rejected, undecided, unapplicable },
    rebased,
    retained,
  };
}

/** Human sentence for the notice shown after a publish. */
export function describePublish(plan: PublishPlan): string {
  const parts: string[] = [];
  parts.push(plan.applied.length === 1
    ? '1 approved change was applied.'
    : `${plan.applied.length} approved changes were applied.`);
  if (plan.withheld.rejected.length) {
    parts.push(`${plan.withheld.rejected.length} rejected change(s) stayed out of the accepted requirements.`);
  }
  if (plan.withheld.undecided.length) {
    parts.push(`${plan.withheld.undecided.length} undecided change(s) stayed out — decide them and publish again to include them.`);
  }
  if (plan.withheld.unapplicable.length) {
    parts.push(`${plan.withheld.unapplicable.length} approved change(s) could not be matched to a requirement and stayed out: ${plan.withheld.unapplicable.map((u) => u.reason).join(' ')}`);
  }
  if (plan.retained > 0) {
    parts.push(`${plan.retained} quotation(s) belong to the earlier client message and keep that source.`);
  }
  return parts.join(' ');
}
