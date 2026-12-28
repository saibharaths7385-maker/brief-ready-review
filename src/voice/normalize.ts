/**
 * Spoken-number, percentage and date interpretation.
 *
 * Speech recognition returns words, not figures: “twenty thousand rupees”,
 * “seventy-five percent”, “fifteenth January twenty twenty-seven”. The analysis
 * engine compares figures and dates, so the transcript needs an interpretation
 * step — but the transcript itself must NOT be rewritten. Everything here is
 * additive: `SpeechInterpretation` records what a span probably means, with the
 * exact characters it came from, so the UI can show “spoken → interpreted”
 * side by side and the reviewer stays in control when recognition is unsure.
 */

export type InterpretationKind = 'amount' | 'percentage' | 'date' | 'duration' | 'count';

export interface SpeechInterpretation {
  kind: InterpretationKind;
  /** Verbatim text this interpretation was derived from. */
  spoken: string;
  /** Offsets of `spoken` inside the transcript (UTF-16). */
  start: number;
  end: number;
  /** Normalised, human-readable value: “₹20,000”, “75%”, “2027-01-15”. */
  value: string;
  /** 0–1 — how confident the rule is in this reading. */
  confidence: number;
  /** What the reviewer should check, when something is ambiguous. */
  caveat?: string;
}

const UNITS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19,
};
const TENS: Record<string, number> = {
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};
const SCALES: Record<string, number> = {
  hundred: 100, thousand: 1_000, lakh: 100_000, lac: 100_000, crore: 10_000_000,
  million: 1_000_000, billion: 1_000_000_000,
};

const CURRENCY_WORDS: Array<{ re: RegExp; symbol: string }> = [
  { re: /^(?:rupees?|rs|inr|rupaye|rupya)$/i, symbol: '₹' },
  { re: /^(?:dollars?|usd|bucks)$/i, symbol: '$' },
  { re: /^(?:euros?|eur)$/i, symbol: '€' },
  { re: /^(?:pounds?|gbp)$/i, symbol: '£' },
  /* Devanagari / Kannada / Bengali / Gujarati / Arabic currency words. */
  { re: /^(?:रुपये|रुपए|ರೂಪಾಯಿ|రూపాయలు|ரூபாய்|രൂപ|রুপি|টাকা|રૂપિયા|ريال|درهم|دينار)$/u, symbol: '₹' },
];

/** Words → integer, for a run like “twenty five thousand”. */
export function wordsToNumber(words: string[]): number | null {
  let total = 0;
  let current = 0;
  let seen = false;
  for (const raw of words) {
    const word = raw.toLowerCase().replace(/[^a-z]/g, '');
    if (!word) continue;
    if (word in UNITS) { current += UNITS[word]; seen = true; continue; }
    if (word in TENS) { current += TENS[word]; seen = true; continue; }
    if (word === 'and') continue;
    if (word in SCALES) {
      const scale = SCALES[word];
      if (scale >= 1000) {
        total += (current || 1) * scale;
        current = 0;
      } else {
        current = (current || 1) * scale;
      }
      seen = true;
      continue;
    }
    return null;
  }
  if (!seen) return null;
  return total + current;
}

const NUMBER_WORD_SEQUENCE = new RegExp(
  String.raw`\b((?:(?:${Object.keys(UNITS).join('|')}|${Object.keys(TENS).join('|')}|${Object.keys(SCALES).join('|')}|and)\s*)+)`,
  'giu',
);

const formatNumber = (value: number): string => {
  const [whole, fraction] = String(value).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return fraction ? `${grouped}.${fraction}` : grouped;
};

const MONTHS: Record<string, number> = {
  january: 1, jan: 1, february: 2, feb: 2, march: 3, mar: 3, april: 4, apr: 4, may: 5,
  june: 6, jun: 6, july: 7, jul: 7, august: 8, aug: 8, september: 9, sep: 9, sept: 9,
  october: 10, oct: 10, november: 11, nov: 11, december: 12, dec: 12,
};

const ORDINALS: Record<string, number> = {
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8,
  ninth: 9, tenth: 10, eleventh: 11, twelfth: 12, thirteenth: 13, fourteenth: 14,
  fifteenth: 15, sixteenth: 16, seventeenth: 17, eighteenth: 18, nineteenth: 19,
  twentieth: 20, 'twenty-first': 21, 'twenty-second': 22, 'twenty-third': 23,
  'twenty-fourth': 24, 'twenty-fifth': 25, 'twenty-sixth': 26, 'twenty-seventh': 27,
  'twenty-eighth': 28, 'twenty-ninth': 29, thirtieth: 30, 'thirty-first': 31,
};

/** Spoken years: “twenty twenty-seven” → 2027, “two thousand and twenty seven”. */
function spokenYear(words: string[]): number | null {
  const value = wordsToNumber(words);
  if (value === null) return null;
  if (value >= 1000 && value <= 2999) return value;
  return null;
}

/**
 * Interpret everything recognisable in one transcript. Never throws, never
 * mutates the transcript, and never guesses a figure it cannot read.
 */
