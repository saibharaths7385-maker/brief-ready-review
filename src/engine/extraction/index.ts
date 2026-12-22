import type { Requirement, RequirementCategory, RequirementStatus } from '../../types';
import { classifyRequirementStatus, hasConditionalLanguage, hasOptionalLanguage } from '../classification';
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
const NEGATION_PATTERN = /\b(?:not|never|no|without|excluding|exclude|no need for|must not|do not|don't|cannot|can't|instead of|rather than|rather)\b/i;

function addRequirement(
  output: Requirement[],
  original: string,
  clause: Clause,
  category: RequirementCategory,
  text: string,
  sourceRef: string,
  explanation: string,
  statusOverride?: RequirementStatus
): void {
  const evidence = makeEvidence(original, clause.start, clause.end, sourceRef);
  if (!evidence) return;
  const cleanText = text.trim().replace(/[.;,]+$/, '').trim();
  if (!cleanText) return;
  const key = category + '|' + cleanText.toLowerCase() + '|' + clause.start;
  if (output.some(item => item.id === key)) return;
  const status = statusOverride ?? classifyRequirementStatus(category, cleanText);
  const requirement: Requirement = {
    id: makeId('req'),
    text: cleanText,
    category,
    status,
    evidence,
    explanation,
    optional: hasOptionalLanguage(clause.text),
    conditional: hasConditionalLanguage(clause.text),
    source: 'client'
  };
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
    .filter(s => s.length > 1 && s.split(/\s+/).length <= 16);
  return items;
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
  `|(?:${MONTHS})\\s+\\d{1,2}(?:st|nd|rd|th)?(?:\\s+\\d{4})?` +
  `|${WEEKDAYS}` +
  `|end of [a-z]+` +
  `|next [a-z]+)`;
const timelinePattern = new RegExp(
  '\\b(?:by|before|until|till|on|within|in|deadline(?:\\s+is)?|due(?:\\s+by)?|launch(?:\\s+by)?|deliver(?:\\s+by)?|finish(?:\\s+by)?|complete(?:\\s+by)?|ready(?:\\s+by)?)' +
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
const LIMIT_PREFIX = String.raw`(?:(?:maximum|max\.?|up to|no more than|at most|capped at|minimum|min\.?|at least|no less than|between)\s+)?`;
const AMOUNT_UNIT = String.raw`(?:${CUR_SYMBOL}\s*${NUM}(?:\s*(?:k|K|m|M|thousand|million))?|${CUR_ALNUM}\s*${NUM}|${NUM}\s*${CUR_ALNUM})`;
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

/** Epistemic markers express *undecidedness*, not exclusion and not confirmation. */
const EPISTEMIC_PATTERN = /\b(?:not decided|not sure|undecided|no idea|haven't decided|hasn't decided|not known|yet to decide|unclear)\b/i;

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
    if (objectiveVerb || makeObject || needNoun) {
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

    if (/\b(?:target audience|target users|intended for|used by|for (?:[\w-]+\s+){0,2}(?:students|teachers|customers|clients|employees|patients|designers|developers|small businesses|startups|restaurant guests|parents|children|admins|administrators))\b/i.test(text)) {
      addRequirement(output, original, clause, 'audience', text, sourceRef,
        'The source identifies an audience or user group.');
    }

    if (/\b(?:iOS|Android|web browser|desktop|mobile web|cross[- ]platform|platform:)\b/i.test(text)) {
      addRequirement(output, original, clause, 'platform', text, sourceRef,
        'The source names a platform or device target.');
    }

    if (/\b(?:acceptance criteria\b|acceptance\s*:|done when\b|considered complete when\b|must pass\b|success criteria\b)/i.test(text)) {
      addRequirement(output, original, clause, 'acceptance', text, sourceRef,
        'The source describes completion or acceptance criteria.');
    }

    if (/\b(?:deliverables?|deliver\b|source files?|source code|wireframes?|mockups?|figma files?|logo files?|handover|print[- ]ready|pdf files?)\b/i.test(text)) {
      addRequirement(output, original, clause, 'deliverables', text, sourceRef,
        'A deliverable or handover item is named in the source.');
    }

    if (/\b(?:content|copy|text|photos?|images?|content ownership|provide the content|write the copy)\b/i.test(text)) {
      addRequirement(output, original, clause, 'content', text, sourceRef,
        'Content, copy, media, or content ownership is mentioned.');
    }

    if (/\b(?:integrat(?:e|ion|ions)|connect to|API|webhook|Stripe|Shopify|CRM|payment gateway)\b/i.test(text)) {
      addRequirement(output, original, clause, 'integrations', text, sourceRef,
        'An external system, API, or integration is named.');
    }

    if (/\b(?:modern|professional|attractive|beautiful|minimal|brand|visual style|design reference|look and feel)\b/i.test(text)) {
      addRequirement(output, original, clause, 'design', text, sourceRef,
        'A design preference is stated; qualitative design terms may remain unclear.');
    }

    if (/\b(?:secure|security|fast|quick|performance|scalable|accessible|accessibility|responsive|reliable|user[- ]friendly|simple|intuitive|easy to use|available 24\/7)\b/i.test(text)) {
      addRequirement(output, original, clause, 'nonfunctional', text, sourceRef,
        'A quality attribute is mentioned; vague quality words are not treated as measurable specifications.');
    }

    const listItems = splitFeatureList(text);
    for (const item of listItems) {
      const category: RequirementCategory = /\b(?:pages?|screens?|homepage|landing|checkout)\b/i.test(item)
        ? 'pages' : 'features';
      addRequirement(output, original, clause, category, item, sourceRef,
        'Extracted from an explicit feature/page list; the full original clause is retained as evidence.');
    }

    const hasExplicitAction = /\b(?:must|should|needs? to|has to|allows?|enables?|supports?|displays?|shows?|tracks?|saves?|sends?|uploads?|search(?:es)?|filters?|exports?|books?|schedules?|manages?)\b/i.test(text);
    const qualityish = /\b(?:professional|modern|attractive|beautiful|minimal|stylish|look and feel|visual|easy|affordable|user[- ]friendly|intuitive|simple|fast|secure|scalable|quick)\b/i.test(text);
    const concrete = /\b(?:allows?|enables?|support(?:s)?|displays?|shows?|tracks?|saves?|sends?|uploads?|search(?:es)?|filters?|exports?|books?|schedules?|manages?|integrat(?:e|es)|connects?|parses?|extracts?|renders?|validates?|authenticat(?:e|es)|handles?|stores?|queries|generates?|answers?|publish(?:es)?)\b/i.test(text);
    const goalStatement = makeObject || needNoun;
    if (!listItems.length && hasExplicitAction && !(qualityish && !concrete) && !goalStatement &&
        !/\b(?:budget|deadline|acceptance|source code|deliverable)\b/i.test(text)) {
      addRequirement(output, original, clause, 'functional', text, sourceRef,
        'An explicit functional action is stated in the source clause.');
    }

    if (/\b(?:page|screen|homepage|home page|landing page|checkout page|contact page)\b/i.test(text) &&
        !listItems.length) {
      addRequirement(output, original, clause, 'pages', text, sourceRef,
        'A page or screen is explicitly named in the source clause.');
    }
  };

  for (const clause of clausesOf(original)) {
    const text = clause.text;
    const negative = NEGATION_PATTERN.test(text);

    /* ---- budget / finance (Fix E) ---- */
    const money = text.match(moneyPattern);
    const budgetCue = /\b(?:budget|spend|fee|investment|costs?|price|pricing|quote|estimate|payment terms?)\b/i.test(text);
    const strongCue = /\b(?:budget|spend|fee|investment)\b/i.test(text);
    const paymentTerm = text.match(paymentTermPattern);
    if (!isProductPricing(text)) {
      if (money && budgetCue) {
        addRequirement(output, original, clause, 'budget', money[0], sourceRef,
          'A monetary amount, range, limit, or recurring cost was found in a budget-related clause.');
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

    /* ---- timeline (Fix B) ---- */
    const time = text.match(timelinePattern);
    if (time) {
      addRequirement(output, original, clause, 'timeline', time[0], sourceRef,
        'A date, duration, or explicit deadline phrase was found in the original clause. Relative deadlines are preserved as written.');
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

      /* Epistemic negation ("we have not decided") expresses uncertainty, not
         an exclusion; uncertainty belongs in missing information. */
      if (EPISTEMIC_PATTERN.test(tail)) continue;

      /* Fix D: exclusions — the rejected tail becomes a constraint and each
         rejected technology in the tail is listed individually. */
      addRequirement(output, original, tailClause, 'constraints', tail, sourceRef,
        'Negation or exclusion is preserved as a constraint; it is not converted into a positive requirement.');
      for (const match of tail.matchAll(technologyPattern)) {
        addRequirement(output, original, tailClause, 'constraints', `${match[0]} (excluded)`, sourceRef,
          'A rejected technology is recorded as an exclusion, not as an approved technology.');
      }
      continue; /* no further positive categories from the negated tail */
    }

    processPositive(clause);
  }

  const unique = new Map<string, Requirement>();
  for (const item of output) {
    const key = item.category + '|' + item.text.toLowerCase() + '|' + (item.evidence?.start ?? -1);
    if (!unique.has(key)) unique.set(key, item);
  }
  return [...unique.values()];
}
