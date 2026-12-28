/**
 * Mixed-language (code-switched) request interpretation.
 *
 * A client rarely speaks one language cleanly:
 *
 *   "I need an attendance website, budget twenty thousand hai,
 *    Kannada support ಬೇಕು, but payment gateway nahi chahiye."
 *
 * Recognition returns that sentence in one blob. What the workspace needs is a
 * reading of it: the project, the budget, the feature that is wanted, the
 * feature that is explicitly NOT wanted, and which languages were spoken.
 *
 * Two rules govern this module:
 *  1. The transcript is never rewritten. Every reading points at the exact
 *     characters it came from, so the reviewer can reject any of them.
 *  2. A reading that depends on an assumption (for example "no currency was
 *     spoken, the Indian languages suggest rupees") says so in `caveats`
 *     instead of presenting a guess as a fact.
 *
 * The marker lexicons below are written for this product: they cover the
 * need/negation/condition words that actually decide meaning in Hindi, Kannada,
 * Tamil, Telugu, Marathi and English code-switching. Nothing here is borrowed
 * from another application.
 */
import { detectLanguage } from '../i18n/detect';
import { interpretSpeech, wordsToNumber, type SpeechInterpretation } from './normalize';

export interface MixedSpan {
  /** Cleaned wording (markers removed). */
  text: string;
  /** The exact characters in the transcript this reading came from. */
  spoken: string;
  start: number;
  end: number;
  /**
   * The whole sub-clause this reading belongs to — from the comma before it to
   * the comma after. The requirement engine uses this to know which existing
   * requirements sit inside a clause it must re-read ("but payment gateway nahi
   * chahiye" contains both the phrase and its negation).
   */
  scope?: { start: number; end: number };
  /**
   * The parent clause — the whole sentence fragment between two separators. An
   * exclusion removes every requirement read from its *clause*, because the
   * engine's clause-level rules cannot see a foreign negation marker.
   */
  clause?: { start: number; end: number };
}

export interface MixedExclusion extends MixedSpan {
  /** The negation marker that made this an exclusion. */
  marker: string;
}

export interface MixedBudget extends MixedSpan {
  amount: number;
  /** ISO-ish currency code when one was spoken, otherwise null. */
  currency: string | null;
  /** Human display, e.g. "₹20,000" or "20,000 (currency not stated)". */
  display: string;
  /** True when the currency was inferred rather than spoken. */
  assumed: boolean;
}

export interface MixedRequestInterpretation {
  /** Verbatim transcript — never modified. */
  transcript: string;
  project?: MixedSpan;
  budget?: MixedBudget;
  features: MixedSpan[];
  exclusions: MixedExclusion[];
  conditions: MixedSpan[];
  /** Dates and percentages, read by the shared interpretation layer. */
  values: SpeechInterpretation[];
  /** Languages actually seen in the text, in order of first appearance. */
  languages: Array<{ code: string; label: string; romanised: boolean }>;
  mixed: boolean;
  caveats: string[];
}

/** Negation: "nahi chahiye", "ಬೇಡ", "illa", "ledu", "without", "exclude" … */
const EXCLUSION_MARKERS = [
  'nahi chahiye', 'nahi chahiyе', 'nahi chahiya', 'nahin chahiye', 'mat chahiye',
  'nahi', 'nahin', 'नहीं चाहिए', 'नहीं', 'बिल्कुल नहीं', 'मत',
  'ಬೇಡ', 'ಬೇಡವೇ ಬೇಡ', 'ಬೇಕಿಲ್ಲ',
  'வேண்டாம்', 'வேண்டாங்', 'இல்லை',
  'వద్దు', 'అవసరం లేదు', 'లేదు',
  'नको', 'नको आहे', 'nako', 'nako ahe',
  /* Romanised forms, so a typed transcript reads the same as a spoken one. */
  'beku illa', 'bekilla', 'beda', 'bedi', 'bari beda',
  'venam venda', 'venda', 'vendi', 'illa',
  'lagbe na', 'dorkar nei', 'dorkar nai', 'chai na',
  'nathi joiye', 'nathi joitu',
  'illa', 'illai', 'vendaam', 'vaddu', 'ledu', 'oddu', 'beda', 'bekilla',
  'without', 'exclude', 'excluding', 'excluded', 'no need for', 'no need',
  'not required', 'do not need', "don't need", 'dont need', 'drop', 'remove', 'skip',
];

