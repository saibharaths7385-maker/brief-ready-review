import type {
  ConflictCertainty, ConflictRecord, ConflictSeverity, ConflictType,
  Requirement, RequirementDisposition, Responsibility,
} from '../../types';
import { isEvidenceValid } from '../evidence';
import { statementRequirements } from './statements';
import {
  NormalizedRequirement, NormalizedResponsibility, NumericConstraint, contentHash, contentTokens,
  normalizeRequirement, normalizeResponsibility, tokenOverlap,
} from './normalize';

/* ═══════════ Requirement Conflict Intelligence.
 *  Deterministic detection with explicit false-positive prevention:
 *  optional/proposed/deferred are skipped, unmatched entities are skipped,
 *  different currencies/units/dates/stakeholders/phases are skipped,
 *  conditional-vs-conditional pairs with differing conditions are skipped,
 *  and uncertain comparisons are never reported as `confirmed`. ═══════════ */

/* Dispositions that may take part in a conflict. optional / deferred /
 * proposed are excluded by design (false-positive rule). */
const ELIGIBLE: ReadonlyArray<RequirementDisposition> = [
  'mandatory', 'conditional', 'excluded', 'undecided',
];

const SEVERITY_BY_TYPE: Record<ConflictType, ConflictSeverity> = {
  contradiction: 'high',
  numeric: 'high',
  budget: 'high',
  technology: 'high',
  inclusion: 'high',
  timeline: 'medium',
  'business-rule': 'medium',
};

function certaintyOf(a: NormalizedRequirement, b: NormalizedRequirement): ConflictCertainty | null {
  // Different stakeholders own different scopes — not a conflict (rule A).
  if (a.stakeholder && b.stakeholder && a.stakeholder !== b.stakeholder) return null;
  // Different project phases — not a conflict.
  if (a.phase && b.phase && a.phase !== b.phase) return null;
  // Conditional requirements: only compare when conditions match; a
  // conditional-vs-unconditional pair is merely potential; differing
  // conditions are never classified (rules C and I).
  const aCond = Boolean(a.condition);
  const bCond = Boolean(b.condition);
  if (aCond && bCond) {
    if (a.condition !== b.condition) return null;
    return 'confirmed';
  }
  if (aCond || bCond) return 'potential';
  if (a.category === 'timeline' && b.category === 'timeline') {
    const intent = (value: string) => {
      if (/\b(?:final\s+)?deadline|due date\b/i.test(value)) return 'deadline';
      if (/\b(?:deliver(?:y)?|handover|dispatch)\b/i.test(value)) return 'delivery';
      if (/\b(?:launch|go[- ]live|release|publish)\b/i.test(value)) return 'launch';
      if (/\b(?:complete|completion|finish)\b/i.test(value)) return 'completion';
      return undefined;
    };
    const aIntent = intent(`${a.context ?? ''} ${a.text}`);
    const bIntent = intent(`${b.context ?? ''} ${b.text}`);
    if (aIntent && bIntent && aIntent !== bIntent) return 'potential';
    const deliveryWindow = /\b(?:deliver(?:y)?|within|in)\b[^.!?]{0,40}\b\d+\s*(?:days?|weeks?|months?)\b/i;
    const finalDeadline = /\b(?:final\s+)?deadline\b/i;
    if ((deliveryWindow.test(`${a.context ?? ''} ${a.text}`) && finalDeadline.test(`${b.context ?? ''} ${b.text}`))
        || (deliveryWindow.test(`${b.context ?? ''} ${b.text}`) && finalDeadline.test(`${a.context ?? ''} ${a.text}`))) {
      return 'potential';
    }
  }
  // Alternatives (undecided) can never be confirmed conflicts.
  if (a.disposition === 'undecided' || b.disposition === 'undecided') {
    return 'needs-clarification';
  }
  return 'confirmed';
}

function severityFor(type: ConflictType, certainty: ConflictCertainty): ConflictSeverity {
  const base = SEVERITY_BY_TYPE[type];
  if (certainty === 'confirmed') return base;
  if (certainty === 'potential') return base === 'high' ? 'medium' : 'low';
  return 'low';
}

