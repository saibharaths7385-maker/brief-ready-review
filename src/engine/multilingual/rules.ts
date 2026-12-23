/**
 * Shared rule engine for non-English extraction (Hindi, Kannada).
 *
 * Design principles:
 *  - Only stated facts are extracted — every requirement carries an EXACT
 *    quotation with UTF-16 offsets into the original text (never a paraphrase).
 *  - Language data lives in per-language tables (hi.ts / kn.ts); classification
 *    logic lives here once, so behaviour stays consistent across languages.
 *  - Currency amounts, numbers, dates and technical identifiers are copied
 *    verbatim from the source — never converted or translated.
 *  - Nothing is invented: clauses that match no rule are dropped, not guessed.
 */
import type {
  Ambiguity, Requirement, RequirementCategory, RequirementStatus,
  Responsibility, Stakeholder
} from '../../types';
import { makeEvidence } from '../evidence';
import { makeId } from '../../utils/id';

export interface LocaleRules {
  code: 'hi' | 'kn';
  label: string;
  /** Role/stakeholder names as they appear in this language. */
  roles: string[];
  /** Markers that state a need/requirement (चाहिए / ಬೇಕು …). */
  need: RegExp;
  /** Verbs that express a stated responsibility (करते हैं / ನಿರ್ವಹಿಸುತ್ತಾರೆ …). */
  responsibilityVerbs: RegExp;
  /** Ability/permission markers (कर सकते हैं / ಮಾಡಬಹುದು …). */
  permissionVerbs: RegExp;
  /** Budget/commercial words. */
  /** Payment-method statements (COD, gateways, recurring fees) → commercial. */
  paymentWords: RegExp;
  budgetWords: RegExp;
  /** “hosting included in the budget” style — commercial, never a feature. */
  hostingInBudget: RegExp;
  /** Amount patterns: ₹40,000 · 40,000 रुपये · 2,50,000 ರೂ … */
  amount: RegExp;
  /** Date patterns (numeric + day-month-year with local month names). */
  dates: RegExp[];
  /** Relative time windows (दो हफ्तों में / ಎರಡು ವಾರಗಳಲ್ಲಿ …). */
  relativeTime: RegExp;
  /** Month names, lowercased, for date composition. */
  months: string[];
  /** Object → category mapping (लॉगिन → features, पेज → pages …). */
  objects: Array<{ re: RegExp; category: RequirementCategory }>;
  /** “this is for X” audience statements. */
  audience: RegExp;
  /** Constraint words (केवल / सीमित …). */
  constraints: RegExp;
  /** Negation — the clause excludes something. */
  negation: RegExp;
  /** Vague adjectives → status unclear + clarification question. */
  vague: Array<{ re: RegExp; phrase: string }>;
  /** Epistemic hedge → status unclear (शायद / ಬಹುಶಃ …). */
  epistemic: RegExp;
  optional: RegExp;
  conditional: RegExp;
  approval: RegExp;
  operational: RegExp;
  recurring: RegExp;
  deferred: RegExp;
  proposed: RegExp;
  deliverables: RegExp;
  acceptance: RegExp;
  design: RegExp;
  content: RegExp;
  /** Page/screen words. */
  pages: RegExp;
  /** Platform words. */
  platform: RegExp;
  /** Commercial/payment words (COD, refunds …). */
  commercial: RegExp;
  /** English technical terms preserved inside this language's text. */
  technology: RegExp;
  /** Intro that precedes an include-list ("जिसमें …" / "ಅದರಲ್ಲಿ …"). */
  listIntro: RegExp;
}

export interface LocalExtraction {
  requirements: Requirement[];
  ambiguities: Ambiguity[];
  responsibilities: Responsibility[];
  stakeholders: Stakeholder[];
}

interface Clause { text: string; start: number; end: number; }