/** A stated want: "chahiye", "ಬೇಕು", "venum", "kavali", "must have", "include" … */
const NEED_MARKERS = [
  'chahiye', 'chahiya', 'chaiye', 'चाहिए', 'चाहिये', 'ज़रूरत', 'जरूरत',
  'ಬೇಕು', 'ಬೇಕಾಗಿದೆ', 'வேண்டும்', 'కావాలి', 'కావాల', 'कावळी', 'हवे', 'पाहिजे',
  'venum', 'vendum', 'kavali', 'kavale', 'kavalsi', 'chahije', 'pahije', 'havi',
  'beku', 'bekide', 'venam', 'vendu', 'lagbe', 'dorkar', 'joiye', 'joie',
  'must have', 'should have', 'needs to have', 'required', 'include', 'includes',
  'we need', 'i need', 'need', 'needs', 'want', 'wants',
];

/** Conditional markers: "if", "agar", "अगर", "आहे तर" … */
const CONDITION_MARKERS = ['if the', 'if ', 'agar ', 'अगर', 'in case', 'provided that', 'when '];

const CURRENCY_WORDS: Array<{ re: RegExp; code: string; symbol: string }> = [
  { re: /(?:₹|rupees?|rs\.?|inr)\b/i, code: 'INR', symbol: '₹' },
  { re: /(?:रुपये|रुपए|रुपयांचे|ರೂಪಾಯಿ|రూపాయలు|ரூபாய்|രൂപ)\b/i, code: 'INR', symbol: '₹' },
  { re: /(?:\$|dollars?|usd)\b/i, code: 'USD', symbol: '$' },
  { re: /(?:€|euros?|eur)\b/i, code: 'EUR', symbol: '€' },
  { re: /(?:£|pounds?|gbp)\b/i, code: 'GBP', symbol: '£' },
  { re: /(?:دينار|ريال|درهم)\b/i, code: 'AED', symbol: 'د.إ' },
];

const INDIAN_LANGUAGE_CODES = new Set(['hi', 'kn', 'ta', 'te', 'ml', 'mr', 'bn', 'gu']);

/**
 * Numerals as people actually say them in Indian languages written in Latin
 * letters. Only consulted inside a budget clause and only when the run contains
 * a scale word, so "bees" in an English sentence about insects is not twenty.
 */
const ROMANISED_NUMERALS: Record<string, number> = {
  ek: 1, do: 2, teen: 3, chaar: 4, char: 4, paanch: 5, panch: 5, chhe: 6, chah: 6,
  saat: 7, aath: 8, nau: 9, das: 10, dus: 10, pandrah: 15, bees: 20, bis: 20,
  tees: 30, tis: 30, chalees: 40, pachas: 50, pachaas: 50, saath: 60, sattar: 70,
  assi: 80, nabbe: 90, sau: 100, so: 100,
  hazaar: 1_000, hazar: 1_000, hajaar: 1_000, hajar: 1_000, thousand: 1_000,
  lakh: 100_000, lac: 100_000, karod: 10_000_000, crore: 10_000_000,
  million: 1_000_000,
};

/** Convert a run of romanised Indian numerals into a number. */
function romanisedToNumber(words: string[]): number | null {
  const values = words.map((word) => ROMANISED_NUMERALS[word]);
  if (values.some((value) => value === undefined)) return null;
  if (!values.some((value) => (value ?? 0) >= 100)) return null;
  let total = 0;
  let current = 0;
  for (const value of values as number[]) {
    if (value >= 100) {
      total += (current === 0 ? 1 : current) * value;
      current = 0;
    } else {
      current += value;
    }
  }
  return total + current;
}

