import type { Requirement, RequirementCategory, RequirementDisposition, RequirementStatus } from '../../types';

const NON_NEGATING_LIMIT = /(?:\b(?:no more than|not more than|no less than|not less than|no later than|not later than|no fewer than|not fewer than|no earlier than|not earlier than|do not exceed|does not exceed|did not exceed|must not exceed|shall not exceed|cannot exceed|not exceed|not exceeding|nothing more than|not to exceed|no greater than|not greater than|at most)\b|से\s+(?:ज्यादा|अधिक|ऊपर)\s+नहीं(?:\s+(?:होना\s+चाहिए|होना|है|चाहिए))?|(?:ನಿಗದಿತ\s+ಮಿತಿಯನ್ನು\s+ಮೀರಬಾರದು|ಮೀರಬಾರದು|ಗಿಂತ\s+ಹೆಚ್ಚು\s+ಇರಬಾರದು|ಗಿಂತ\s+ಹೆಚ್ಚಾಗಬಾರದು)|(?:पेक्षा\s+(?:जास्त|अधिक)\s+नाही|किमान\s+नाही)|(?:కంటే\s+(?:ఎక్కువ|తక్కువ)\s+కాదు|మించకూడదు|దాటకూడదు)|(?:விட\s+(?:அதிகமாக|குறைவாக)\s+இல்லை|மீறக்கூடாது|அதிகமாகக்\s+கூடாது)|(?:കവിഞ്ഞ്\s+പോകരുത്|കൂടുതൽ\s+പാടില്ല|മീറ്റരുത്)|(?:এর\s+(?:বেশি|কম)\s+নয়|ছাড়িয়ে\s+যাবে\s+না)|(?:થી\s+(?:વધારે|ઓછું)\s+નહીં|વટાવવો\s+નહીં)|(?:لا\s+(?:يتجاوز|يزيد\s+عن|يقل\s+عن))|(?:no\s+debe\s+superar|ne\s+doit\s+pas\s+dépasser|nicht\s+überschreiten))/giu;
const NEGATION_WORD = /(?:\b(?:not|never|no|without|excluding|exclude|must not|do not|don't|cannot|can't|instead of|rather than)\b|नहीं|मत|बिना|ಮಾಡಬಾರದು|ಬಾರದು|ಬೇಡ|ಇಲ್ಲ|नाही|नको|కాదు|వద్దు|లేదు|இல்லை|வேண்டாம்|അല്ല|വേണ്ട|নয়|নেই|નહીં|નથી|لا|no\s+debe|ne\s+pas|nicht)/iu;

/** Negation inside an upper/lower bound limits the requirement; it does not exclude it. */
export function isNonNegatingLimit(text: string): boolean {
  if (!NEGATION_WORD.test(text)) return false;
  return !NEGATION_WORD.test(text.replace(NON_NEGATING_LIMIT, ' '));
}

const PERF_VALUE = String.raw`(?:\d+(?:\.\d+)?|zero|one|two|three|four|five|six|seven|eight|nine|ten)`;
const PERF_UNIT = String.raw`(?:ms|msec|milliseconds?|secs?|seconds?)`;
const PERFORMANCE_LIMIT = new RegExp(
  String.raw`(?:\b(?:load|loading|page load|response time|render(?:ing)? time|latency)\b[^.!?;]{0,90}\b(?:within|under|below|less than|at most|no more than|not exceed|not to exceed)\s*${PERF_VALUE}\s*${PERF_UNIT}\b`
  + String.raw`|\b(?:within|under|below|less than|at most|no more than)\s*${PERF_VALUE}\s*${PERF_UNIT}\b[^.!?;]{0,90}\b(?:load|loading|page|response|render|latency)\b)`,
  'i',
);

/** A numeric threshold paired with an alerting/notification action is a behaviour, not an objective. */
const NUMERIC_TRIGGER = new RegExp(
  String.raw`(?:\b(?:below|under|less than|fewer than|at most|at least|above|over|more than|exceeds?|drops? below|falls? below)\s*\d+(?:[.,]\d+)?\s*%?|\d+(?:[.,]\d+)?\s*%?\s*(?:percent\s*)?(?:से\s*(?:कम|ज्यादा|अधिक)|से\s+कम\s+होने\s+पर|पेक्षा\s*(?:कमी|जास्त)|ಕ್ಕಿಂತ\s*(?:ಕಡಿಮೆ|ಹೆಚ್ಚು)|ಕ್ಕಿಂತ\s*ಕಡಿಮೆಯಾದಾಗ|కంటే\s*(?:తక్కువ|ఎక్కువ)|விட\s*(?:குறைவு|அதிகம்)|ൽ\s*(?:താഴെ|കുറവ്)|এর\s*(?:কম|বেশি)|કરતાં\s*(?:ઓછું|વધુ)|أقل\s+من|أكثر\s+من|menos\s+de|más\s+de|moins\s+de|plus\s+de|unter|über))`
  + String.raw`[\p{L}\p{M}\p{N}\s,.;!?%-]{0,80}(?:\b(?:alert|notification|notify|send|message|email|remind|trigger)\b|सूचना|अलर्ट|चेतावनी|ಅಧಿಸೂಚನೆ|ಸೂಚನೆ|ಎಚ್ಚರಿಕೆ|సూచన|హెచ్చరిక|அறிவிப்பு|எச்சரிக்கை|അറിയിപ്പ്|সতর্কতা|સૂચના|تنبيه|alerta|avis|Warnung)`,
  'iu',
);

export function isMeasurablePerformanceRequirement(text: string): boolean {
  return PERFORMANCE_LIMIT.test(text);
}

export function hasNumericActionTrigger(text: string): boolean {
  return NUMERIC_TRIGGER.test(text);
}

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