function pairEligible(a: NormalizedRequirement, b: NormalizedRequirement): boolean {
  if (!ELIGIBLE.includes(a.disposition) || !ELIGIBLE.includes(b.disposition)) return false;
  // Same text twice is duplication, not conflict.
  if (a.text.trim() === b.text.trim()) return false;
  return true;
}

/** Fixed entity keys match exactly; `budget:*` is the scoped family (see
 *  normalize.moneyScope) so a total-funds figure never contradicts a website
 *  cap, and a monthly licence never contradicts a one-off build budget. */
function isFixedEntity(entity: string): boolean {
  return entity === 'budget' || entity.startsWith('budget:') || entity === 'deadline'
    || entity.startsWith('business:') || entity === 'page-count';
}

function sameEntity(a: NormalizedRequirement, b: NormalizedRequirement): boolean {
  // Business rules compare the same action and subject; a shared noun is
  // not an obligation. Never fall back to token containment for one side
  // of a recognized business rule (e.g. "Patients" vs patient data storage).
  if (a.entity.startsWith('business:') || b.entity.startsWith('business:')) {
    return a.entity === b.entity;
  }
  const aFixed = isFixedEntity(a.entity) || TECH_LIKE.has(a.entity);
  const bFixed = isFixedEntity(b.entity) || TECH_LIKE.has(b.entity);
  if (a.category === b.category) {
    // Fixed entities (budget / deadline / page-count / named technology) match
    // exactly; free-text requirements match on content-token overlap (≥ 0.5).
    if (aFixed || bFixed) return a.entity === b.entity;
    return tokenOverlap(a.tokens, b.tokens) >= 0.5;
  }
  // Cross-category pairs only for the same named technology, or when the
  // content overlap is overwhelming (≥ 0.75).
  if (aFixed && bFixed) return a.entity === b.entity;
  return tokenOverlap(a.tokens, b.tokens) >= 0.75;
}

const TECH_LIKE = new Set([
  'react', 'vue', 'angular', 'svelte', 'nextjs', 'shopify', 'wordpress',
  'woocommerce', 'magento', 'wix', 'webflow', 'flutter', 'reactnative',
  'swift', 'kotlin', 'python', 'node', 'rails', 'php', 'laravel', 'stripe',
  'paypal', 'razorpay', 'graphql', 'rest', 'mysql', 'postgres', 'mongodb',
]);

function incompatibleNumbers(
  a: NormalizedRequirement, b: NormalizedRequirement,
): boolean {
  for (const x of a.numbers) {
    for (const y of b.numbers) {
      if (x.unit !== y.unit) continue; // different units never conflict
      if (x.currency && y.currency && x.currency !== y.currency) continue;
      if (x.kind === 'exact' && y.kind === 'exact' && x.value !== y.value) return true;
      if (x.kind === 'exact' && y.kind === 'max' && x.value > y.value) return true;
      if (x.kind === 'max' && y.kind === 'exact' && y.value > x.value) return true;
      if (x.kind === 'exact' && y.kind === 'min' && x.value < y.value) return true;
      if (x.kind === 'min' && y.kind === 'exact' && y.value < x.value) return true;
      if (x.kind === 'min' && y.kind === 'max' && x.value > y.value) return true;
      // equal exact values, compatible ranges → no conflict
    }
  }
  return false;
}

function incompatibleDates(a: NormalizedRequirement, b: NormalizedRequirement): boolean {
  if (!a.dates.length || !b.dates.length) return false;
  for (const x of a.dates) {
    for (const y of b.dates) {
      if (x.iso && y.iso) {
        if (x.iso !== y.iso) return true;
      } else if (x.month && y.month) {
        // Yearless dates: compare month/day; differing → conflict.
        if (x.month !== y.month || x.day !== y.day) return true;
      }
    }
  }
  return false;
}

function oppositePolarity(a: NormalizedRequirement, b: NormalizedRequirement): boolean {
  return a.polarity !== b.polarity;
}