/** Split into clauses while keeping exact offsets. */
function clauses(transcript: string): Array<{ text: string; start: number; end: number }> {
  const out: Array<{ text: string; start: number; end: number }> = [];
  /* Character scan rather than a regex: a comma inside a figure ("₹1,50,000")
     must not end the clause, and a quote character must stay attached. */
  let start = 0;
  const push = (from: number, to: number) => {
    const raw = transcript.slice(from, to);
    const left = raw.search(/\S/);
    if (left < 0) return;
    const right = raw.search(/\s*$/);
    const begin = from + left;
    const end = from + Math.max(left + 1, right);
    out.push({ text: transcript.slice(begin, end), start: begin, end });
  };
  for (let index = 0; index < transcript.length; index += 1) {
    const char = transcript[index]!;
    const isBoundary =
      char === ';' || char === '\n' || char === '.'
      /* A comma is part of a figure only when digits sit on both sides, so
         "budget 25,000, login venda" still splits after the amount. */
      || (char === ',' && !(/\d/.test(transcript[index - 1] ?? '') && /\d/.test(transcript[index + 1] ?? '')));
    if (!isBoundary) continue;
    push(start, index);
    start = index + 1;
  }
  push(start, transcript.length);
  return out;
}

/** Split a clause that introduces two requests with "but"/"and"/"aur". */
function subClauses(clause: { text: string; start: number; end: number }): Array<{ text: string; start: number; end: number }> {
  const parts: Array<{ text: string; start: number; end: number }> = [];
  const splitter = /\s+(?:but|however|and|aur|मगर|लेकिन|पर|मात्र|kuda|ಮತ್ತು|மற்றும்|మరియు)\s+/gi;
  let lastIndex = 0;
  for (const match of clause.text.matchAll(splitter)) {
    const cut = match.index ?? 0;
    if (cut > lastIndex) parts.push({ text: clause.text.slice(lastIndex, cut), start: clause.start + lastIndex, end: clause.start + cut });
    lastIndex = cut + match[0].length;
  }
  if (lastIndex < clause.text.length) {
    parts.push({ text: clause.text.slice(lastIndex), start: clause.start + lastIndex, end: clause.end });
  }
  return parts.filter((part) => part.text.trim().length > 0);
}

function findMarker(text: string, markers: string[]): { marker: string; index: number } | null {
  const lower = text.toLowerCase();
  let best: { marker: string; index: number } | null = null;
  for (const marker of markers) {
    const index = lower.indexOf(marker.toLowerCase());
    if (index < 0) continue;
    /* Longest marker wins, so "nahi chahiye" is not read as "nahi". */
    if (!best || marker.length > best.marker.length) best = { marker, index };
  }
  return best;
}

/**
 * Noun negation without a verb: "but no online payments", "without reporting".
 * Comparative wording ("no more than 3 pages", "no later than June") is a
 * constraint, not an exclusion, so those are skipped.
 */
const NOUN_NEGATION = /\b(no|not|never|without)\s+(?!more\b|less\b|later\b|fewer\b|longer\b|earlier\b|than\b|charge\b|cost\b)([A-Za-z\u0900-\u097F][\w\u0900-\u097F\s-]{1,40})/i;

function findExclusionMarker(text: string): { marker: string; index: number } | null {
  const explicit = findMarker(text, EXCLUSION_MARKERS);
  if (explicit) return explicit;
  const negation = text.match(NOUN_NEGATION);
  if (!negation || negation.index === undefined) return null;
  return { marker: `${negation[1]} `, index: negation.index };
}

/** Filler that carries no requirement on its own, wherever it appears. */
const FILLER_WORDS = [
  'hai', 'hain', 'hoga', 'hogi', 'bhi', 'bhe', 'to', 'toh', 'please', 'kindly',
  'आहे', 'आहेत', 'है', 'हैं', 'भी', 'ತು', 'आहे', 'की', 'కూడా', 'இந்த',
  'kuda', 'kooda', 'also', 'just', 'actually', 'basically', 'literally', 'really',
];

/**
 * Turn a raw clause into a clean phrase, and report the exact characters it came
 * from. Removed markers/filler words are dropped from the phrase but the quoted
 * span still starts at the first surviving token and ends at the last one, so the
 * reviewer always sees real text.
 */
