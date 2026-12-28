import type { ConditionKind, Requirement, RequirementCategory, RequirementStatus } from '../../types';
import {
  classifyRequirementStatus, hasApprovalLanguage, hasConditionalLanguage, hasOperationalLanguage,
  hasOptionalLanguage, hasProposedLanguage, hasDeferredLanguage, hasUndecidedLanguage, conditionClause,
  hasNumericActionTrigger, isMeasurablePerformanceRequirement, isNonNegatingLimit,
} from '../classification';
import { makeEvidence, isEvidenceSemanticSupport } from '../evidence';
import { makeId } from '../../utils/id';

interface Clause { text: string; start: number; end: number; }

/**
 * Splits the original message into clauses while preserving exact offsets.
 *
 * Fix A: the trailing-whitespace boundary is `raw.search(/\s*$/)` (the index
 * where trailing whitespace begins), not `raw.length - raw.search(/\s*$/)`.
 *
 * Fix F: a dot only terminates a clause when it is followed by whitespace or
 * the end of the line, so "Next.js", "Node.js", version numbers such as
 * "v2.1.4" and decimal amounts such as "1,299.99" are never split apart.
 */
function clausesOf(text: string): Clause[] {
  const result: Clause[] = [];
  const linePattern = /[^\r\n]+/g;
  const piecePattern = /(?:[^.!?;]|\.(?=[^\s.!?;]))+[.!?;]*/g;
  for (const lineMatch of text.matchAll(linePattern)) {
    const line = lineMatch[0];
    const lineStart = lineMatch.index ?? 0;
    for (const pieceMatch of line.matchAll(piecePattern)) {
      const raw = pieceMatch[0];
      const left = raw.search(/\S/);
      if (left < 0) continue;
      const right = raw.search(/\s*$/);
      const start = lineStart + (pieceMatch.index ?? 0) + left;
      const end = lineStart + (pieceMatch.index ?? 0) + Math.max(left + 1, right);
      result.push({ text: text.slice(start, end), start, end });
    }
  }
  return result;
}