function typeFor(
  a: NormalizedRequirement, b: NormalizedRequirement,
  signals: { numbers: boolean; dates: boolean },
): ConflictType {
  if (a.entity === 'business:appointment-registration') return 'contradiction';
  if (a.category === 'budget') return 'budget';
  if (a.category === 'timeline' || signals.dates) return 'timeline';
  // A figure mismatch outside budget/timeline is a numeric conflict
  // (e.g. "maximum 3 pages" vs "exactly 5 pages").
  if (signals.numbers) return 'numeric';
  if (TECH_LIKE.has(a.entity) && TECH_LIKE.has(b.entity)) return 'technology';
  if (a.category === 'pages') return 'numeric';
  if (['features', 'functional', 'content', 'design', 'integrations', 'deliverables'].includes(a.category)) {
    return 'inclusion';
  }
  return 'contradiction';
}

function sideOf(n: NormalizedRequirement, sourceText?: string) {
  const evidence = n.evidence && (!sourceText || isEvidenceValid(sourceText, n.evidence))
    ? n.evidence : undefined;
  return { requirementId: n.id, text: n.requirement.text, evidence };
}

function bindEvidenceToSource(requirement: Requirement, sourceText: string): Requirement {
  if (isEvidenceValid(sourceText, requirement.evidence)) return requirement;
  const quote = requirement.text.trim().replace(/[.!?;\u0964]+$/u, '');
  if (!quote) return { ...requirement, evidence: undefined };
  const start = sourceText.indexOf(quote);
  if (start < 0) return { ...requirement, evidence: undefined };
  return {
    ...requirement,
    evidence: { quote, start, end: start + quote.length, sourceRef: requirement.evidence?.sourceRef ?? 'request' },
  };
}

function explain(
  type: ConflictType,
  a: NormalizedRequirement, b: NormalizedRequirement,
): string {
  const qa = `“${a.text}”`;
  const qb = `“${b.text}”`;
  switch (type) {
    case 'budget':
      return `The request states ${qa} and also ${qb}. Both describe the budget as it stands, and only one figure can be approved.`;
    case 'timeline':
      return `The request states ${qa} and also ${qb}. Both set expectations about timing, and they do not point to the same date.`;
    case 'technology':
      return `The request states ${qa} and also ${qb}. The two statements cannot both be implemented as written.`;
    case 'inclusion':
      return `The request states ${qa} and also ${qb}. One includes the item and the other excludes it, so the delivered scope is ambiguous.`;
    case 'numeric':
      return `The request states ${qa} and also ${qb}. The two figures for ${a.entity} do not agree.`;
    case 'business-rule':
      return `The request assigns “${a.text}” and “${b.text}” to different owners for the same action.`;
    default:
      return `The request states ${qa} and also ${qb}. The two statements cannot hold at the same time as written.`;
  }
}

function impactOf(type: ConflictType): string {
  switch (type) {
    case 'budget': return 'Cost planning and approvals cannot be finalised until one figure stands.';
    case 'timeline': return 'Scheduling and commitments cannot be agreed while two timelines stand.';
    case 'technology': return 'Architecture, estimates and staffing depend on a single confirmed choice.';
    case 'inclusion': return 'Acceptance depends on whether the item is part of the delivered scope; the team cannot verify completion as written.';
    case 'numeric': return 'Sizing, estimation and acceptance checks depend on one agreed figure.';
    case 'business-rule': return 'Accountability for the action is ambiguous, so handoffs and reviews can be missed.';
    default: return 'The team cannot verify which statement the work must satisfy.';
  }
}