function cleanPhrase(
  text: string,
  baseStart: number,
  removals: string[],
): { text: string; spoken: string; start: number; end: number } | null {
  const tokens = [...text.matchAll(/\S+/g)].map((match) => ({
    word: match[0],
    start: baseStart + (match.index ?? 0),
    end: baseStart + (match.index ?? 0) + match[0].length,
  }));
  const removalSet = new Set(removals.map((word) => word.toLowerCase()));
  const kept = tokens.filter((token) => {
    const bare = token.word.toLowerCase().replace(/[.,;:!?]+$/, '');
    return !removalSet.has(bare) && !FILLER_WORDS.includes(bare);
  });
  if (!kept.length) return null;
  const first = kept[0]!;
  const last = kept[kept.length - 1]!;
  const phrase = kept.map((token) => token.word).join(' ').replace(/[.,;:]+$/, '').trim();
  if (!phrase) return null;
  return { text: phrase, spoken: text.slice(first.start - baseStart, last.end - baseStart), start: first.start, end: last.end };
}

const LEAD_WORDS = [
  'but', 'and', 'however', 'also', 'then', 'plus', 'so', 'okay', 'ok',
  'i', 'we', 'you', 'they', 'client', 'customer', 'he', 'she',
  'need', 'needs', 'want', 'wants', 'must', 'should', 'will', 'would',
  'have', 'has', 'get', 'build', 'create', 'develop', 'make', 'add', 'include',
  'our', 'a', 'an', 'the', 'to', 'it', 'be', 'is', 'are',
  'humein', 'hume', 'hum', 'mujhe', 'ek', 'hamein', 'client ko', 'ko',
  'enakku', 'naaku', 'namma', 'oru', 'oka', 'naa', 'unnaku',
  'enikku', 'ennikku', 'mala', 'majha', 'amar', 'amader', 'ekta', 'mane', 'nal',
  'aur', 'bhi', 'toh', 'phir', 'magar', 'lekin', 'par', 'abhi',
  'हमें', 'मुझे', 'एक', 'हम', 'ನನಗೆ', 'ಒಂದು', 'ನಮಗೆ',
];

function budgetIn(clause: string, baseStart: number): MixedBudget | null {
  /* Digits first: "budget 20,000" / "₹45,000". */
  const digit = clause.match(/(?:₹|\$|€|£)?\s?(\d[\d,]*(?:\.\d+)?)(?:\s*(k|thousand|lakh|lac|crore|million))?/i);
  const currencyWord = CURRENCY_WORDS.find((entry) => entry.re.test(clause));
  let amount: number | null = null;
  let spokenStart = 0;
  let spokenEnd = 0;

  if (digit) {
    const raw = Number(digit[1].replace(/,/g, ''));
    const scale = digit[2]?.toLowerCase();
    const multiplier = scale === 'k' || scale === 'thousand' ? 1_000
      : scale === 'lakh' || scale === 'lac' ? 100_000
        : scale === 'crore' ? 10_000_000
          : scale === 'million' ? 1_000_000 : 1;
    amount = raw * multiplier;
    spokenStart = digit.index ?? 0;
    spokenEnd = spokenStart + digit[0].length;
  } else {
    /* Word numbers anywhere in the clause: "twenty thousand", "bees hazaar",
       "एक लाख पचास हज़ार". The longest run of number words wins. */
    const tokens = [...clause.matchAll(/\S+/g)].map((match) => ({
      word: match[0], index: match.index ?? 0, end: (match.index ?? 0) + match[0].length,
    }));
    let best: { length: number; value: number; start: number; end: number } | null = null;
    for (let from = 0; from < tokens.length; from += 1) {
      for (let to = from + 1; to <= Math.min(tokens.length, from + 6); to += 1) {
        const words = tokens.slice(from, to).map((token) => token.word.replace(/[.,;:]+$/, '').toLowerCase());
        const value = wordsToNumber(words) ?? romanisedToNumber(words);
        if (value === null || value <= 0) continue;
        const length = to - from;
        if (!best || length > best.length) {
          best = { length, value, start: tokens[from]!.index, end: tokens[to - 1]!.end };
        }
      }
    }
    if (best) {
      amount = best.value;
      spokenStart = best.start;
      spokenEnd = best.end;
    }
  }
  if (amount === null) return null;

  const spoken = clause.slice(spokenStart, spokenEnd).trim();
  const currency = currencyWord?.code ?? null;
  const symbol = currencyWord?.symbol ?? '';
  return {
    text: spoken,
    spoken,
    start: baseStart + spokenStart,
    end: baseStart + spokenEnd,
    amount,
    currency,
    assumed: currency === null,
    display: currency
      ? `${symbol}${amount.toLocaleString('en-IN')}`
      : `${amount.toLocaleString('en-IN')} (currency not stated)`,
  };
}