const TECHNOLOGIES = [
  'React', 'TypeScript', 'JavaScript', 'Next.js', 'Vue', 'Angular', 'Node.js',
  'Python', 'Django', 'Flask', 'Java', 'Kotlin', 'Swift', 'Flutter', 'React Native',
  'PostgreSQL', 'MySQL', 'MongoDB', 'Firebase', 'Supabase', 'Stripe', 'Shopify',
  'WordPress', 'Figma', 'AWS', 'Azure', 'Google Cloud', 'OpenAI'
];
const technologyPattern = new RegExp('\\b(?:' + [...TECHNOLOGIES]
  .sort((a, b) => b.length - a.length) /* longest match wins: React Native before React */
  .map(s => s.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&')).join('|') + ')\\b', 'gi');

/** Fix D: wording that rejects or excludes something. */
const NEGATION_PATTERN = /\b(?:not|never|no|nobody|no one|none|without|excluding|exclude|no need for|must not|do not|don't|cannot|can't|instead of|rather than|rather)\b/i;

interface ReqModifiers {
  deferred?: boolean;
  proposed?: boolean;
  stakeholder?: string;
  recurring?: string;
  milestone?: boolean;
  excluded?: boolean;
}

function addRequirement(
  output: Requirement[],
  original: string,
  clause: Clause,
  category: RequirementCategory,
  text: string,
  sourceRef: string,
  explanation: string,
  statusOverride?: RequirementStatus,
  modifiers?: ReqModifiers
): void {
  const evidence = makeEvidence(original, clause.start, clause.end, sourceRef);
  if (!evidence) return;
  const cleanText = text.trim().replace(/[.;,]+$/, '').trim();
  if (!cleanText) return;
  const key = category + '|' + cleanText.toLowerCase() + '|' + clause.start;
  if (output.some(item => item.id === key)) return;
  let status = statusOverride ?? classifyRequirementStatus(category, cleanText);
  /* Undecided wording ("TBD", "we haven't decided") can never yield a confirmed
     requirement, whatever category the clause happened to match. */
  if (!statusOverride && hasUndecidedLanguage(clause.text)) {
    status = 'unclear';
  }
  /* Module 3: operational conditions and approval gates are distinguished. */
  const approval = hasApprovalLanguage(clause.text);
  const operational = hasOperationalLanguage(clause.text);
  const numericTrigger = hasNumericActionTrigger(clause.text);
  const conditional = hasConditionalLanguage(clause.text) || approval || operational || numericTrigger;
  const requirement: Requirement = {
    id: makeId('req'),
    text: cleanText,
    category,
    status,
    evidence,
    explanation,
    optional: hasOptionalLanguage(clause.text),
    conditional,
    source: 'client'
  };
  /* Possibility/deferral are recorded, never dropped: a "might", "could" or
     "phase two" item stays visible in the brief as not-yet-committed. */
  if (hasProposedLanguage(clause.text)) requirement.proposed = true;
  if (hasDeferredLanguage(clause.text)) requirement.deferred = true;
  if (conditional) {
    requirement.conditionKind = approval ? 'approval' : 'operational';
    const condition = conditionClause(clause.text);
    if (condition) requirement.condition = condition;
  }
  if (modifiers?.deferred) requirement.deferred = true;
  if (modifiers?.proposed) requirement.proposed = true;
  if (modifiers?.stakeholder) requirement.stakeholder = modifiers.stakeholder;
  if (modifiers?.recurring) requirement.recurring = modifiers.recurring;
  if (modifiers?.milestone) requirement.milestone = true;
  if (modifiers?.excluded) requirement.excluded = true;
  // Fix I: an exact quotation alone is not proof. If the quotation does not
  // semantically support the claim, the requirement is not client-confirmed.
  if (requirement.status === 'confirmed' && !isEvidenceSemanticSupport(original, requirement)) {
    requirement.status = 'unclear';
    requirement.explanation = 'The quotation exists exactly, but it does not by itself confirm this interpretation. Clarify with the client before treating it as confirmed.';
  }
  output.push(requirement);
}

function splitFeatureList(clause: string): string[] {
  const match = clause.match(/\b(?:must include|should include|include|includes|including|must have|should have|with|support|supports|features?:)\s+(.+)$/i);
  if (!match) return [];
  const tail = match[1].replace(/[.!?;]+$/, '').trim();
  if (!tail || tail.length > 260) return [];
  const items = tail.split(/\s*,\s*|\s+\band\b\s+|\s+\bor\b\s+/i)
    .map(s => s.trim().replace(/^(?:a|an|the|and|or)\s+/i, '').replace(/[.;,]+$/, '').trim())
    .filter(s => s.length > 1 && s.split(/\s+/).length <= 16)
    /* "Include hosting in the budget" is a commercial term, never a feature. */
    .filter(s => !/\b(?:in|within|of)\s+(?:the\s+)?(?:budget|price|cost|quote)\b/i.test(s));
  return items;
}

/**
 * Splits a clause at adversative conjunctions while preserving offsets, so
 * "X is provided, but Y is undecided" yields two independently classified
 * segments instead of one blended requirement.
 */
function splitAdversatives(clause: Clause): Clause[] {
  const src = clause.text;
  const cuts: number[] = [];
  for (const m of src.matchAll(/\s+(?:but|however|yet)\s+|,\s*(?:but|yet)\s+/gi)) {
    cuts.push(m.index ?? 0);
  }
  if (!cuts.length) return [clause];
  const bounds = [0, ...cuts, src.length];
  const out: Clause[] = [];
  for (let i = 0; i < bounds.length - 1; i++) {
    const raw = src.slice(bounds[i], bounds[i + 1]);
    const trimmed = raw.replace(/^(?:,\s*|\s+)+/, '').replace(/\s+$/, '');
    if (trimmed.trim().length < 4) continue;
    const rel = bounds[i] + raw.indexOf(trimmed);
    out.push({ text: trimmed, start: clause.start + rel, end: clause.start + rel + trimmed.length });
  }
  return out.length ? out : [clause];
}

/* ------------------------------------------------------------------ */
/* Fix B — deadlines: keyword + optional colon, durations with word    */
/* numbers, day-month-year, month-day-year, ISO, slash dates, weekday, */
/* "end of Month", "next <period>". Relative phrases are preserved     */
/* exactly as written — no calendar date is ever invented.             */
/* ------------------------------------------------------------------ */
const MONTHS = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const WEEKDAYS = 'monday|tuesday|wednesday|thursday|friday|saturday|sunday';
const NUMWORDS = 'a few|several|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|\\d+';
const DURATION = `(?:(?:${NUMWORDS})\\s+(?:days?|weeks?|months?|years?))`;
const DATE =
  `(?:\\d{4}[-/]\\d{1,2}[-/]\\d{1,2}` +
  `|\\d{1,2}\\/\\d{1,2}(?:\\/\\d{2,4})?` +
  `|\\d{1,2}(?:st|nd|rd|th)?\\s+(?:${MONTHS})(?:\\s+\\d{4})?` +
  `|(?:${MONTHS})\\s+\\d{4}` +
  `|(?:${MONTHS})\\s+\\d{1,2}(?:st|nd|rd|th)?(?:\\s+\\d{4})?` +
  `|${WEEKDAYS}` +
  `|end of [a-z]+` +
  `|next [a-z]+)`;
const timelinePattern = new RegExp(
  '\\b(?:by|before|until|till|on|within|in'
  + '|deadline(?:\\s+(?:is|date|day))?|due(?:\\s+(?:by|on|date))?'
  + '|launch(?:\\s+(?:by|on|is|date|target|day))*(?:\\s+is)?'
  + '|deliver(?:\\s+(?:by|on|date|is))?|finish(?:\\s+(?:by|on|is))?|complete(?:\\s+(?:by|on|is))?|ready(?:\\s+(?:by|on|is))?'
  + '|live(?:\\s+(?:by|on|is))?|go(?:ing)?[- ]live(?:\\s+(?:by|on))?|start(?:s|ing)?(?:\\s+(?:by|on|is))?'
  + '|plann(?:ed|ing)(?:\\s+for)?|schedul(?:ed|ing)(?:\\s+for)?|target(?:ed|ing)?(?:\\s+for)?|expects?(?:\\s+to\\s+launch)?(?:\\s+by|\\s+in|\\s+for)?'
  + '|launch(?:es|ed|ing)?(?:\\s+(?:by|on|in|for|is))?)' +
  '[\\s:]+' +
  `(?:${DURATION}|${DATE})\\b`,
  'i'
);

/* ------------------------------------------------------------------ */
/* Fix E — financial extraction. Preserves currency symbols, decimals, */
/* ranges, max/min limits, approximate wording, recurring suffixes.    */
/* ------------------------------------------------------------------ */
const NUM = String.raw`\d[\d,]*(?:\.\d+)?`;
const CUR_SYMBOL = String.raw`[$€£₹]`;
const CUR_ALNUM = String.raw`(?:USD|INR|EUR|GBP|AUD|CAD|JPY|AED|rupees?|dollars?|euros?|pounds?|crore|lakh)`;
const APPROX = String.raw`(?:(?:approximately|approx\.?|around|about|roughly|near)\s+)?`;
const LIMIT_PREFIX = String.raw`(?:(?:maximum|max\.?|up to|no more than|not more than|at most|capped at|ceiling of|limit of|minimum|min\.?|at least|no less than|not less than|under|below|less than|within|not exceed|no greater than|between)\s+)?`;
const AMOUNT_UNIT = String.raw`(?:${CUR_SYMBOL}\s*${NUM}(?:\s*(?:k|K|m|M|thousand|million)(?![a-zA-Z]))?|${CUR_ALNUM}\s*${NUM}|${NUM}\s*${CUR_ALNUM})`;
const RANGE = String.raw`(?:${AMOUNT_UNIT}\s*(?:to|through|-|–|and)\s*${AMOUNT_UNIT}|${NUM}\s*(?:to|through|-|–|and)\s*${NUM}\s*${CUR_ALNUM})`;
const RECURRING = String.raw`(?:\s*(?:per|each|a)\s*(?:month|year|week|quarter|hour|day)|\s*\/\s*(?:mo|month|yr|year|wk|week)|\s+monthly|\s+annually)?`;
const moneyPattern = new RegExp(`${LIMIT_PREFIX}${APPROX}(?:${RANGE}|${AMOUNT_UNIT})${RECURRING}`, 'i');
const bareNumberPattern = new RegExp(NUM, 'i');

/** Payment terms are commercial requirements, not development budgets. */
const paymentTermPattern = /\b(?:\d{1,3}%\s*(?:upfront|up-front|deposit|initial|on\s+(?:delivery|completion|handover|milestone|acceptance))|(?:net)\s+\d{1,3}|50[\s-]50)\b/i;

/**
 * Product / subscription pricing (e.g. "The product costs $99 per month")
 * must never be recorded as a project development budget. Project costs that
 * merely recur (retainers, hosting) remain valid budget requirements.
 */
function isProductPricing(text: string): boolean {
  const priced = /\b(?:costs?|price|pricing|priced)\b/i.test(text);
  if (!priced) return false;
  const productSubject = /\b(?:product|subscription|membership|course|licence|license|plan)\b/i.test(text);
  return productSubject;
}

/* ------------------------------------------------------------------ */
/* Module 3 — future possibilities. A modal + action verb (optionally  */
/* with a future time marker) is a deferred/proposed item, never a     */
/* current commitment. First-person subjects only, so "Users may       */
/* export reports" stays a permission.                                 */
/* ------------------------------------------------------------------ */
const FUTURE_VERBS = 'add|include|expand|introduce|support|offer|build|create|develop|launch|integrate|start|enable|roll out|move to|upgrade';

function applyFuture(output: Requirement[], original: string, sourceRef: string, clause: Clause): boolean {
  const text = clause.text;
  if (EPISTEMIC_PATTERN.test(text) || NEGATION_PATTERN.test(text)) return false;
  const verb = new RegExp(`\\b(?:${FUTURE_VERBS})\\b`, 'i').test(text);
  if (!verb) return false;
  const futureTime = /\b(?:later|eventually|in the future|down the line|phase\s*(?:2|two)|next (?:year|quarter|phase|version)|v(?:ersion)?\s*2|someday|at some point|after (?:this|the) (?:phase|version|release))\b/i.test(text);
  const modal = /\b(?:might|may|could|are considering|is considering|considering|plan(?:ning)? to|hoping to|would like to|thinking about)\b/i.test(text);
  const firstPerson = /\b(?:we|i|let'?s|our team|the team)\b/i.test(text);
  const will = /\b(?:will|shall)\b/i.test(text);
  if (futureTime && (modal || firstPerson || will)) {
    addRequirement(output, original, clause, 'features', text, sourceRef,
      'Stated by the client as a future possibility; recorded as deferred — never a current contractual commitment.',
      'unclear', { deferred: true });
    return true;
  }
  if (modal && firstPerson) {
    addRequirement(output, original, clause, 'features', text, sourceRef,
      'Proposed by the client but not committed; recorded as proposed pending an explicit decision.',
      'unclear', { proposed: true });
    return true;
  }
  return false;
}

/* ------------------------------------------------------------------ */
/* Module 4 — commercial intelligence: payment methods, budget-       */
/* included items, taxes, maintenance costs, payment schedules, and   */
/* "only X is required" scope limits. All recorded as commercial or   */
/* scope constraints — never as features.                             */
/* ------------------------------------------------------------------ */
const PAYMENT_METHOD = /\b(?:cash on delivery|COD|credit card|debit card|UPI|bank transfer|wire transfer|PayPal|razorpay|cheque|net banking|payment(?:s)?\s+(?:method|gateway|options?)|online payments?|manual (?:transfer|payment)|wallet)\b/i;

function applyCommercial(output: Requirement[], original: string, sourceRef: string, clause: Clause, futureFired: boolean): void {
  const text = clause.text;
  if ((NEGATION_PATTERN.test(text) && !isNonNegatingLimit(text)) || EPISTEMIC_PATTERN.test(text)) return;

  const pay = text.match(PAYMENT_METHOD);
  if (pay && !futureFired) {
    const currentOnly = /\b(?:only|for now|for the moment|for the time being)\b/i.test(text) &&
      /\b(?:required|needed|use|used|supported)\b/i.test(text);
    addRequirement(output, original, clause, 'commercial', text, sourceRef,
      currentOnly
        ? 'A payment method is stated as the only current requirement — a commercial constraint, not a feature.'
        : 'A payment method or payment option is stated in the source.');
  }

  const included = text.match(/\b([\w][\w\s]{0,40}?)\s+(?:is|are|will be|shall be)?\s*(?:included|covered|part of)\s+(?:in|within)\s+(?:the\s+)?(?:budget|price|cost|quote|estimate)\b/i)
    || text.match(/\binclude\s+([\w][\w\s]{0,40}?)\s+in\s+(?:the\s+)?(?:budget|price|cost|quote)\b/i);
  if (included) {
    addRequirement(output, original, clause, 'commercial', text, sourceRef,
      'An item is stated as included in the budget — recorded as a commercial term, not as a standalone feature.');
    return;
  }
  const budgetInclusion = text.match(/\b(?:including|inclusive of|covering|plus)\s+(?:the\s+)?(hosting|domain(?: name)?|maintenance|support|tax(?:es)?)\b/i);
  if (budgetInclusion && moneyPattern.test(text)) {
    addRequirement(output, original, clause, 'commercial', budgetInclusion[1], sourceRef,
      'A named service or charge is included alongside the budget figure; it is a commercial inclusion, not a feature.');
  }

  if (/\b(?:GST|VAT|sales tax|service tax|taxes?|tax[- ](?:inclusive|exclusive)|incl(?:uded)?\.? tax|plus tax)\b/i.test(text)) {
    addRequirement(output, original, clause, 'commercial', text, sourceRef,
      'A tax term is stated in the source; the qualifier and amount context are preserved verbatim.');
    return;
  }

  if (/\bmaintenance\b/i.test(text) && /(cost|fee|charge|month|year|price|budget|quote|included|contract|retainer|support plan)/i.test(text)) {
    addRequirement(output, original, clause, 'commercial', text, sourceRef,
      'A maintenance cost or obligation is stated in the source.');
    return;
  }

  if (/\b(?:in|over)\s+\d{1,2}\s+(?:equal\s+)?instal?l?ments?\b/i.test(text)) {
    addRequirement(output, original, clause, 'commercial', text, sourceRef,
      'A payment schedule is stated in the source and preserved as a commercial term.');
    return;
  }

  if (!pay && /\bonly\s+[^,.;]{2,80}?\s+(?:is|are|will be)\s+required\b/i.test(text)) {
    addRequirement(output, original, clause, 'constraints', text, sourceRef,
      'A limited-scope statement ("only … is required") is a mandatory scope constraint, not a feature.');
  }
}


/**
 * The recurrence cue that belongs to THIS figure.
 *
 * Reading the whole clause made "Our budget is ₹60,000 including the ₹9,000
 * annual domain renewal" describe the ₹60,000 build budget as a yearly cost.
 * A cue only counts when it directly follows the figure ("₹2,000 per month",
 * "₹9,000 annual") or is part of the matched amount itself.
 */
function recurringNear(text: string, moneyPhrase?: string): string | undefined {
  const RECUR = /(?:per|each|every|a)\s+(?:month|year|week|quarter|day)|monthly|annually|annual|yearly|\/\s*(?:mo|month|yr|year)\b/i;
  if (moneyPhrase) {
    const own = moneyPhrase.match(RECUR);
    if (own) return own[0].trim();
    const idx = text.indexOf(moneyPhrase);
    if (idx >= 0) {
      const tail = text.slice(idx + moneyPhrase.length);
      const next = tail.match(/^\s*(?:per|each|every|a)\s+(?:month|year|week|quarter|day)\b|^\s*(?:monthly|annually|annual|yearly)\b|^\s*\/\s*(?:mo|month|yr|year)\b/i);
      if (next) return next[0].trim();
    }
    return undefined;
  }
  return text.match(RECUR)?.[0]?.trim();
}

/** Epistemic markers express *undecidedness*, not exclusion and not confirmation. */
const EPISTEMIC_PATTERN = /\b(?:not decided|not sure|undecided|no idea|haven't decided|hasn't decided|not known|yet to decide|unclear|tbd)\b/i;

/**
 * A sentence fragment that only qualifies the previous statement ("…, but not
 * essential", "…, and optional"). It must not become an exclusion of its own: the
 * thing it qualifies was just asked for.
 */
const BARE_OPTIONAL_TAIL = /^(?:but\s+|and\s+|,\s*)?(?:it'?s\s+|it is\s+|that'?s\s+)?(?:not\s+(?:essential|required|necessary|critical|a priority|a requirement|mandatory|needed)|optional|nice\s+to\s+have|a\s+bonus|a\s+maybe|not\s+important)\b[\s.!?,]*$/i;

/**
 * Nouns that name the deliverable itself, not a feature of it. Matched exactly:
 * "an application form" is a feature, while "application" alone is the product,
 * and a prefix match silently deleted list items that merely started with one of
 * these words (\\"Job listings and an application form are required\\" lost the form).
 */
const PLATFORM_NOUNS = /^(?:website|web\s?site|site|app|application|platform|system|tool|software|webpage|web\s+page|dashboard)$/i;

/** Who a capability belongs to, so "customers can …" is a feature, not an audience note. */
const ACTOR = '(?:customers?|clients?|patients?|users?|members?|visitors?|staff|students?|people|guests?|applicants?|candidates?|parents?|owners?|admins?|teachers?|volunteers?|diners?|shoppers?)';

function capabilityTail(text: string): string | undefined {
  const match = text.match(new RegExp(
    `\\b(?:where|which|that|so that|allowing|letting)?\\s*(?:our\\s+|their\\s+|your\\s+|the\\s+|its\\s+)?${ACTOR}\\s+`
    + `(?:can|could|will be able to|are able to|should be able to|must be able to|need to be able to|is able to)\\s+(.{3,160})`,
    'i',
  ));
  return match?.[1]?.trim();
}

/** Splits "see the menu and place orders" into two capability statements. */
function splitCapabilities(tail: string): string[] {
  const parts = tail
    .split(/\s+and\s+(?:then\s+)?|;\s*|\s*,\s*/i)
    .map(part => part.trim().replace(/[.!?;]+$/, ''))
    .filter(part => part.split(/\s+/).length >= 2 && part.length <= 120);
  return parts.length ? parts : [tail.trim().replace(/[.!?;]+$/, '')];
}

/** A ", … and …" noun list attached to want/need/require. */
function wantListObjects(text: string): string[] | undefined {
  /* "We still need to decide who supplies the logo files" and "we have not
     decided who reviews them" are undecided ownership, not a feature list; and
     a list must not run across a new subject ("…, and we have …"). */
  if (/\b(?:decide|decided|undecided|tbd|not sure|unclear|planned|proposed|deferred|later)\b/i.test(text)) return undefined;
  /* "Admins need inventory management" is a role-need statement: the role rule
     records it with the role as stakeholder, and a plain feature list here would
     strip that provenance. */
  if (/^\s*(?:Administrators?|Admins?|Managers?|Users?|Customers?|Employees?|Students?|Teachers?|Developers?|Suppliers?|Clients?|Staff|Agents?|Operators?|Designers?|Writers?|Vendors?|Owners?|Supervisors?|Doctors?|Patients?|Accountants?|Directors?|Executives?|Receptionists?)\b/i.test(text)) return undefined;
  const match = text.match(/\b(?:wants?|needs?|requires?|asks? for|asked for|would like|are after|is after)\b\s+(.{3,180})$/i);
  if (!match) return undefined;
  const items = match[1]
    .replace(/[.!?]+$/, '')
    .split(/\s+and\s+(?:we|i|they|the (?:client|team|vendor)|he|she)\b.*$/i)[0]
    .split(/\s*,\s*(?:and\s+)?|\s+and\s+|\s+plus\s+/i)
    .map(item => item.trim().replace(/^(?:a|an|the|some)\s+/i, '').replace(/[.;,]+$/, '').trim())
    .filter(item => item.length > 1 && item.split(/\s+/).length <= 8)
    .filter(item => !PLATFORM_NOUNS.test(item));
  if (!items.length) return undefined;
  /* A single word ("software") is a goal noun, not a feature list. */
  if (items.length === 1 && items[0].split(/\s+/).length < 2) return undefined;
  return items;
}

/**
 * Index where the negation's scope begins. Normally the negation word itself
 * ("Use Vue, not React" → scope starts at "not"), but for "rather … than X"
 * constructions the rejected part starts at "than".
 */
function negationScopeStart(text: string): number {
  const idx = text.search(NEGATION_PATTERN);
  if (idx < 0) return -1;
  const word = text.slice(idx).match(NEGATION_PATTERN)?.[0].toLowerCase() ?? '';
  if (word === 'rather') {
    const thanIdx = text.toLowerCase().indexOf(' than ', idx);
    if (thanIdx >= 0) return thanIdx + 1;
  }
  return idx;
}

export function extractRequirements(original: string, sourceRef = 'original-client-message'): Requirement[] {
  const output: Requirement[] = [];

  /** All positive-category rules, run on a clause (or a positive head slice). */
  const processPositive = (clause: Clause): void => {
    const text = clause.text;
    const epistemic = EPISTEMIC_PATTERN.test(text);

    /* ---- Module 3/4: segment-level future & commercial rules ---- */
    for (const segment of splitAdversatives(clause)) {
      const futureFired = applyFuture(output, original, sourceRef, segment);
      applyCommercial(output, original, sourceRef, segment, futureFired);
    }

    /* ---- objective ---- */
    const MAKE_NOUNS = 'website|app|platform|tool|system|dashboard|logo|design|automation|store|site|chatbot|assistant|something';
    const NEED_NOUNS = 'website|app|platform|tool|system|dashboard|logo|design|automation|store|site|chatbot|assistant';
    const objectiveVerb =
      /^\s*(?:build|create|develop|design|automate)\b/i.test(text) ||
      /\b(?:i|we|you|let'?s|please|should|must|to|and)\s+(?:build|create|develop|design|automate)\b/i.test(text) ||
      /^\s*launch\s+(?:a|an|the|our|its)\b/i.test(text) ||
      /\b(?:i|we|you|please|to)\s+launch\s+(?:a|an|the|our|its)\b/i.test(text);
    const makeObject = new RegExp(`\\bmake\\s+(?:a|an|the)?\\s*(?:${MAKE_NOUNS})\\b`, 'i').test(text);
    const needNoun = new RegExp(
      '\\b(?:I|we)\\s+(?:need|want|am looking for|are looking for)\\s+(?:a|an|the)?\\s*(?:[\\w-]+\\s+){0,3}(?:' + NEED_NOUNS + ')\\b', 'i').test(text);
    /* Romanised need-verbs (Hinglish "chahiye", Tanglish "venum", Tenglish
       "kavali", Hindi "banana hai") state an objective exactly as "we need"
       does. Without this, a romanised request that carries no English need
       phrase produced no requirements at all. */
    const romanisedNeed = /\b(?:chahiye|chahiya|chaiye|venum|vendum|kavali|kavale|banana hai|karna hai|banana hoga)\b/i.test(text);
    if (objectiveVerb || makeObject || needNoun || romanisedNeed) {
      addRequirement(output, original, clause, 'objective', text, sourceRef, 'A project or product objective is stated explicitly in the source clause.');
    }

    /* ---- technology: undecided mentions are never confirmed ---- */
    for (const match of text.matchAll(technologyPattern)) {
      if (epistemic) {
        addRequirement(output, original, clause, 'technology', match[0], sourceRef,
          'Mentioned only as a considered option; the client has not decided. Not a confirmed technology.',
          'unclear');
      } else {
        addRequirement(output, original, clause, 'technology', match[0], sourceRef,
          'A named technology or service is explicitly mentioned in the original clause.');
      }
    }

    const audienceRole = /\b(?:customers?|clients?|patients?|users?|members?|visitors?|staff|students?|college students?|people|guests?|applicants?|candidates?|parents?|owners?|admins?|administrators?|teachers?|employees?)\b/i.test(text);
    const audienceActivity = /\b(?:target audience|target users|intended for|designed for|used by|for (?:[\w-]+\s+){0,3}(?:students|teachers|customers|clients|employees|patients|designers|developers|small businesses|startups|restaurant guests|parents|children|admins|administrators)|(?:customers?|clients?|patients?|users?|members?|visitors?|staff|students?|college students?|admins?|administrators?)\s+(?:will|can|may|must|should|use|browse|manage|book|order|buy|view|access|register|schedule))\b/i.test(text);
    if (audienceActivity || (audienceRole && /\b(?:audience|user group|target group)\b/i.test(text))) {
      const audienceText = text.match(/\b(?:college students?|small businesses|restaurant guests|customers?|clients?|patients?|users?|members?|visitors?|staff|students?|people|guests?|applicants?|candidates?|parents?|owners?|admins?|administrators?|teachers?|employees?)\b/i)?.[0] ?? text;
      addRequirement(output, original, clause, 'audience', audienceText, sourceRef,
        'The source identifies an audience or user group.');
    }

    if (/\b(?:website|web\s+site|web platform|web application|web app|iOS|Android|web browser|Chrome|Safari|Firefox|Edge|desktop|mobile web|cross[- ]platform|platform:|phones?|smartphones?|tablets?|mobile devices?|ipads?)\b/i.test(text)) {
      addRequirement(output, original, clause, 'platform', text, sourceRef,
        'The source names a platform or device target; a website alone does not imply a browser or device requirement.');
    }

    if (/\b(?:acceptance criteria\b|acceptance\s*:|done when\b|considered complete when\b|must pass\b|success criteria\b)/i.test(text)) {
      addRequirement(output, original, clause, 'acceptance', text, sourceRef,
        'The source describes completion or acceptance criteria.');
    }

    const wantsDeliverable = /\b(?:deliverables?|deliver\b|source files?|source code|wireframes?|mockups?|figma files?|logo files?|handover|print[- ]ready|pdf files?)\b/i.test(text);
    /* A bare "Deliver by June 1." is a deadline, not a deliverable (Module 1.7). */
    const bareDeliver =
      /^\s*deliver(?:y|able|ing)?\s+(?:it\s+|the\s+project\s+|everything\s+)?(?:by|before|on|no later than|within)\b/i.test(text) &&
      !/\b(?:files?|documents?|source|code|report|designs?|mockups?|wireframes?|pdf|assets?|handover|guide|editable|print[- ]ready|video|photos?)\b/i.test(text);
    if (wantsDeliverable && !bareDeliver) {
      addRequirement(output, original, clause, 'deliverables', text, sourceRef,
        'A deliverable or handover item is named in the source.');
    }

    for (const segment of splitAdversatives(clause)) {
      if (/\b(?:content|copy|text|photos?|images?|content ownership|provide the content|write the copy)\b/i.test(segment.text)) {
        addRequirement(output, original, segment, 'content', segment.text, sourceRef,
          'Content, copy, media, or content ownership is mentioned.');
      }
    }

    if (/\b(?:integrat(?:e|ion|ions)|connect to|API|webhook|Stripe|Shopify|CRM|payment gateway)\b/i.test(text)) {
      addRequirement(output, original, clause, 'integrations', text, sourceRef,
        'An external system, API, or integration is named.');
    }

    const designPattern = /\b(?:modern|professional|attractive|beautiful|minimal|stylish|brand|visual style|design reference|look and feel)\b/i;
    const designMatch = text.match(designPattern);
    if (designMatch && designMatch.index !== undefined) {
      /* Record the qualitative phrase itself (with its own evidence span) so a
         clause that also states the objective is not duplicated verbatim. The
         phrase extends over its immediate noun: "modern design", not "modern". */
      let phrase = designMatch[0];
      const after = text.slice(designMatch.index + phrase.length);
      const noun = after.match(/^\s+(design|style|look|appearance|logo|layout|interface|theme|aesthetics?|brand)\b/i);
      if (noun) phrase = text.slice(designMatch.index, designMatch.index + phrase.length + noun[0].length).trim();
      const pStart = clause.start + designMatch.index + (designMatch[0] !== phrase ? text.slice(designMatch.index).indexOf(phrase) : 0);
      const designClause: Clause = { text: phrase, start: pStart, end: pStart + phrase.length };
      addRequirement(output, original, designClause, 'design', phrase, sourceRef,
        'A design preference is stated; qualitative design terms may remain unclear.');
    }

    if (/\b(?:secure|security|fast|quick|performance|scalable|accessible|accessibility|responsive|reliable|user[- ]friendly|simple|intuitive|easy to use|available 24\/7)\b/i.test(text) || isMeasurablePerformanceRequirement(text)) {
      addRequirement(output, original, clause, 'nonfunctional', text, sourceRef,
        'A quality attribute is mentioned; vague quality words are not treated as measurable specifications.');
    }

    const recurring = text.match(/\b(?:hourly|daily|weekly|bi-?weekly|monthly|quarterly|annually|nightly|every\s+\d+\s+(?:minutes?|hours?|days?|weeks?|months?))\b/i)?.[0];
    /* The head of a "… with a, b, c" list states the thing itself: "The site
       needs a contact form with name, phone and message" asked for a contact
       form, yet only the three fields were kept (measured: the contact-form
       marker was missing in all fifteen English requests that contain it). */
    const listIntroMatch = text.match(/\b(?:must include|should include|includes?|including|must have|should have|with)\s+/i);
    if (listIntroMatch && listIntroMatch.index && listIntroMatch.index > 6) {
      const head = text.slice(0, listIntroMatch.index).trim().replace(/[,.]+$/, '');
      const headObject = head.match(/\b(?:a|an|the)?\s*([\w-]+(?:\s+[\w-]+)?)\s*$/i)?.[1] ?? '';
      const headIsRequest = /\b(?:needs?|requires?|must|should|wants?|includes?|provide|add)\b/i.test(head);
      if (headIsRequest && !/\b(?:budget|cost|price|quote|estimate|investment|fee)\b/i.test(head)
          && head.length <= 120 && head.split(/\s+/).length >= 2) {
        addRequirement(output, original, clause, /\b(?:pages?|screens?|homepage|landing)\b/i.test(headObject) ? 'pages' : 'features', head, sourceRef,
          'The head of an explicit list states the capability the list describes; the original clause is retained as evidence.');
      }
    }

    const listItems = splitFeatureList(text);
    /* "Budget is 150000 rupees including hosting" — the tail after
       including/inclusive of/covering/plus is commercial scope, not a product
       feature (B-39). Without this guard the same sentence produced a budget
       requirement AND a "hosting" feature, which is exactly the confusion the
       commercial rules exist to prevent. */
    const commercialTail = text.match(/\b(?:including|inclusive of|covering|plus|which includes?)\b/i);
    const listItemsToKeep = commercialTail && moneyPattern.test(text)
      ? listItems.filter(item => {
          const index = text.toLowerCase().indexOf(item.toLowerCase());
          return index >= 0 && index < (commercialTail.index ?? 0);
        })
      : listItems;
    for (const item of listItemsToKeep) {
      const category: RequirementCategory = /\b(?:pages?|screens?|homepage|landing|checkout)\b/i.test(item)
        ? 'pages' : 'features';
      addRequirement(output, original, clause, category, item, sourceRef,
        'Extracted from an explicit feature/page list; the full original clause is retained as evidence.',
        undefined, recurring ? { recurring } : undefined);
    }

    /* ---- capability statements ------------------------------------------
       "a website where customers can see the daily menu and place pickup
       orders" stated two features and produced none: the audience rule saw a
       user group and the functional rule needed a modal verb on "must/should".
       The capability tail is now split and recorded per capability. */
    const capability = capabilityTail(text);
    if (capability) {
      for (const part of splitCapabilities(capability)) {
        const rel = text.toLowerCase().indexOf(part.toLowerCase());
        const capClause: Clause = rel >= 0
          ? { text: text.slice(rel, rel + part.length), start: clause.start + rel, end: clause.start + rel + part.length }
          : clause;
        addRequirement(output, original, capClause, 'functional', part, sourceRef,
          'A user action or capability is explicitly stated in the source.');
      }
    }

    /* ---- want/need + noun list ------------------------------------------
       "A dental clinic wants online appointment booking, insurance information
       pages and a contact form." named three things; the list splitter needed an
       include/with intro, so the whole sentence produced only a budget. */
    const wantObjects = wantListObjects(text);
    if (wantObjects && wantObjects.length >= 1) {
      for (const object of wantObjects) {
        const rel = text.toLowerCase().indexOf(object.toLowerCase());
        const itemClause: Clause = rel >= 0
          ? { text: text.slice(rel, rel + object.length), start: clause.start + rel, end: clause.start + rel + object.length }
          : clause;
        const category: RequirementCategory = /\b(?:pages?|screens?|homepage|landing|checkout)\b/i.test(object)
          ? 'pages' : 'features';
        addRequirement(output, original, itemClause, category, object, sourceRef,
          'A requested item is named after want/need/require; recorded as a feature or page of the product.',
          undefined, recurring ? { recurring } : undefined);
      }
    }

    /* ---- "X and Y are required", "Phase one is X and Y" ------------------
       The list is stated with the verb in the passive, or as a phase summary;
       neither carried a want/need verb, so both lists were lost. */
    const paymentish = PAYMENT_METHOD.test(text)
      || /\b(?:cash on delivery|COD|payment|payments|invoice|billing|refund|deposit)\b/i.test(text);
    /* Only a genuine *list* is expanded here: a single subject ("Search is
       required") is already carried by the verb rules below, and expanding it
       produced a second, bare requirement for the same sentence. */
    let passiveList: RegExpMatchArray | null = null;
    let passiveIsList = false;
    if (!paymentish) {
      passiveList = text.match(/^\s*(.{3,160}?)\s+(?:is|are)\s+(?:required|needed|essential|in scope|part of the scope)\b/i);
      if (passiveList) {
        /* A list ("X and Y are required") or a named deliverable ("A booking
           form is required"). A single bare word ("Search is required") is
           already carried by the verb rules below, so expanding it produced a
           duplicate requirement for the same sentence. */
        const subject = passiveList[1].trim().replace(/^(?:a|an|the|some)\s+/i, '');
        passiveIsList = /,|\band\b/i.test(subject) || subject.split(/\s+/).length >= 2;
      } else {
        passiveList = text.match(/^\s*phase\s+(?:one|two|1|2|\w+)\s+(?:is|will be|includes)\s+(.{3,160})$/i)
          ?? text.match(/^\s*(?:the\s+)?(?:core\s+)?(?:site|website|app|application|platform|portal|product|build)\s+(?:is|will be|includes|will include)\s+(.{3,160})$/i);
        passiveIsList = !!passiveList;
      }
    }
    if (passiveList && passiveIsList) {
      const listSource = passiveList[1];
      const parts = listSource.split(/\s*,\s*(?:and\s+)?|\s+and\s+/i)
        .map(part => part.trim().replace(/^(?:a|an|the|some)\s+/i, ''))
        .filter(part => part.split(/\s+/).length >= 1 && part.length > 2 && !PLATFORM_NOUNS.test(part));
      for (const part of parts) {
        const category: RequirementCategory = /\b(?:pages?|screens?|homepage|landing|checkout)\b/i.test(part) ? 'pages' : 'features';
        addRequirement(output, original, clause, category, part, sourceRef,
          'Named as required scope in the original sentence; recorded as a feature or page.');
      }
    }

    /* ---- optional head ---------------------------------------------------
       "A receipt emailed to the customer would be nice, but not essential."
       The optional marker sat in the head and the tail ("not essential") was
       the only thing kept, as an exclusion. The head is the request. */
    if (hasOptionalLanguage(text) && !output.some(r => r.evidence && r.evidence.start >= clause.start && r.evidence.end <= clause.end)) {
      /* The head is everything before the phrase that makes it optional:
         "An SMS reminder would be nice to have if there is budget left" →
         "An SMS reminder". Stripping phrase by phrase used to leave fragments
         such as "An SMS reminder  to have if there is budget left". */
      const markerMatch = text.match(new RegExp(
        '\\b(?:would be (?:nice|good|great|helpful)|nice[- ]to[- ]have|is optional|are optional|optional|not essential'
        + '|not required|not necessary|not a priority|not a requirement|not critical|a bonus|bonus|a maybe|if possible'
        + '|if time allows|if there (?:is|\'s) time|if (?:the )?budget (?:allows|permits)|if there (?:is|\'s) budget'
        + '|if it costs extra|we can live without|skip it if|only if time allows)\\b', 'i'));
      const head = (markerMatch && markerMatch.index !== undefined ? text.slice(0, markerMatch.index) : text)
        .split(/\b(?:but|and|though|although)\b|,\s*/i)[0]
        .replace(/\b(?:would be|is|are|was|were)\s*$/i, '')
        .replace(/[\s,]+$/, '')
        .trim();
      if (head.length >= 4) {
        addRequirement(output, original, clause, 'features', head, sourceRef,
          'Stated as desirable rather than required; recorded as an optional feature so it is not lost and not treated as a commitment.');
      }
    }

    if (hasNumericActionTrigger(text)) {
      addRequirement(output, original, clause, 'functional', text, sourceRef,
        'A numeric threshold paired with an alerting action defines measurable system behaviour.',
        undefined, recurring ? { recurring } : undefined);
    }

    const hasExplicitAction = /\b(?:must|should|needs? to|has to|allows?|enables?|supports?|displays?|shows?|tracks?|saves?|sends?|uploads?|search(?:es)?|filters?|exports?|books?|schedules?|manages?|see|browse|order|choose|compare|download|request|buy|redeem|earn|view)\b/i.test(text);
    const qualityish = /\b(?:professional|modern|attractive|beautiful|minimal|stylish|look and feel|visual|easy|affordable|user[- ]friendly|intuitive|simple|fast|secure|scalable|quick)\b/i.test(text);
    const concrete = /\b(?:allows?|enables?|support(?:s)?|displays?|shows?|tracks?|saves?|sends?|uploads?|search(?:es)?|filters?|exports?|books?|schedules?|manages?|integrat(?:e|es)|connects?|parses?|extracts?|renders?|validates?|authenticat(?:e|es)|handles?|stores?|queries|generates?|answers?|publish(?:es)?)\b/i.test(text);
    const goalStatement = makeObject || needNoun;
    if (!listItemsToKeep.length && hasExplicitAction && !capability && !(qualityish && !concrete) && !goalStatement &&
        !isMeasurablePerformanceRequirement(text) && !hasNumericActionTrigger(text) &&
        !(moneyPattern.test(text) && /\b(?:budget|cost|price|quote|estimate|investment|fee)\b/i.test(text)) &&
        !/\b(?:budget|deadline|acceptance|source code|deliverable)\b/i.test(text)) {
      addRequirement(output, original, clause, 'functional', text, sourceRef,
        'An explicit functional action is stated in the source clause.',
        undefined, recurring ? { recurring } : undefined);
    }

    if (/\b(?:page|screen|homepage|home page|landing page|checkout page|contact page)\b/i.test(text) &&
        !listItemsToKeep.length) {
      addRequirement(output, original, clause, 'pages', text, sourceRef,
        'A page or screen is explicitly named in the source clause.');
    }

    /* ---- Module 1.1: named-role need, only when nothing else matched ----
       "Admins need inventory management" must not be missed just because the
       subject is a role instead of I/we. */
    const producedHere = output.some(r => r.evidence &&
      r.evidence.start >= clause.start && r.evidence.end <= clause.end);

    /* ---- Imperative request clause ----------------------------------
       Clients write "Add a blog for exercise articles.", not "the system must
       provide a blog". Before this rule such a clause produced nothing at all:
       `functional` needed an explicit action verb (must/should/needs to) and
       `pages` needed the word "page". Measured on the 520-request multilingual
       corpus, English feature recall was 64% and every "Also add …" scope clause
       was dropped, while Hindi and Kannada kept them. Only runs when the clause
       has not already yielded a requirement, so it cannot duplicate or override
       a commercial, exclusion or objective reading. */
    if (!producedHere) {
      const objectOf = (raw: string) => raw.trim().replace(/[\s,]+$/u, '');
      const imperative = text.match(
        /^\s*(?:please\s+|also\s+|kindly\s+|and\s+)?(?:add|include|provide|introduce|enable|support|allow)\s+(?:a|an|the|one|another|some)?\s*([^.;]{2,120})/iu,
      );
      const ownerNeed = text.match(
        /^\s*(?:we|i|you|they)\s+(?:also\s+)?(?:need|want|require|would like)\s+(?:a|an|the|one)?\s*([^.;]{3,120})/iu,
      );
      /* "The site needs a blog" — a third-person subject states the same need. */
      const subjectNeed = text.match(
        /^\s*(?:the|our|your|this|that)\s+(?:site|website|app|application|platform|system|tool|page|dashboard)\s+(?:also\s+)?(?:needs?|requires?|should have|must have|will have)\s+(?:a|an|the)?\s*([^.;]{3,120})/iu,
      );
      const requestObject = imperative?.[1] ?? ownerNeed?.[1] ?? subjectNeed?.[1];
      /* "we need a website" is the objective rule's job, not a feature. */
      const isDeliverableNoun = requestObject
        ? new RegExp(`^(?:${'website|app|platform|tool|system|dashboard|logo|design|automation|store|site|chatbot|assistant'})\\b`, 'iu').test(requestObject.trim())
        : false;
      if (requestObject && !isDeliverableNoun) {
        const object = objectOf(requestObject);
        const category: RequirementCategory = /\b(?:pages?|screens?|homepage|landing|checkout)\b/iu.test(object)
          ? 'pages' : 'features';
        addRequirement(output, original, clause, category, object || text, sourceRef,
          'An imperative request or stated need names a feature or page; the original clause is retained as evidence.');
      }
    }

    /* ---- uncertain supply / approval gate --------------------------------
       "The vendor might supply the stock spreadsheet; please ask us before
       importing anything." stated an uncommitted supplier and a sign-off gate
       and produced nothing at all, so the brief silently lost both. */
    if (!producedHere) {
      const uncertainSupply = text.match(
        /\b(?:the\s+|our\s+)?(?:vendor|supplier|client|agency|team|designer|developer|freelancer|partner)\s+(?:might|may|could|possibly|will|would|can)\s+(?:supply|provide|send|share|deliver|write|create|upload)\s+([^.;!?]{3,120})/i,
      );
      if (uncertainSupply) {
        addRequirement(output, original, clause, 'content', uncertainSupply[0], sourceRef,
          'A supplier is said to *might* provide this item; recorded as unconfirmed so it is not treated as an agreed commitment.',
          'unclear', { proposed: true });
      }
    }

    /* ---- proposed / deferred items ---------------------------------------
       "A loyalty scheme could be added later if sales justify it.", "A customer
       portal is planned for phase two", "Push notifications are a future idea":
       these are not commitments, but dropping them loses part of the brief. They
       are recorded with `proposed`/`deferred` so the reviewer sees them as open. */
    if (!producedHere && (hasProposedLanguage(text) || hasDeferredLanguage(text))) {
      const subject = text
        .replace(/^\s*(?:and|also|but|then)\s+/i, '')
        .replace(/[.;]+$/, '')
        .trim();
      addRequirement(output, original, clause, 'features', subject, sourceRef,
        hasDeferredLanguage(text)
          ? 'Stated as a later phase; recorded as deferred, not as current scope.'
          : 'Stated as a possibility; recorded as proposed, not as an agreed commitment.',
        hasUndecidedLanguage(text) ? 'unclear' : undefined);
    }

    if (!producedHere && hasApprovalLanguage(text)) {
      addRequirement(output, original, clause, 'constraints', text, sourceRef,
        'The client requires sign-off before this work happens; recorded as an approval-gated constraint.');
    }

    if (!producedHere && hasUndecidedLanguage(text)) {
      addRequirement(output, original, clause, 'constraints', text, sourceRef,
        'The client states that this is still undecided; recorded unconfirmed so it can be clarified rather than assumed.',
        'unclear');
    }

    if (!producedHere) {
      const ROLE = 'Administrators?|Admins?|Managers?|Users?|Customers?|Employees?|Students?|Teachers?|Developers?|Suppliers?|Clients?|Staff|Agents?|Operators?|Designers?|Writers?|Vendors?|Owners?|Supervisors?|Doctors?|Patients?|Accountants?|Directors?|Executives?|Receptionists?';
      const roleNeed = text.match(new RegExp(`\\b(${ROLE})\\s+(?:needs?|require|must have|wants?|are looking for)\\s+(.+)$`, 'i'));
      if (roleNeed) {
        addRequirement(output, original, clause, 'features', text, sourceRef,
          'A named role states a need; recorded as a feature requirement with the role as the responsible stakeholder.',
          undefined, { stakeholder: roleNeed[1] });
      }
    }
  };

  for (const clause of clausesOf(original)) {
    const text = clause.text;
    /* A limit phrase ("no more than ₹20,000") is a ceiling, not a negation. */
    const negative = NEGATION_PATTERN.test(text) && !isNonNegatingLimit(text);

    /* A fragment that only qualifies the previous sentence ("…, but not
       essential") marks the previous requirement optional instead of becoming an
       exclusion of the thing that was just requested. */
    if (BARE_OPTIONAL_TAIL.test(text.replace(/^[\s,]+/, ''))) {
      const previous = [...output].reverse().find(r => r.evidence && r.evidence.end <= clause.start + 1);
      if (previous) previous.optional = true;
      continue;
    }

    /* ---- budget / finance (Fix E) ---- */
    /* More than one figure can live in one clause: "We will pay ₹30,000 up
       front and ₹20,000 on delivery" and "Our budget is ₹60,000 including the
       ₹9,000 annual renewal". Only the first was captured before. */
    const moneyMatches = Array.from(text.matchAll(new RegExp(moneyPattern.source, 'gi'))).map(m => m[0]);
    const money = moneyMatches.length ? [moneyMatches[0]] : null;
    /* "Members pay ₹499 per month" is a commercial figure with a recurrence; it
       used to be dropped entirely because none of the budget cues matched. */
    const budgetCue = /\b(?:budget|spend|fee|investment|costs?|price|pricing|quote|estimate|payment terms?|pay|pays|paid|payments?|charge|charges|charging|subscribe|subscribers?|subscriptions?|membership|licence|license|retainer|renewal|income|revenue|funds?|has|have|holds?|allocated|set aside|earmarked|portion|share|cap|capped|ceiling|limit|keep|within|under)\b/i.test(text);
    /* A figure introduced by a ceiling word ("capped at ₹55,000", "under
       ₹80,000") is a budget statement even when no budget noun appears — the
       client said "site portion", not "budget". */
    const limitLed = money !== null && /^(?:maximum|max\.?|up to|no more than|not more than|at most|capped at|ceiling of|limit of|minimum|min\.?|at least|no less than|not less than|under|below|less than|within|not exceed|no greater than)\b/i.test(money[0]);
    const recurringHere = recurringNear(text, money?.[0]);
    /* Customer-side pricing only. "The project fee is $2,000 per month" is a
       recurring PROJECT cost and stays a budget requirement; "members pay ₹499
       per month" is revenue the client charges and is commercial. */
    const subscriptionHere = /\b(?:members?|users?|customers?|subscribers?|patients?|students?)\s+(?:pay|pays|are charged|subscribe)|\bsubscri\w+|\bper\s+(?:member|user|customer)\b|\bmembership\s+(?:fee|fees|price|cost|charges?)\b|\bmembership\b|\bpremium\s+access\b|\blicen[cs]e\s+(?:fee|cost|is)\b|\bservice\s+fee\b|\bmaintenance\s+fee\b/i.test(text);
    /* Money the client already holds ("we have ₹50,000 across marketing and
       development") is funds, not the build budget — recorded, and labelled as
       such so it is not compared with the website budget as a contradiction. */
    const heldFunds = /\b(?:we|i)\s+have\s+(?:about|around|roughly|approximately)?\s*(?:[$€£₹]|\d)/i.test(text) && /\b(?:across|in total|altogether|between|combined|for everything)\b/i.test(text);
    const strongCue = /\b(?:budget|spend|fee|investment)\b/i.test(text);
    const paymentTerm = text.match(paymentTermPattern);
    if (!isProductPricing(text) || subscriptionHere) {
      if (money && (budgetCue || limitLed)) {
        /* A recurring customer price is a commercial figure, not the build
           budget: "Members pay ₹499 per month" beside a ₹18,000 build budget. */
        /* A recurring *project* cost ("project fee", "retainer", "hosting
           cost") stays a budget requirement; only customer-side pricing moves to
           commercial. Recurrence alone is not revenue. */
        const budgetSideNoun = /\b(?:budget|fee|fees|cost|costs|retainer|charge|invoice|quote|estimate)\b/i.test(text);
        /* Customer-side revenue is commercial even when the wording says "fee";
           a project-side fee stays budget. */
        void budgetSideNoun;
        const category: RequirementCategory = subscriptionHere ? 'commercial' : 'budget';
        addRequirement(output, original, clause, category, money[0], sourceRef,
          subscriptionHere
            ? 'A recurring customer price or fee is stated; recorded as a commercial figure, never as the project budget.'
            : 'A monetary amount, range, limit, or recurring cost was found in a budget-related clause.',
          undefined, recurringHere ? { recurring: recurringHere.trim() } : undefined);
        for (const extra of moneyMatches.slice(1)) {
          const extraRecurring = /\b(?:per|each|every|a)\s+(?:month|year|week|quarter|day)|\bmonthly\b|\bannually\b|\bannual\b|\byearly\b/i.test(text);
          addRequirement(output, original, clause, extraRecurring ? 'commercial' : category, extra, sourceRef,
            extraRecurring
              ? 'An additional recurring figure is stated in the same clause; recorded as a commercial cost.'
              : 'An additional figure is stated in the same clause; recorded so the brief does not lose it.',
            undefined, extraRecurring ? { recurring: 'recurring' } : undefined);
        }
      } else if (heldFunds && money) {
        addRequirement(output, original, clause, 'budget', money[0], sourceRef,
          'Money the client already holds across several workstreams; recorded as funds available, not as the website build budget.');
      } else if (paymentTerm && (budgetCue || /\b(?:payment|terms?|upfront|deposit|net)\b/i.test(text))) {
        addRequirement(output, original, clause, 'budget', paymentTerm[0], sourceRef,
          'A payment term was found in the original clause and is treated as a commercial requirement.');
      } else if (strongCue && !money) {
        const bare = text.match(bareNumberPattern);
        if (bare) {
          addRequirement(output, original, clause, 'budget', bare[0], sourceRef,
            'A budget-related numeric limit was found in the original clause.');
        }
      }
    }

    /* ---- “<thing> only if <condition>” -----------------------------------
       The condition is not the request: the request is the thing in front of
       it. Dropping the head lost "Live chat only if the budget allows." whole. */
    const headConditional = text.match(/^\s*(.{3,70}?)\s+(?:only\s+)?(?:if|when|provided|assuming|once)\s+(.{3,90})$/i);
    if (headConditional && hasConditionalLanguage(text)
        && !/\b(?:budget|cost|price)\b/i.test(headConditional[1])
        && !output.some(r => r.evidence && r.evidence.start >= clause.start && r.evidence.end <= clause.end)) {
      addRequirement(output, original, clause, 'features', headConditional[1].trim(), sourceRef,
        'Stated conditionally; recorded as a conditional feature so the condition is visible and nothing is promised outright.');
    }

    /* ---- stated capacity / quantity --------------------------------------
       "The catalogue will hold 2,000 products" is a scope fact like any other,
       and dropping it hid a direct disagreement with "must support 500
       products". Recorded as the quantity phrase so it can be compared. */
    const quantity = text.match(/\b(?:holds?|supports?|carries|stores?|fits?|handles?|lists?|manages?|accepts?|serves?|allows?|processes|hosts?|holds up to)\s+((?:up to |at least )?\d[\d,]*\s+(?:products?|items?|records?|entries?|listings?|skus?|users?|customers?|orders?|images?|photos?|articles?|posts?|categories?|documents?|files?|events?|bookings?|rooms?|members?|tickets?|leads?|languages?|currencies?))\b/i);
    if (quantity) {
      addRequirement(output, original, clause, 'features', quantity[1], sourceRef,
        'A stated capacity or quantity was found in the original clause; recorded so it can be compared with the rest of the scope.');
    }

    /* ---- timeline (Fix B) ---- */
    const time = text.match(timelinePattern);
    /* Two deadlines in one sentence are two statements: "due 10 May 2027 and
       also due 10 May 2028" kept only the first date, so the contradiction was
       invisible. The extra dates are recorded individually. */
    if (time) {
      const seen = new Set([time[0].replace(/\s+/g, ' ').toLowerCase()]);
      for (const extra of text.matchAll(new RegExp(DATE, 'gi'))) {
        if (!time[0].toLowerCase().includes(extra[0].toLowerCase())) {
          const key = extra[0].replace(/\s+/g, ' ').toLowerCase();
          if (seen.has(key)) continue;
          seen.add(key);
          addRequirement(output, original, clause, 'timeline', extra[0], sourceRef,
            'A second date is stated in the same clause; recorded separately so two different deadlines stay visible as such.');
        }
      }
    }
    if (time) {
      const milestone = /\b(?:milestone|phase\s*\d|first (?:release|phase|delivery)|go[- ]live|version\s*\d|v\d)\b/i.test(text);
      addRequirement(output, original, clause, 'timeline', time[0], sourceRef,
        milestone
          ? 'A milestone date or phase marker was found in the original clause; it is preserved as written.'
          : 'A date, duration, or explicit deadline phrase was found in the original clause. Relative deadlines are preserved as written.',
        undefined, milestone ? { milestone: true } : undefined);
    }

    if (negative) {
      /* Fix (edge case 1 & 3): a negated clause is split at the negation.
         The positive head ("Use Vue," / "Create a website,") still yields
         positive requirements; only the tail is an exclusion. */
      const scopeIdx = negationScopeStart(text);
      const headRaw = scopeIdx > 0 ? text.slice(0, scopeIdx) : '';
      const headTrimmed = headRaw.trim();
      if (headTrimmed.length >= 4) {
        const start = clause.start + headRaw.indexOf(headTrimmed);
        processPositive({ text: headTrimmed, start, end: start + headTrimmed.length });
      }
      const tail = scopeIdx >= 0 ? text.slice(scopeIdx) : text;
      const tailStart = clause.start + (scopeIdx >= 0 ? scopeIdx : 0);
      const tailClause: Clause = { text: tail, start: tailStart, end: clause.end };

      /* Epistemic negation ("we have not decided", "not sure yet whether …")
         expresses uncertainty, not an exclusion. It used to be dropped on the
         floor, which lost the item entirely: "Hosting is not decided yet" left
         no trace in the brief and no question. It is now recorded unconfirmed so
         the clarification engine can ask about it. */
      if (EPISTEMIC_PATTERN.test(tail)) {
        addRequirement(output, original, clause, 'constraints', text, sourceRef,
          'The client has not decided this yet; recorded unconfirmed so it is clarified instead of assumed.',
          'unclear');
        continue;
      }

      /* "A testimonials slider is not essential, so do it only if time allows"
         and "Chat support would be a bonus, not a requirement": the negation is a
         judgement about how badly the head is wanted, not a ban on it. The head
         becomes an optional feature. */
      const qualityNegation = /^\s*(?:not\s+(?:essential|required|necessary|critical|a priority|a requirement|mandatory|important|needed|agreed|approved|signed off|confirmed)|optional)\b/i.test(tail);
      if (qualityNegation && headTrimmed.length >= 4) {
        const noun = headTrimmed
          .replace(/\b(?:would be|is|are|was|were)\s*$/i, '')
          .replace(/[\s,]+$/, '')
          .trim();
        if (noun.length >= 3) {
          addRequirement(output, original, clause, 'features', noun, sourceRef,
            'Stated as desirable rather than required; kept as an optional feature so it is neither lost nor treated as a commitment.');
        }
        continue;
      }

      /* "… would be nice, but not essential": the tail qualifies the head, it
         does not forbid it. The head requirement becomes optional. */
      if (BARE_OPTIONAL_TAIL.test(tail.replace(/^[\s,]+/, ''))) {
        const headRequirement = [...output].reverse().find(r => r.evidence && r.evidence.start >= clause.start);
        if (headRequirement) {
          headRequirement.optional = true;
          headRequirement.explanation = 'Stated as desirable rather than required ("not essential"); kept as an optional item, not as an exclusion.';
        }
        continue;
      }

      /* Fix D: exclusions — the rejected tail becomes a constraint and each
         rejected technology in the tail is listed individually. */
      addRequirement(output, original, tailClause, 'constraints', tail, sourceRef,
        'Negation or exclusion is preserved as a constraint; it is not converted into a positive requirement.',
        undefined, { excluded: true });
      for (const match of tail.matchAll(technologyPattern)) {
        addRequirement(output, original, tailClause, 'constraints', `${match[0]} (excluded)`, sourceRef,
          'A rejected technology is recorded as an exclusion, not as an approved technology.',
          undefined, { excluded: true });
      }
      continue; /* no further positive categories from the negated tail */
    }

    processPositive(clause);
  }

  /* Dedupe (Module 1.9): exact keys, same-category normalized repeats, and
     cross-category duplicates inside the {features, pages, functional} trio.
     The objective may legitimately quote the same clause as a functional or
     nonfunctional requirement (goal vs. quality/action facets), so those
     pairs are intentionally kept. */
  const unique = new Map<string, Requirement>();
  const seenNormalized = new Set<string>();
  const TRIO: RequirementCategory[] = ['features', 'pages', 'functional'];
  const trioSeen = new Map<string, RequirementCategory>();
  const result: Requirement[] = [];
  for (const item of output) {
    const exact = item.category + '|' + item.text.toLowerCase() + '|' + (item.evidence?.start ?? -1);
    if (unique.has(exact)) continue;
    unique.set(exact, item);
    const norm = item.text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (norm) {
      const normKey = item.category + '|' + norm;
      if (seenNormalized.has(normKey)) continue;
      seenNormalized.add(normKey);
      if (TRIO.includes(item.category)) {
        const existing = trioSeen.get(norm);
        if (existing && existing !== item.category) continue;
        trioSeen.set(norm, item.category);
      }
    }
    result.push(item);
  }
  return result;
}