function questionFor(
  type: ConflictType,
  a?: NormalizedRequirement,
  b?: NormalizedRequirement,
): string {
  if (a?.entity === 'business:appointment-registration') {
    return 'Must patients register before booking appointments, or may they book without creating an account?';
  }
  if (a?.entity.startsWith('business:data-storage:')) {
    return 'Should this data be retained by the application, or is all data storage prohibited?';
  }
  if (!a || !b) {
    return type === 'business-rule'
      ? 'Who is the single accountable owner for this action?'
      : 'Which of the two statements should the team treat as the requirement?';
  }
  const budgetA = a.numbers[0];
  const budgetB = b.numbers[0];
  switch (type) {
    case 'budget':
      if (budgetA && budgetB) {
        return `Which budget figure is approved: ${budgetA.kind} ${budgetA.value} ${budgetA.unit} or ${budgetB.kind} ${budgetB.value} ${budgetB.unit}?`;
      }
      return 'Which budget statement should the team treat as approved?';
    case 'timeline':
      return 'Which date should the team commit to?';
    case 'technology':
      return `Which technology should the implementation use: ${a.entity} as stated in one requirement, or the other direction stated in the second?`;
    case 'inclusion':
      return 'Should this item be part of the delivered scope — included or excluded?';
    case 'numeric':
      return `Which figure for ${a.entity} should the team plan around?`;
    case 'business-rule':
      return 'Who is the single accountable owner for this action?';
    default:
      return 'Which of the two statements should the team treat as the requirement?';
  }
}

function makeId(type: ConflictType, a: NormalizedRequirement, b: NormalizedRequirement): string {
  const texts = [a.text.trim(), b.text.trim()].sort();
  return `conf-${contentHash(`${type}|${texts[0]}|${texts[1]}`)}`;
}


/**
 * Two statements about the same fixed figure family that name different
 * numbers. "Budget for the project is 40,000." beside "Our maximum budget for
 * the project is 90,000." is one fact stated two ways — an exact value and a
 * ceiling that is larger cannot both be the approved number — yet the plain
 * comparison rules accepted it as compatible.
 */
function disagreeingFixedFigures(a: NormalizedRequirement, b: NormalizedRequirement): boolean {
  const approx = /\b(?:around|about|roughly|approximately|approx\.?|circa|near)\b/i;
  const settle = (n: NormalizedRequirement) => n.numbers.filter(x => x.kind === 'exact');
  const left = settle(a);
  const right = settle(b);
  if (left.length !== 1 || right.length !== 1) return false;
  if (approx.test(a.text) || approx.test(b.text)) return false;
  /* A stated window ("between ₹20,000 and ₹45,000") is a range, not a second
     exact figure, so a figure inside it is compatible. */
  const rangeLike = /\b(?:between|from|range|or so)\b|\d[\d,]*\s*(?:to|through|–|—|-)\s*[₹$€£\d]/i;
  if (rangeLike.test(a.text) || rangeLike.test(b.text)) return false;
  const x = left[0];
  const y = right[0];
  if (x.unit !== y.unit) return false;
  if (x.currency && y.currency && x.currency !== y.currency) return false;
  /* Two *stated* amounts on the same fixed entity cannot both hold. A ceiling
     beside a smaller figure is compatible by design (a maximum of ₹45,000 and a
     planned ₹20,000 are the same plan), so only exact-versus-exact disagrees. */
  return x.value !== y.value;
}

/**
 * Two different ceilings (or two different floors) on the same measure.
 *
 * Time windows are exempt: "within 4 weeks" and "within 6 weeks" describe one
 * schedule, and they were the canonical false positive of this rule.
 */
function disagreeingLimits(a: NormalizedRequirement, b: NormalizedRequirement): boolean {
  if (a.category === 'timeline' || b.category === 'timeline') return false;
  if (a.entity === 'deadline' || b.entity === 'deadline') return false;
  if (a.dates.length && b.dates.length) return false;
  const timeUnit = /^(?:seconds?|minutes?|hours?|days?|weeks?|months?|years?)$/i;
  for (const x of a.numbers) {
    for (const y of b.numbers) {
      if (x.unit !== y.unit) continue;
      if (x.currency || y.currency) continue;
      if (timeUnit.test(x.unit)) continue;
      if (x.value === y.value) continue;
      if (x.kind === 'max' && y.kind === 'max') return true;
      if (x.kind === 'min' && y.kind === 'min') return true;
    }
  }
  return false;
}

/** Same figures on both sides — a restatement, never a contradiction. */
function identicalFigures(a: NormalizedRequirement, b: NormalizedRequirement): boolean {
  if (!a.numbers.length || !b.numbers.length) return false;
  const key = (n: NumericConstraint) => `${n.value}|${n.unit}`;
  const left = new Set(a.numbers.map(key));
  return b.numbers.every(n => left.has(key(n)));
}


