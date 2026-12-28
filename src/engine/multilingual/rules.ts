/**
 * Shared rule engine for non-English extraction
 * (Hindi, Kannada, Marathi, Telugu, Tamil, Malayalam).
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
import { hasNumericActionTrigger, isMeasurablePerformanceRequirement, isNonNegatingLimit } from '../classification';
import { makeId } from '../../utils/id';

export interface LocaleRules {
  code: 'hi' | 'kn' | 'mr' | 'te' | 'ta' | 'ml' | 'bn' | 'gu' | 'ar' | 'es' | 'fr' | 'de';
  label: string;
  /** Role/stakeholder names as they appear in this language. */
  roles: string[];
  /** Markers that state a need/requirement (चाहिए / ಬೇಕು …). */
  need: RegExp;
  /**
   * Imperative request verbs — "add", "include", "çekirdek" equivalents
   * (जोड़ें / ಸೇರಿಸಿ / أضف / añadir …). A clause built around one of these is a
   * feature request even when it carries no need marker, which is how clients
   * actually write ("Add a blog for exercise articles."). Optional: a table that
   * omits it behaves exactly as before.
   */
  addVerb?: RegExp;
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
  /** Explicit objective wording (उद्देश्य / ಉದ್ದೇಶ …) — checked before categories. */
  objective?: RegExp;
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
      /* German, Spanish and Portuguese write ordinals as “15. März 2027”: a
         full stop after 1–2 digits that is followed by a month name is part of
         the date, not the end of the sentence. Splitting there used to cut
         “Die Frist ist der 15” away from its month, which left the deadline
         unparseable and hid the contradiction. */
      const ordinalDate = /^\d{1,2}\.\s+\p{L}/u.test(line.slice(Math.max(0, i - 2), i + 4))
        && /^\s*\p{L}/u.test(line.slice(i + 1))
        && isMonthPrefix(line.slice(i + 1).trimStart().slice(0, 12));
      if (ordinalDate) continue;
      push(i + 1);
    }
  }
  push(line.length);
  return out;
}

/** True when the text starts with a month name (any supported language). */
function isMonthPrefix(text: string): boolean {
  const head = text.toLowerCase();
  return MONTH_HEADS.some(month => head.startsWith(month));
}

/** Month names of the thirteen supported languages, for ordinal-date splitting. */
const MONTH_HEADS = [
  'januar', 'january', 'jan', 'februar', 'february', 'feb', 'märz', 'maerz', 'march', 'mar',
  'april', 'apr', 'mai', 'may', 'juni', 'june', 'jun', 'juli', 'july', 'jul', 'august', 'aug',
  'september', 'sep', 'oktober', 'october', 'oct', 'november', 'nov', 'dezember', 'december', 'dec',
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre',
  'setiembre', 'octubre', 'noviembre', 'diciembre',
  'janvier', 'février', 'fevrier', 'mars', 'avril', 'juin', 'juillet', 'août', 'aout',
  'septembre', 'octobre', 'novembre', 'décembre', 'decembre',
  'जनवरी', 'फ़रवरी', 'फरवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर',
  'जानेवारी', 'फेब्रुवारी', 'ऑगस्ट', 'ऑक्टोबर', 'नोव्हेंबर', 'डिसेंबर',
  'ಜನವರಿ', 'ಫೆಬ್ರವರಿ', 'ಮಾರ್ಚ್', 'ಏಪ್ರಿಲ್', 'ಮೇ', 'ಜೂನ್', 'ಜುಲೈ', 'ಆಗಸ್ಟ್', 'ಸೆಪ್ಟೆಂಬರ್', 'ಅಕ್ಟೋಬರ್', 'ನವೆಂಬರ್', 'ಡಿಸೆಂಬರ್',
  'జనవరి', 'ఫిబ్రవరి', 'మార్చి', 'ఏప్రిల్', 'జూన్', 'జూలై', 'ఆగస్టు', 'సెప్టెంబర్', 'అక్టోబర్', 'నవంబర్', 'డిసెంబర్',
  'ஜனவரி', 'பிப்ரவரி', 'மார்ச்', 'ஏப்ரல்', 'ஜூன்', 'ஜூலை', 'ஆகஸ்ட்', 'செப்டம்பர்', 'அக்டோபர்', 'நவம்பர்', 'டிசம்பர்',
  'ജനുവരി', 'ഫെബ്രുവരി', 'മാർച്ച്', 'ഏപ്രിൽ', 'ജൂൺ', 'ജൂലൈ', 'ഓഗസ്റ്റ്', 'സെപ്റ്റംബർ', 'ഒക്ടോബർ', 'നവംബർ', 'ഡിസംബർ',
  'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর',
  'જાન્યુઆરી', 'ફેબ્રુઆરી', 'માર્ચ', 'એપ્રિલ', 'જૂન', 'જુલાઈ', 'ઓગસ્ટ', 'સપ્ટેમ્બર', 'ઓક્ટોબર', 'નવેમ્બર', 'ડિસેમ્બર',
  'يناير', 'فبراير', 'مارس', 'أبريل', 'إبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
];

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