export function interpretSpeech(transcript: string): SpeechInterpretation[] {
  const out: SpeechInterpretation[] = [];
  if (!transcript) return out;
  const text = transcript;

  /* ── percentages: “seventy-five percent” / “75 %” ─────────────────── */
  const percentWord = /\b([a-z-]+(?:\s+[a-z-]+)?)\s*(?:per\s?cent|percent)\b/giu;
  for (const match of text.matchAll(percentWord)) {
    const spoken = match[0];
    const start = match.index ?? 0;
    const digits = Number(match[1]);
    const value = Number.isFinite(digits) ? digits : wordsToNumber(match[1].split(/[\s-]+/));
    if (value === null || value === undefined) continue;
    out.push({
      kind: 'percentage', spoken, start, end: start + spoken.length,
      value: `${value}%`, confidence: digits ? 0.95 : 0.85,
    });
  }

  /* ── amounts: “twenty thousand rupees”, “15,000 rupees” ───────────── */
  const currencyAlternation = 'rupees?|rs|inr|dollars?|usd|euros?|eur|pounds?|gbp|रुपये|रुपए|ರೂಪಾಯಿ|రూపాయలు|ரூபாய்|രൂപ|টাকা|રૂપિયા|ريال|درهم|دينار';
  const amountRe = new RegExp(String.raw`\b((?:[\d,]+(?:\.\d+)?)|(?:(?:${Object.keys(UNITS).join('|')}|${Object.keys(TENS).join('|')}|${Object.keys(SCALES).join('|')}|and)\s*)+)\s*(?:${currencyAlternation})\b`, 'giu');
  for (const match of text.matchAll(amountRe)) {
    const spoken = match[0];
    const start = match.index ?? 0;
    const numeric = Number(match[1].replace(/,/g, ''));
    const value = Number.isFinite(numeric) ? numeric : wordsToNumber(match[1].split(/\s+/));
    if (value === null || value === undefined) continue;
    const currencyWord = match[0].trim().split(/\s+/).pop() ?? '';
    const symbol = CURRENCY_WORDS.find((c) => c.re.test(currencyWord))?.symbol ?? '₹';
    /* A hedge word in the same sentence means the client did not state an exact
       figure. Record that instead of presenting the interpretation as certain. */
    const hedged = /\b(?:around|about|roughly|approximately|maybe|nearly|circa|almost)\b/i
      .test(text.slice(Math.max(0, start - 24), start));
    out.push({
      kind: 'amount', spoken, start, end: start + spoken.length,
      value: `${symbol}${formatNumber(value)}`, confidence: hedged ? 0.65 : 0.9,
      ...(hedged ? { caveat: 'Spoken as an approximation — confirm the exact figure with the client.' } : {}),
    });
  }

  /* ── dates: “fifteenth January twenty twenty-seven” / “15 January 2027” ── */
  const monthNames = Object.keys(MONTHS).join('|');
  const ordinalNames = Object.keys(ORDINALS).join('|');
  const dateRe = new RegExp(
    String.raw`\b(?:the\s+)?((?:${ordinalNames})|\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(${monthNames})\b(?:\s+(?:,|of)?\s*((?:\d{2,4})|(?:(?:${Object.keys(UNITS).join('|')}|${Object.keys(TENS).join('|')}|hundred|thousand|and)\s*)+))?`,
    'giu',
  );
  for (const match of text.matchAll(dateRe)) {
    const spoken = match[0];
    const start = match.index ?? 0;
    const dayRaw = match[1].toLowerCase();
    const day = ORDINALS[dayRaw] ?? Number(dayRaw);
    const month = MONTHS[match[2].toLowerCase()];
    if (!month || !Number.isFinite(day) || day < 1 || day > 31) continue;
    const yearRaw = (match[3] ?? '').trim();
    const year = yearRaw ? (Number(yearRaw) || spokenYear(yearRaw.split(/\s+/))) : null;
    const iso = year
      ? `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
      : `--${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    out.push({
      kind: 'date', spoken, start, end: start + spoken.length,
      value: iso, confidence: year ? 0.9 : 0.7,
      ...(year ? {} : { caveat: 'No year was spoken — confirm the year before accepting this date.' }),
    });
  }

  /* ── durations: “two weeks”, “three months” ──────────────────────── */
  const durationRe = /\b((?:\d+)|(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty))\s+(days?|weeks?|months?|hours?)\b/giu;
  for (const match of text.matchAll(durationRe)) {
    const spoken = match[0];
    const start = match.index ?? 0;
    const count = Number(match[1]) || UNITS[match[1].toLowerCase()] || TENS[match[1].toLowerCase()];
    if (!count) continue;
    out.push({
      kind: 'duration', spoken, start, end: start + spoken.length,
      value: `${count} ${match[2].toLowerCase().replace(/s$/, '')}${count === 1 ? '' : 's'}`, confidence: 0.85,
    });
  }

  /* Longest span per offset wins, so “fifteenth January” is not also an amount. */
  return out
    .sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start))
    .filter((item, index, all) => !all.some((other, otherIndex) =>
      otherIndex !== index && other.start <= item.start && other.end >= item.end && other.end - other.start > item.end - item.start));
}

/** Compact summary used by the review panel: “₹20,000 · 75% · 2027-01-15”. */
export function summariseInterpretations(items: SpeechInterpretation[]): string {
  if (!items.length) return '';
  return items.map((item) => `${item.value}`).join(' · ');
}