/**
 * A stated window and a figure inside it agree: "The budget is between ₹20,000
 * and ₹45,000." beside "The budget is ₹45,000." is one plan, not a clash.
 */
function insideStatedRange(a: NormalizedRequirement, b: NormalizedRequirement): boolean {
  const rangeText = /\b(?:between|from|range|or so)\b|\d[\d,]*\s*(?:to|through|–|—|-)\s*[₹$€£\d]/i;
  const check = (range: NormalizedRequirement, other: NormalizedRequirement) => {
    if (!rangeText.test(range.text)) return false;
    let lows = range.numbers.filter(n => n.kind === 'min').map(n => n.value);
    let highs = range.numbers.filter(n => n.kind === 'max').map(n => n.value);
    /* A half-stated window ("between ₹20,000…") that extraction or statement
       splitting cut short: the surviving figure is still one bound of it. */
    if (!lows.length && !highs.length && range.numbers.length === 1) lows = [range.numbers[0].value];
    if (!lows.length && !highs.length) return false;
    const lo = lows.length ? Math.min(...lows) : -Infinity;
    const hi = highs.length ? Math.max(...highs) : Infinity;
    const values = other.numbers.map(n => n.value);
    return values.length > 0 && values.every(v => v >= lo && v <= hi);
  };
  return check(a, b) || check(b, a);
}

function classifyPair(
  a: NormalizedRequirement, b: NormalizedRequirement, sourceText?: string,
): ConflictRecord | null {
  if (!a.evidence || !b.evidence) return null;
  if (sourceText && (!isEvidenceValid(sourceText, a.evidence) || !isEvidenceValid(sourceText, b.evidence))) return null;
  if (!pairEligible(a, b)) return null;
  if (!sameEntity(a, b)) return null;

  if (insideStatedRange(a, b)) return null;
  let opposite = oppositePolarity(a, b);
  let numbers = incompatibleNumbers(a, b);
  const dates = a.category === 'timeline' && incompatibleDates(a, b);
  const fixedFamily = isFixedEntity(a.entity) || isFixedEntity(b.entity);
  if (!numbers && fixedFamily && disagreeingFixedFigures(a, b)) numbers = true;
  if (!numbers && !fixedFamily && disagreeingLimits(a, b)) numbers = true;
  /* A negation that repeats the very same figure (“do not confuse that with the
     ₹25,000 budget”) clarifies the record; it is not a competing statement. */
  if (opposite && identicalFigures(a, b)) opposite = false;
  if (!opposite && !numbers && !dates) return null;

  const certainty = certaintyOf(a, b);
  if (certainty === null) return null;

  const type = typeFor(a, b, { numbers, dates });
  const severity = severityFor(type, certainty);
  return {
    id: makeId(type, a, b),
    type,
    severity,
    certainty,
    first: sideOf(a, sourceText),
    second: sideOf(b, sourceText),
    explanation: explain(type, a, b),
    impact: impactOf(type),
    question: questionFor(type, a, b),
    status: 'open',
    history: [],
    detectedAt: new Date().toISOString(),
  };
}

function responsibilityPair(
  a: NormalizedResponsibility, b: NormalizedResponsibility, sourceText?: string,
): ConflictRecord | null {
  if (a.id === b.id) return null;
  if (!a.evidence || !b.evidence) return null;
  if (sourceText && (!isEvidenceValid(sourceText, a.evidence) || !isEvidenceValid(sourceText, b.evidence))) return null;
  // Only explicitly confirmed obligations with a named owner qualify.
  if (a.status !== 'confirmed' || b.status !== 'confirmed') return null;
  if (!a.owner || !b.owner || a.owner === b.owner) return null;
  const overlap = tokenOverlap(a.taskTokens, b.taskTokens);
  if (overlap < 0.5) return null;
  const texts = [a.text.trim(), b.text.trim()].sort();
  const id = `conf-${contentHash(`business-rule|${texts[0]}|${texts[1]}`)}`;
  const certainty: ConflictCertainty = 'confirmed';
  const sideA = {
    requirementId: `responsibility:${a.id}`,
    text: `${a.text} — ${a.responsibility.owner}`,
    evidence: a.evidence && (!sourceText || isEvidenceValid(sourceText, a.evidence)) ? a.evidence : undefined,
  };
  const sideB = {
    requirementId: `responsibility:${b.id}`,
    text: `${b.text} — ${b.responsibility.owner}`,
    evidence: b.evidence && (!sourceText || isEvidenceValid(sourceText, b.evidence)) ? b.evidence : undefined,
  };
  return {
    id,
    type: 'business-rule',
    severity: severityFor('business-rule', certainty),
    certainty,
    first: sideA,
    second: sideB,
    explanation: `The request requires “${a.text}” to be owned by ${a.responsibility.owner} and “${b.text}” to be owned by ${b.responsibility.owner}. The same action is assigned to two different owners.`,
    impact: impactOf('business-rule'),
    question: questionFor('business-rule'),
    status: 'open',
    history: [],
    detectedAt: new Date().toISOString(),
  };
}

