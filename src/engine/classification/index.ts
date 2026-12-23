import type { Requirement, RequirementCategory, RequirementDisposition, RequirementStatus } from '../../types';

export function classifyRequirementStatus(
  category: RequirementCategory,
  text: string
): RequirementStatus {
  const vague = /\b(modern|quickly|as soon as possible|user[- ]friendly|affordable|professional|secure|fast|scalable|simple|attractive|beautiful|easy to use|intuitive|soon)\b/i.test(text);
  const vagueRelevant = vague && (
    category === 'design' || category === 'nonfunctional' ||
    category === 'budget' || category === 'timeline' ||
    category === 'features' || category === 'functional'
  );
  return vagueRelevant ? 'unclear' : 'confirmed';
}

export function hasOptionalLanguage(text: string): boolean {
  return /\b(optional(?:ly)?|if possible|nice[- ]to[- ]have|would be nice|could include|may include)\b/i.test(text);
}
export function hasConditionalLanguage(text: string): boolean {
  return /\b(if|when|unless|only if|in case|once)\b/i.test(text);
}

/** Approval-dependent: work waits for a named or unnamed sign-off. */
export function hasApprovalLanguage(text: string): boolean {
  return /(?:\bpending (?:approval|review|sign[- ]?off)\b|\bsubject to (?:approval|review)\b|\b(?:after|once|until|when) [^.]{0,60}?\bapprov\w*|\bawaiting (?:approval|review|sign[- ]?off)\b|\bneeds? (?:approval|sign[- ]?off)\b|\brequires? (?:approval|sign[- ]?off)\b|\bmust (?:be )?approved\b|\bwaiting for (?:approval|review)\b|\bapproval (?:is )?required\b|\bsign[- ]?off (?:is )?required\b)/i.test(text);
}

/** Operational condition: the behaviour holds while/unless something is true. */
export function hasOperationalLanguage(text: string): boolean {
  return /\b(?:while|whilst|during|as long as|whenever|wherever|until)\b/i.test(text);
}

/** The condition clause itself, kept verbatim for display. */
export function conditionClause(text: string): string | undefined {
  const match = text.match(/\b(?:while|whilst|during|as long as|whenever|wherever|until|if|when|unless|only if|in case|once|after|subject to|pending)[^.!?;]*/i);
  return match ? match[0].trim() : undefined;
}

/**
 * The seven explicit dispositions. `excluded` covers negation-derived
 * constraints and "(excluded)" technology entries; `undecided` is the
 * unclear status without any more specific marker.
 */
export function requirementDisposition(r: Requirement): RequirementDisposition {
  if (r.deferred) return 'deferred';
  if (r.proposed) return 'proposed';
  if (r.optional) return 'optional';
  if (r.conditional) return 'conditional';
  if (r.excluded || (r.category === 'constraints' && /\(excluded\)/i.test(r.text))) return 'excluded';
  if (r.status === 'unclear') return 'undecided';
  return 'mandatory';
}