/** Split a line into clauses on danda/period/semicolon while keeping offsets. */
export function splitClauses(line: string, lineStart: number): Clause[] {
  const out: Clause[] = [];
  let start = 0;
  const push = (end: number) => {
    if (end <= start) return;
    const raw = line.slice(start, end);
    const left = raw.search(/\S/);
    if (left >= 0) {
      const right = raw.search(/\s*$/);
      const relStart = start + left;
      const relEnd = start + Math.max(left + 1, right);
      out.push({ text: line.slice(relStart, relEnd), start: lineStart + relStart, end: lineStart + relEnd });
    }
    start = end;
  };
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '।' || ch === '॥' || ch === '!' || ch === '?' || ch === ';' || ch === ',') {
      /* commas stay inside clauses (lists); only hard terminators split */
      if (ch === ',') continue;
      push(i + 1);
    } else if (ch === '.' && (i + 1 >= line.length || /\s/.test(line[i + 1]))) {
      push(i + 1);
    }
  }
  push(line.length);
  return out;
}

/** Split an include-list tail into individual feature items. */
function splitListTail(tail: string): string[] {
  const cleaned = tail
    .replace(/[।!?;.\s]+$/i, '')
    .replace(/\s*(?:होने चाहिए|होना चाहिए|चाहिए|होना है|शामिल(?: होने चाहिए)?|इरबेकु|ಇರಬೇಕು|ಹೊಂದಿರಬೇಕು|ಇರಬೇಕಾಗಿದೆ)\s*$/i, '')
    .trim();
  if (!cleaned) return [];
  return cleaned
    .split(/\s*,\s*|\s+और\s+|\s+ಮತ್ತು\s+|\s+and\s+/i)
    .map(x => x.trim().replace(/^(?:औರ|ಮತ್ತು|and)\s+/i, '').replace(/[।!?;,]+$/, '').trim())
    .filter(x => x.length > 1 && x.split(/\s+/).length <= 16)
    .filter(x => !/नहीं|इल्लಿ|इಲ್ಲ|बिना|ಬಿಟ್ಟು/i.test(x));
}

const CATEGORY_EXPLANATION: Record<string, string> = {
  objective: 'Objective stated directly in the source request.',
  features: 'Feature requirement quoted verbatim from the source request.',
  pages: 'Page/screen named in the source request.',
  functional: 'Functional behaviour stated in the source request.',
  nonfunctional: 'Non-functional threshold stated in the source request.',
  budget: 'Budget/commercial amount quoted exactly as written (currency preserved).',
  timeline: 'Date or delivery window quoted exactly as written.',
  audience: 'Target audience stated in the source request.',
  deliverables: 'Deliverable named in the source request.',
  design: 'Design expectation quoted from the source request.',
  content: 'Content responsibility or requirement quoted from the source request.',
  constraints: 'Constraint quoted from the source request.',
  acceptance: 'Acceptance condition quoted from the source request.',
  commercial: 'Commercial/payment term quoted from the source request.',
  platform: 'Platform requirement quoted from the source request.',
  technology: 'Technology named in the source request.',
  integrations: 'Integration named in the source request.',
  responsibility: 'Stated responsibility quoted from the source request.'
};

function categoryFor(text: string, rules: LocaleRules): RequirementCategory | undefined {
  if (rules.pages.test(text)) return 'pages';
  if (rules.budgetWords.test(text) && rules.amount.test(text)) return 'budget';
  if (rules.commercial.test(text)) return 'commercial';
  /* Acceptance is more specific than delivery — check it first so
     "final delivery after approval" is an acceptance condition. */
  if (rules.acceptance.test(text)) return 'acceptance';
  if (rules.deliverables.test(text)) return 'deliverables';
  if (rules.design.test(text)) return 'design';
  if (rules.content.test(text)) return 'content';
  if (rules.platform.test(text)) return 'platform';
  if (rules.audience.test(text)) return 'audience';
  if (rules.objects.some(o => o.re.test(text))) {
    const hit = rules.objects.find(o => o.re.test(text));
    if (hit) return hit.category;
  }
  return undefined;
}

function statusFor(text: string, rules: LocaleRules): RequirementStatus {
  if (rules.epistemic.test(text)) return 'unclear';
  if (rules.vague.some(v => v.re.test(text))) return 'unclear';
  return 'confirmed';
}

export interface Emit {
  requirement(partial: {
    text: string; category: RequirementCategory; clauseStart: number; clauseEnd: number;
    status?: RequirementStatus; stakeholder?: string; excluded?: boolean;
    deferred?: boolean; proposed?: boolean; optional?: boolean;
    conditional?: boolean; conditionKind?: 'approval' | 'operational';
    recurring?: string; milestone?: boolean;
  }): void;
  ambiguity(phrase: string, start: number, end: number): void;
  responsibility(task: string, owner: string, start: number, end: number): void;
  stakeholder(name: string, permission?: string, start?: number, end?: number): void;
}