/**
 * Numeric fields in Arabic, Devanagari, Bengali, Gujarati, Tamil, Telugu,
 * Kannada and Malayalam are written with their own digit shapes. Amount, date
 * and duration patterns are written with ASCII digits, so a same-length,
 * digit-only copy of the text is used for matching. Evidence always keeps the
 * ORIGINAL characters — nothing is normalised in the stored quote or offsets.
 */
const DIGIT_BLOCKS: Array<[number, number]> = [
  [0x0660, 10], [0x06f0, 10], [0x0966, 10], [0x09e6, 10], [0x0a66, 10],
  [0x0ae6, 10], [0x0be6, 10], [0x0c66, 10], [0x0ce6, 10], [0x0d66, 10],
];
const DIGIT_RE = new RegExp(
  '[' + DIGIT_BLOCKS.map(([base]) => `${String.fromCharCode(base)}-${String.fromCharCode(base + 9)}`).join('') + ']',
  'g',
);
export function asciiDigits(text: string): string {
  return text.replace(DIGIT_RE, (ch) => {
    const code = ch.codePointAt(0)!;
    const block = DIGIT_BLOCKS.find(([base]) => code >= base && code <= base + 9);
    return block ? String(code - block[0]) : ch;
  });
}

/**
 * Category named by the object table alone — used for the head of an include
 * list, where the *thing* being asked for matters more than a stray page word:
 * "Die Seite braucht ein Kontaktformular mit …" is a contact-form feature, not
 * a page, even though the sentence names the site.
 */
function objectCategoryFor(text: string, rules: LocaleRules): RequirementCategory | undefined {
  for (const object of rules.objects) {
    if (object.re.test(text)) return object.category;
  }
  return undefined;
}