const PROJECT_NOUN = /\b(website|web site|site|app|application|platform|portal|dashboard|system|store|shop|tool|chatbot)\b/i;

const MARKER_ONLY = new Set(
  [...NEED_MARKERS, ...EXCLUSION_MARKERS, ...LEAD_WORDS].map((marker) => marker.toLowerCase().trim()),
);

/**
 * True when a phrase is nothing but a need/negation/lead marker — recognition
 * sometimes isolates the marker ("ಬೇಕು") and the requirement engine then treats
 * it as a feature, which is meaningless. The bridge drops those.
 */
export function isMarkerOnly(phrase: string): boolean {
  const cleaned = phrase.toLowerCase().replace(/^[\s.,;:!?"'—-]+|[\s.,;:!?"'—-]+$/g, '').trim();
  if (!cleaned) return true;
  if (MARKER_ONLY.has(cleaned)) return true;
  /* "beku hai" and similar two-token marker runs. */
  const words = cleaned.split(/\s+/);
  return words.length <= 2 && words.every((word) => MARKER_ONLY.has(word));
}

/**
 * Read a code-switched request. Pure: same transcript in, same reading out.
 */
export function interpretMixedRequest(transcript: string): MixedRequestInterpretation {
  const caveats: string[] = [];
  const features: MixedSpan[] = [];
  const exclusions: MixedExclusion[] = [];
  const conditions: MixedSpan[] = [];
  const languages: Array<{ code: string; label: string; romanised: boolean }> = [];
  let project: MixedSpan | undefined;
  let budget: MixedBudget | undefined;

  const noteLanguage = (text: string) => {
    const detected = detectLanguage(text);
    if (detected.code === 'unknown' || detected.code === 'en') return;
    if (!languages.some((entry) => entry.code === detected.code)) {
      languages.push({ code: detected.code, label: detected.label, romanised: Boolean(detected.romanised) });
    }
  };
  noteLanguage(transcript);

  for (const clause of clauses(transcript)) {
    const clauseScope = { start: clause.start, end: clause.end };
    for (const part of subClauses(clause)) {
      const text = part.text;
      const lowered = text.toLowerCase();

      /* 1. Budget. */
      if (!budget && /\b(budget|बजट|ಬಜೆಟ್|బడ్జెట్|பட்ஜெட்|cost|price|quote)\b/i.test(text)) {
        const read = budgetIn(text, part.start);
        if (read) {
          budget = { ...read, scope: { start: part.start, end: part.start + text.length }, clause: clauseScope };
          continue;
        }
      }

      /* 2. Condition ("if the budget allows"). */
      const conditionMarker = findMarker(text, CONDITION_MARKERS);
      if (conditionMarker) {
        /* "Include a chat feature if the budget allows" is a conditional
           feature, not a conditional sentence: read both halves. */
        const before = text.slice(0, conditionMarker.index);
        const after = text.slice(conditionMarker.index);
        const conditionScope = { start: part.start, end: part.start + text.length };
        if (before.trim()) {
          const subject = cleanPhrase(before, part.start, [...LEAD_WORDS, ...NEED_MARKERS]);
          if (subject) {
            if (PROJECT_NOUN.test(subject.text) && !project) project = { ...subject, scope: conditionScope, clause: clauseScope };
            else features.push({ ...subject, scope: conditionScope, clause: clauseScope });
          }
        }
        const condition = cleanPhrase(after, part.start + conditionMarker.index, ['the', 'a', 'an']);
        if (condition) conditions.push({ ...condition, scope: conditionScope, clause: clauseScope });
        continue;
      }

      const scope = { start: part.start, end: part.start + text.length };

      /* 3. Exclusion before inclusion: "nahi chahiye" outranks "chahiye". */
      const exclusionMarker = findExclusionMarker(text);
      if (exclusionMarker) {
        const subject = cleanPhrase(text, part.start, [...LEAD_WORDS, ...NEED_MARKERS, ...EXCLUSION_MARKERS]);
        if (subject) exclusions.push({ ...subject, marker: exclusionMarker.marker, scope, clause: clauseScope });
        continue;
      }

      /* 4. Project objective. */
      const projectMatch = text.match(PROJECT_NOUN);
      /* The need marker comes from NEED_MARKERS rather than a hand-written
         alternation, so every language the interpreter reads is covered. */
      if (!project && projectMatch && (findMarker(text, NEED_MARKERS) || /\b(build|create|develop|make)\b/i.test(lowered))) {
        const scope = { start: part.start, end: part.start + text.length };
        const subject = cleanPhrase(text, part.start, [...LEAD_WORDS, ...NEED_MARKERS]);
        if (subject) project = { ...subject, scope, clause: clauseScope };
        /* "a dashboard with PDF export" carries a feature as well as a project. */
        const withMatch = text.match(/\bwith\s+(.+)$/i);
        if (withMatch && withMatch.index !== undefined) {
          const featureStart = part.start + withMatch.index + withMatch[0].indexOf(withMatch[1]!);
          const feature = cleanPhrase(withMatch[1]!.trim(), featureStart, [...LEAD_WORDS]);
          if (feature) features.push({ ...feature, scope, clause: clauseScope });
        }
        continue;
      }

      /* 5. A feature the client does want. */
      if (findMarker(text, NEED_MARKERS)) {
        const scope = { start: part.start, end: part.start + text.length };
        const subject = cleanPhrase(text, part.start, [...LEAD_WORDS, ...NEED_MARKERS]);
        if (subject) features.push({ ...subject, scope, clause: clauseScope });
      }
    }
  }

  /* Dates and percentages come from the shared, additive interpretation layer. */
  const values = interpretSpeech(transcript).filter((item) => item.kind === 'date' || item.kind === 'percentage' || item.kind === 'duration');

  /* Currency: never invented silently. Inferred only for the Indian languages,
     and always disclosed. */
  if (budget && budget.currency === null) {
    const indian = languages.some((entry) => INDIAN_LANGUAGE_CODES.has(entry.code))
      || /\b(rupees?|baje|bajet|budget)\b/i.test(transcript)
      || /\d{1,3}(?:,\d{2})*,\d{3}/.test(transcript);
    if (indian) {
      const symbol = '₹';
      budget = { ...budget, currency: 'INR', display: `${symbol}${budget.amount.toLocaleString('en-IN')}`, assumed: true };
      caveats.push('No currency was spoken. Rupees were assumed from the Indian languages in the request — confirm with the client.');
    } else {
      caveats.push('No currency was spoken, so the amount is shown without one — confirm which currency the client means.');
    }
  }

  for (const exclusion of exclusions) {
    caveats.push(`"${exclusion.spoken}" was read as an exclusion. Confirm before removing anything from scope.`);
  }
  if (languages.length > 1) {
    caveats.push(`${languages.length} languages were detected in one request — the transcript is kept verbatim and nothing is translated.`);
  }

  return {
    transcript,
    ...(project ? { project } : {}),
    ...(budget ? { budget } : {}),
    features, exclusions, conditions, values, languages,
    mixed: languages.length > 0 && /\b(budget|website|app|support|payment|login|dashboard|gateway|report|export)\b/i.test(transcript),
    caveats,
  };
}

/** One-line summary for the panel: "Attendance website · ₹20,000 · 1 feature · 1 exclusion". */
export function summariseMixedRequest(interpretation: MixedRequestInterpretation): string {
  const parts: string[] = [];
  if (interpretation.project) parts.push(interpretation.project.text);
  if (interpretation.budget) parts.push(interpretation.budget.display);
  if (interpretation.features.length) parts.push(`${interpretation.features.length} feature${interpretation.features.length === 1 ? '' : 's'}`);
  if (interpretation.exclusions.length) parts.push(`${interpretation.exclusions.length} exclusion${interpretation.exclusions.length === 1 ? '' : 's'}`);
  if (interpretation.conditions.length) parts.push(`${interpretation.conditions.length} condition${interpretation.conditions.length === 1 ? '' : 's'}`);
  return parts.join(' · ');
}