/**
 * Classify one clause. Only stated facts are emitted; unmatched clauses are
 * dropped so the analysis is never padded with guesses.
 */
export function classifyClause(
  clause: Clause,
  rules: LocaleRules,
  original: string,
  emit: Emit,
  seen: { objective: boolean }
): void {
  const text = clause.text;
  if (!text.trim()) return;


  const flags = clauseFlags(text, rules);
  const extra = {
    ...(flags.deferred ? { deferred: true as const } : {}),
    ...(flags.proposed ? { proposed: true as const } : {}),
    ...(flags.optional ? { optional: true as const } : {}),
    ...(flags.conditional ? { conditional: true as const, conditionKind: flags.conditionKind } : {}),
    ...(flags.recurring ? { recurring: flags.recurring } : {})
  };

  /* ── 1. Negation → excluded constraint (never a feature) ─────────── */
  if (rules.negation.test(text)) {
    const category = categoryFor(text, rules) ?? 'constraints';
    emit.requirement({
      text, category, clauseStart: clause.start, clauseEnd: clause.end,
      status: 'confirmed', excluded: true
, ...extra
    });
    return;
  }

  /* ── 1b. Payment methods are commercial terms, never features ───── */
  if (rules.paymentWords.test(text)) {
    emit.requirement({
      text, category: 'commercial', clauseStart: clause.start, clauseEnd: clause.end,
      status: statusFor(text, rules), ...extra
    });
    return;
  }

  /* ── 2. Budget / commercial (amounts preserved verbatim) ─────────── */
  if (rules.hostingInBudget.test(text)) {
    emit.requirement({
      text, category: 'commercial', clauseStart: clause.start, clauseEnd: clause.end,
      status: statusFor(text, rules)
, ...extra
    });
    return;
  }
  if (rules.budgetWords.test(text)) {
    const category: RequirementCategory = rules.amount.test(text) ? 'budget' : 'commercial';
    emit.requirement({
      text, category, clauseStart: clause.start, clauseEnd: clause.end,
      status: statusFor(text, rules)
, ...extra
    });
    return;
  }

  /* ── 3. Dates / delivery windows ─────────────────────────────────── */
  const hasDate = rules.dates.some(d => d.test(text)) || rules.relativeTime.test(text);
  if (hasDate) {
    emit.requirement({
      text, category: 'timeline', clauseStart: clause.start, clauseEnd: clause.end,
      status: statusFor(text, rules)
, ...extra
    });
    return;
  }

  /* ── 3c. Explicit constraints (केवल / ಕೇವಲ …) ────────────────────── */
  if (rules.constraints.test(text) && !rules.need.test(text)) {
    emit.requirement({
      text, category: 'constraints', clauseStart: clause.start, clauseEnd: clause.end,
      status: statusFor(text, rules), ...extra
    });
    return;
  }

  /* ── 4. Roles: need → requirement; verbs → responsibility; ability → permission */
  const role = rules.roles.find(r => text.includes(r));
  if (role) {
    if (rules.need.test(text)) {
      /* Role-need statements are requirements — never audience notes. */
      const cat0 = categoryFor(text, rules);
      const category = cat0 && cat0 !== 'audience' ? cat0 : 'features';
      emit.requirement({
        text, category, clauseStart: clause.start, clauseEnd: clause.end,
        status: statusFor(text, rules), stakeholder: role
, ...extra
      });
      emit.stakeholder(role, undefined, clause.start, clause.end);
      return;
    }
    if (rules.responsibilityVerbs.test(text)) {
      emit.responsibility(text.replace(/^[\s,]+/, ''), role, clause.start, clause.end);
      emit.stakeholder(role, undefined, clause.start, clause.end);
      return;
    }
    if (rules.permissionVerbs.test(text)) {
      emit.stakeholder(role, text.trim(), clause.start, clause.end);
      return;
    }
    /* Role named with an object but no need/verb: record the requirement with
       the role as stakeholder only when the clause still states something concrete. */
    const category = categoryFor(text, rules);
    if (category && rules.need.test(text)) {
      emit.requirement({
        text, category, clauseStart: clause.start, clauseEnd: clause.end,
        status: statusFor(text, rules), stakeholder: role
, ...extra
      });
      emit.stakeholder(role, undefined, clause.start, clause.end);
      return;
    }
  }

  /* ── 5. Audience ─────────────────────────────────────────────────── */
  if (rules.audience.test(text)) {
    emit.requirement({
      text, category: 'audience', clauseStart: clause.start, clauseEnd: clause.end,
      status: statusFor(text, rules)
, ...extra
    });
    return;
  }

  /* ── 5b. Include-list: head states the goal, items become features ── */
  const intro = text.match(rules.listIntro);
  if (intro && intro.index !== undefined) {
    const tail = text.slice(intro.index + intro[0].length);
    const items = splitListTail(tail);
    if (items.length >= 2) {
      if (!seen.objective && rules.need.test(text)) {
        seen.objective = true;
        emit.requirement({
          text, category: 'objective', clauseStart: clause.start, clauseEnd: clause.end,
          status: statusFor(text, rules)
        });
      }
      for (const item of items) {
        const rel = text.indexOf(item);
        if (rel < 0) continue;
        const itemCat = categoryFor(item, rules) ?? 'features';
        emit.requirement({
          text: item, category: itemCat,
          clauseStart: clause.start + rel, clauseEnd: clause.start + rel + item.length,
          status: statusFor(item, rules)
        });
      }
      return;
    }
  }

  /* ── 6. Object/keyword-driven categories ─────────────────────────── */
  const category = categoryFor(text, rules);
  if (category && (rules.need.test(text) || rules.objects.some(o => o.re.test(text)))) {
    emit.requirement({
      text, category, clauseStart: clause.start, clauseEnd: clause.end,
      status: statusFor(text, rules)
, ...extra
    });
  } else if (!category && rules.need.test(text) && !seen.objective) {
    /* ── 7. Objective fallback: first unclassified stated need ─────── */
    seen.objective = true;
    emit.requirement({
      text, category: 'objective', clauseStart: clause.start, clauseEnd: clause.end,
      status: statusFor(text, rules)
, ...extra
    });
  } else if (!category && !rules.need.test(text) && rules.design.test(text)) {
    emit.requirement({
      text, category: 'design', clauseStart: clause.start, clauseEnd: clause.end,
      status: statusFor(text, rules)
, ...extra
    });
  }

  /* ── 8. Vague language → ambiguity + unclear status ──────────────── */
  for (const v of rules.vague) {
    const m = text.match(v.re);
    if (m && m.index !== undefined) {
      emit.ambiguity(v.phrase, clause.start + m.index, clause.start + m.index + m[0].length);
      break;
    }
  }

  /* ── 9. Modifiers on whatever was emitted for this clause ──────────
     (handled by the caller through flags collected here) */
  return;
}