function categoryFor(text: string, rules: LocaleRules, num = asciiDigits(text)): RequirementCategory | undefined {
  if (isMeasurablePerformanceRequirement(text)) return 'nonfunctional';
  if (hasNumericActionTrigger(text)) return 'functional';
  if (rules.pages.test(text)) return 'pages';
  if (rules.budgetWords.test(text) && rules.amount.test(num)) return 'budget';
  if (rules.commercial.test(text)) return 'commercial';
  /* Acceptance is more specific than delivery — check it first so
     "final delivery after approval" is an acceptance condition. */
  if (rules.acceptance.test(text)) return 'acceptance';
  if (rules.deliverables.test(text)) return 'deliverables';
  if (rules.design.test(text)) return 'design';
  if (rules.content.test(text)) return 'content';
  /* A named technology is more specific than a generic platform word: without
     this order "the website must use React" was filed as a platform note. It is
     only consulted here so that OTP/WhatsApp clauses still reach the object
     rules below. */
  if (rules.platform.test(text)) return rules.technology.test(text) ? 'technology' : 'platform';
  if (rules.objects.some(o => o.re.test(text))) {
    const hit = rules.objects.find(o => o.re.test(text));
    if (hit) return hit.category;
  }
  if (rules.audience.test(text)) return 'audience';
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
  /** Same clause with native digits mapped to ASCII, for numeric patterns only. */
  const num = asciiDigits(text);


  const flags = clauseFlags(text, rules);
  /** "Add/include X" — an imperative feature request (see LocaleRules.addVerb). */
  const addRequest = rules.addVerb?.test(text) ?? false;
  const extra = {
    ...(flags.deferred ? { deferred: true as const } : {}),
    ...(flags.proposed ? { proposed: true as const } : {}),
    ...(flags.optional ? { optional: true as const } : {}),
    ...(flags.conditional ? { conditional: true as const, conditionKind: flags.conditionKind } : {}),
    ...(flags.recurring ? { recurring: flags.recurring } : {})
  };

  const technologySegments = text.split(/,\s*|;\s*|\b(?:but|however|लेकिन|मगर|ಆದರೆ|ಆದರೂ)\b/iu);
  const technologyPattern = new RegExp(
    rules.technology.source,
    rules.technology.flags.includes('g') ? rules.technology.flags : `${rules.technology.flags}g`,
  );
  const technologyMentions = technologySegments.flatMap(segment =>
    Array.from(segment.matchAll(technologyPattern), match => ({ segment, name: match[0] })),
  );
  if (technologyMentions.length > 1 && rules.negation.test(text)) {
    let searchFrom = 0;
    for (const segment of technologySegments) {
      const start = text.indexOf(segment, searchFrom);
      if (start < 0) continue;
      searchFrom = start + segment.length;
      const excluded = rules.negation.test(segment) && !isNonNegatingLimit(segment);
      for (const match of segment.matchAll(technologyPattern)) {
        emit.requirement({
          text: match[0], category: 'technology', clauseStart: clause.start + start,
          clauseEnd: clause.start + start + segment.length, status: statusFor(segment, rules), excluded,
        });
      }
    }
    return;
  }

  if (rules.audience.test(text) && !addRequest) {
    emit.requirement({
      text, category: 'audience', clauseStart: clause.start, clauseEnd: clause.end,
      status: statusFor(text, rules), ...extra
    });
  }

  /* ── 1. Negation → excluded constraint (never a feature) ─────────── */
  if (rules.negation.test(text) && !isNonNegatingLimit(text)) {
    /* The exclusion is carried by `excluded`, not by the category: a ruled-out
       capability keeps the category of the thing it names (a payment is a
       commercial item, a chat is a feature) so that reports can say *what* was
       ruled out. Consumers filter on `excluded`, and the negation-leak metric
       below asserts that no unmarked requirement carries excluded wording. */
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

  const costInclusion = text.match(/(?:\b(?:including|inclusive of|covering|plus)\s+(?:the\s+)?(hosting|domain(?: name)?|maintenance|support|tax(?:es)?)\b|(hosting|domain(?: name)?|maintenance|support|tax(?:es)?|होस्टिंग|डोमेन|ನಿರ್ವಹಣೆ|ಹೋಸ್ಟಿಂಗ್)\s*(?:सहित|शामिल|ಒಳಗೊಂಡು|ಸೇರಿದ))/i);
  if (costInclusion && rules.budgetWords.test(text) && rules.amount.test(num)) {
    const item = costInclusion[1] ?? costInclusion[2];
    if (item) {
      emit.requirement({
        text: item, category: 'commercial', clauseStart: clause.start, clauseEnd: clause.end,
        status: statusFor(text, rules), ...extra
      });
    }
  }

  /* ── 2. Budget / commercial (amounts preserved verbatim) ─────────── */
  if (rules.hostingInBudget.test(text)) {
    emit.requirement({
      text, category: 'commercial', clauseStart: clause.start, clauseEnd: clause.end,
      status: statusFor(text, rules)
, ...extra
    });
    if (!rules.budgetWords.test(text) || !rules.amount.test(num)) return;
  }
  if (rules.budgetWords.test(text)) {
    const category: RequirementCategory = rules.amount.test(num) ? 'budget' : 'commercial';
    emit.requirement({
      text, category, clauseStart: clause.start, clauseEnd: clause.end,
      status: statusFor(text, rules)
, ...extra
    });
    return;
  }

  /* ── 3. Dates / delivery windows ─────────────────────────────────── */
  const hasDate = rules.dates.some(d => d.test(num)) || rules.relativeTime.test(num);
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

  /* ── 3d. Explicit objective wording wins over roles and keyword categories ── */
  if (rules.objective && !seen.objective && rules.objective.test(text) && !rules.negation.test(text)) {
    seen.objective = true;
    emit.requirement({
      text, category: 'objective', clauseStart: clause.start, clauseEnd: clause.end,
      status: statusFor(text, rules)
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

  /* ── 5b. Include-list: head states the goal, items become features ── */
  const intro = text.match(rules.listIntro);
  if (intro && intro.index !== undefined) {
    const tail = text.slice(intro.index + intro[0].length);
    const items = splitListTail(tail);
    if (items.length >= 2) {
      /* The head of an include-list states the thing itself — "El sitio requiere
         un formulario de contacto con nombre, teléfono y mensaje". Emitting only
         the items lost the object the client asked for (measured: the contact
         form was missing in en/es/fr/de and the blog in every language). The head
         is emitted only when the table recognises a category inside it, so a bare
         goal sentence is not duplicated as a feature. */
      const head = text.slice(0, intro.index).trim();
      const headCategory = head.length >= 8
        ? (objectCategoryFor(head, rules) ?? categoryFor(head, rules))
        : undefined;
      if (headCategory && headCategory !== 'objective') {
        emit.requirement({
          text: head, category: headCategory,
          clauseStart: clause.start, clauseEnd: clause.start + head.length,
          status: statusFor(head, rules), ...extra
        });
      }
      /* A sentence that names a thing *and* lists its parts is a feature request;
         filing it as the project objective as well duplicated the head
         requirement ("El sitio requiere un formulario de contacto…"). The
         objective is only taken from a list clause when no head was emitted. */
      if (!seen.objective && !headCategory && rules.need.test(text)) {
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
  const rawCategory = categoryFor(text, rules);
  /* An imperative request ("add a blog …") filed as `content` or `audience` is
     still a requested capability: the content/audience reading describes the
     purpose of the clause, not what the client asked for. Measured: the blog
     clause in bn was filed as content, and in gu as an audience note. */
  const category: RequirementCategory | undefined = addRequest && (rawCategory === 'content' || rawCategory === 'audience')
    ? 'features'
    : rawCategory;
  if (category && (rules.need.test(text) || addRequest || rules.objects.some(o => o.re.test(text)) ||
      hasNumericActionTrigger(text) || isMeasurablePerformanceRequirement(text))) {
    emit.requirement({
      text, category, clauseStart: clause.start, clauseEnd: clause.end,
      status: statusFor(text, rules)
, ...extra
    });
  } else if (!category && addRequest) {
    /* "Add a blog" with no known object word is still a feature request — the
       clause is kept verbatim rather than promoted to the project objective. */
    emit.requirement({
      text, category: 'features', clauseStart: clause.start, clauseEnd: clause.end,
      status: statusFor(text, rules), ...extra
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
  const numericTrigger = hasNumericActionTrigger(text);
  return {
    deferred: rules.deferred.test(text),
    proposed: rules.proposed.test(text),
    optional: rules.optional.test(text),
    conditional: rules.conditional.test(text) || rules.approval.test(text) || rules.operational.test(text) || numericTrigger,
    conditionKind: rules.approval.test(text) ? 'approval' as const
      : rules.operational.test(text) || numericTrigger ? 'operational' as const : undefined,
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