/**
 * Detect conflicts deterministically. Same inputs → same outputs (ids are
 * content hashes, ordering is sorted). `sourceText` is unused by detection
 * itself but kept in the signature so callers pass the analysed message.
 */
export function detectConflicts(
  requirements: Requirement[],
  responsibilities: Responsibility[] = [],
  sourceText?: string,
): ConflictRecord[] {
  const found = new Map<string, ConflictRecord>();
  const add = (rec: ConflictRecord | null) => {
    if (rec && !found.has(rec.id)) found.set(rec.id, rec);
  };

  /* Extracted requirements plus signal-bearing statements from the raw
   * message (the extractor keeps one requirement per category, so the second
   * figure of a contradiction lives in the text itself). */
  const sourceRequirements = sourceText
    ? requirements.map(requirement => bindEvidenceToSource(requirement, sourceText))
    : requirements;
  const statements = sourceText ? statementRequirements(sourceText, sourceRequirements) : [];

  /* The sentence a requirement came from carries the qualifiers that turn a
     printed figure into a limit (“the maximum budget is ₹45,000”). Numbers are
     therefore parsed against that sentence, never against the bare phrase. */
  const sentenceAround = (start: number, end: number): string | undefined => {
    if (!sourceText) return undefined;
    let from = start;
    while (from > 0 && !/[.!?;\u0964\n]/.test(sourceText[from - 1])) from -= 1;
    let to = end;
    while (to < sourceText.length && !/[.!?;\u0964\n]/.test(sourceText[to])) to += 1;
    const sentence = sourceText.slice(from, to).trim();
    return sentence || undefined;
  };
  const contextOf = (req: Requirement): string | undefined => {
    const evidence = req.evidence;
    if (!sourceText || !evidence || !isEvidenceValid(sourceText, evidence)) return undefined;
    return sentenceAround(evidence.start, evidence.end);
  };
  const norms = [...sourceRequirements, ...statements]
    .map((req) => normalizeRequirement(req, contextOf(req)));
  const eligible = norms.filter((n) => ELIGIBLE.includes(n.disposition));
  const statementIds = new Set(statements.map((st) => st.id));

  // Group within category for candidate generation (avoids all-pairs scans).
  const byCategory = new Map<string, NormalizedRequirement[]>();
  for (const n of eligible) {
    const list = byCategory.get(n.category) ?? [];
    list.push(n);
    byCategory.set(n.category, list);
  }
  for (const [, group] of byCategory) {
    for (let i = 0; i < group.length; i += 1) {
      for (let j = i + 1; j < group.length; j += 1) {
        add(classifyPair(group[i], group[j], sourceText));
      }
    }
  }

  // Named-technology pairs may sit in different categories
  // (e.g. platform vs integrations) — compare by technology entity.
  const byTech = new Map<string, NormalizedRequirement[]>();
  for (const n of eligible) {
    if (TECH_LIKE.has(n.entity)) {
      const list = byTech.get(n.entity) ?? [];
      list.push(n);
      byTech.set(n.entity, list);
    }
  }
  for (const [, group] of byTech) {
    for (let i = 0; i < group.length; i += 1) {
      for (let j = i + 1; j < group.length; j += 1) {
        add(classifyPair(group[i], group[j], sourceText));
      }
    }
  }

  // Statement ↔ everything pass: statements may contradict requirements in a
  // different category (e.g. a raw budget sentence vs the extracted figure).
  const statementNorms = eligible.filter((n) => statementIds.has(n.id));
  const otherNorms = eligible.filter((n) => !statementIds.has(n.id));
  for (const st of statementNorms) {
    for (const other of otherNorms) {
      add(classifyPair(st, other, sourceText));
    }
  }

  // Opposite-polarity pairs extraction filed under DIFFERENT categories —
  // e.g. a Hindi payment sentence kept as commercial while its negated twin
  // landed in features. sameEntity still demands ≥ 0.75 token overlap (or
  // the same named technology), so unrelated requirements never pair.
  for (let i = 0; i < eligible.length; i += 1) {
    for (let j = i + 1; j < eligible.length; j += 1) {
      const a = eligible[i];
      const b = eligible[j];
      if (a.category === b.category) continue;
      if (a.polarity === b.polarity) continue;
      add(classifyPair(a, b, sourceText));
    }
  }

  // Business-rule / responsibility conflicts.
  const normsR = responsibilities.map(normalizeResponsibility);
  for (let i = 0; i < normsR.length; i += 1) {
    for (let j = i + 1; j < normsR.length; j += 1) {
      add(responsibilityPair(normsR[i], normsR[j], sourceText));
    }
  }

  const severityRank: Record<ConflictSeverity, number> = { high: 0, medium: 1, low: 2 };
  const sorted = Array.from(found.values()).sort((a, b) => {
    if (severityRank[a.severity] !== severityRank[b.severity]) {
      return severityRank[a.severity] - severityRank[b.severity];
    }
    if (a.type !== b.type) return a.type.localeCompare(b.type);
    return a.id.localeCompare(b.id);
  });
  /* One logical contradiction = one record. Extraction can emit the same
     contradiction twice (e.g. “must not use React” plus “React (excluded)”);
     a duplicate repeats the same two sides under the same type. */
  const kept: ConflictRecord[] = [];
  for (const rec of sorted) {
    const duplicate = kept.some((prev) => {
      if (prev.type !== rec.type) return false;
      const side = (x: { text: string }) => contentTokens(x.text);
      const sameOrder =
        tokenOverlap(side(prev.first), side(rec.first)) >= 0.8 &&
        tokenOverlap(side(prev.second), side(rec.second)) >= 0.8;
      const crossed =
        tokenOverlap(side(prev.first), side(rec.second)) >= 0.8 &&
        tokenOverlap(side(prev.second), side(rec.first)) >= 0.8;
      return sameOrder || crossed;
    });
    if (!duplicate) kept.push(rec);
  }
  return kept;
}