/** Flags a clause carries, applied by the caller to the emitted requirement. */
export function clauseFlags(text: string, rules: LocaleRules) {
  return {
    deferred: rules.deferred.test(text),
    proposed: rules.proposed.test(text),
    optional: rules.optional.test(text),
    conditional: rules.conditional.test(text) || rules.approval.test(text) || rules.operational.test(text),
    conditionKind: rules.approval.test(text) ? 'approval' as const
      : rules.operational.test(text) ? 'operational' as const : undefined,
    recurring: firstMatchText(text, rules.recurring),
    milestone: false
  };
}

function firstMatchText(text: string, re: RegExp): string | undefined {
  const m = text.match(re);
  return m ? m[0] : undefined;
}

/** Build a requirement from a clause with exact evidence into `original`. */
export function makeLocalRequirement(
  original: string,
  clauseStart: number,
  clauseEnd: number,
  text: string,
  category: RequirementCategory,
  status: RequirementStatus,
  sourceRef: string,
  extra: Partial<Requirement> = {}
): Requirement | undefined {
  const evidence = makeEvidence(original, clauseStart, clauseEnd, sourceRef);
  if (!evidence) return undefined;
  const clean = text.trim().replace(/[.;,।]+$/, '').trim();
  if (!clean) return undefined;
  return {
    id: makeId('req'),
    text: clean,
    category,
    status,
    evidence,
    explanation: CATEGORY_EXPLANATION[category] ?? 'Quoted exactly from the source request.',
    optional: false,
    conditional: false,
    source: 'client',
    ...extra
  };
}
