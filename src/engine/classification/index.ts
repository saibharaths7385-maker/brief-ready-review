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

/**
 * Words a client uses to say "not a commitment". The list grew in the corrective
 * round after an independent corpus showed 0 of 12 naturally-worded optional
 * requests were flagged: "would be nice, but not essential", "a bonus", "a maybe"
 * and "skip it if it costs extra" are how real clients phrase an optional item.
 */
export function hasOptionalLanguage(text: string): boolean {
  return new RegExp(
    '\\b(?:optional(?:ly)?|if possible|nice[- ]to[- ]have|would be (?:nice|good|great|helpful)|could include|may include'
    + '|not essential|not required|not necessary|not a priority|not a requirement|not critical|not mandatory'
    + '|a bonus|bonus|a maybe|if time allows|if there (?:is|\'s) time'
    + '|if it costs extra|we can live without|live without it|skip it if|only if time allows)\\b',
    'i',
  ).test(text);
}

/**
 * Words that make a statement a *possibility* rather than a commitment
 * ("might", "could", "proposed", "considered") — recorded as `proposed`.
 */
export function hasProposedLanguage(text: string): boolean {
  /* “10 May 2027” is a date, not a modal: the month used to make every May
     deadline read as “may happen” and therefore as not committed. */
  const withoutMayDates = text.replace(/\b\d{1,2}\s+may\b|\bmay\s+\d{4}\b/gi, ' ');
  return /\b(?:might|may|maybe|could|possibly|proposed|proposal|considered|would be considered|an idea|a future idea|nice idea)\b/i.test(withoutMayDates);
}

/** Words that push work out of the current scope in time ("later", "phase two"). */
export function hasDeferredLanguage(text: string): boolean {
  return /\b(?:later|eventually|at a later stage|phase (?:two|2|ii)|next year|in (?:the )?future|deferred|postponed?|after launch|once (?:the )?(?:site|website|app) (?:is|goes) live)\b/i.test(text);
}

/** Words that say the client has not decided — the record must stay unconfirmed. */
export function hasUndecidedLanguage(text: string): boolean {
  return /\b(?:tbd|to be (?:decided|confirmed|determined|agreed)|undecided|not (?:yet )?decided|haven'?t decided|hasn'?t decided|not sure|unsure|unclear|still open|nobody has been assigned|not assigned|yet to (?:decide|confirm)|pending decision|open question|still need to decide|need to decide|need to agree|to be (?:finalised|finalized)|not (?:finalised|finalized))\b/i.test(text);
}
export function hasConditionalLanguage(text: string): boolean {
  return /\b(if|when|unless|only if|in case|once)\b/i.test(text);
}

/** Approval-dependent: work waits for a named or unnamed sign-off. */
export function hasApprovalLanguage(text: string): boolean {
  return /(?:\bpending (?:approval|review|sign[- ]?off)\b|\bsubject to (?:approval|review)\b|\b(?:after|once|until|when) [^.]{0,60}?\bapprov\w*|\bawaiting (?:approval|review|sign[- ]?off)\b|\bneeds? (?:approval|sign[- ]?off)\b|\brequires? (?:approval|sign[- ]?off)\b|\bmust (?:be )?approved\b|\bwaiting for (?:approval|review)\b|\bapproval (?:is )?required\b|\bsign[- ]?off (?:is )?required\b|\b(?:ask|check with|confirm with|consult|clear it with)\s+(?:us|me|them|him|her|the client|the team|the owner)\s+before\b|\b(?:ask|check)\s+before\s+\w+ing\b)/i.test(text);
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