/**
 * Merge newly detected conflicts with the project's existing records so
 * review states (acknowledged / resolved / dismissed) and notes survive
 * re-analysis. Records no longer present are dropped; genuinely new ones
 * are added as `open`.
 */
export function mergeConflictRecords(
  existing: ConflictRecord[] | undefined,
  detected: ConflictRecord[],
): ConflictRecord[] {
  const byId = new Map<string, ConflictRecord>();
  for (const rec of detected) byId.set(rec.id, rec);
  const kept: ConflictRecord[] = [];
  for (const old of existing ?? []) {
    const match = byId.get(old.id);
    if (match) {
      // Preserve the human review state on the fresh detection.
      kept.push({
        ...match,
        status: old.status,
        note: old.note,
        resolution: old.resolution,
        history: old.history,
        detectedAt: old.detectedAt,
      });
      byId.delete(old.id);
    }
  }
  const added = Array.from(byId.values());
  const severityRank: Record<ConflictSeverity, number> = { high: 0, medium: 1, low: 2 };
  return [...kept, ...added].sort((a, b) => {
    if (severityRank[a.severity] !== severityRank[b.severity]) {
      return severityRank[a.severity] - severityRank[b.severity];
    }
    if (a.type !== b.type) return a.type.localeCompare(b.type);
    return a.id.localeCompare(b.id);
  });
}
