import { asciiDigits, parseFigures } from './numbers';
import type {
  Evidence, Requirement, RequirementCategory, RequirementDisposition,
  Responsibility,
} from '../../types';
import { requirementDisposition } from '../classification';

/* ═══════════ Deterministic normalization shared by the conflict
 *  and scope engines. One implementation, one set of rules. ═══════════ */

export interface NumericConstraint {
  kind: 'min' | 'max' | 'exact';
  value: number;
  unit: string; // 'pages' | 'weeks' | 'days' | 'months' | 'users' | currency code | 'count'
  currency?: string;
  /** Span of the digits inside the parsed text (range detection only). */
  start?: number;
  end?: number;
}
export interface DateConstraint {
  raw: string;
  /** Span inside the requirement text — lets date digits stay out of numeric conflicts. */
  start: number;
  end: number;
  month?: number; // 1-12
  day?: number;
  year?: number;
  iso?: string;
  /** Month and year only ("March 2027") — no day was stated. */
  monthOnly?: boolean;
}
export interface NormalizedRequirement {
  id: string;
  category: RequirementCategory;
  /** Comparable subject for display (budget / deadline / tech / first key token). */
  entity: string;
  /** Stable content key: category + sorted content tokens (for scope matching). */
  key: string;
  tokens: string[];
  text: string;
  disposition: RequirementDisposition;
  polarity: 'positive' | 'negative';
  numbers: NumericConstraint[];
  dates: DateConstraint[];
  stakeholder?: string;
  condition?: string;
  phase?: string;
  context?: string;
  evidence?: Evidence;
  requirement: Requirement;
}

const STOPWORDS = new Set([
  'the', 'and', 'for', 'are', 'was', 'were', 'been', 'being', 'with', 'that',
  'this', 'these', 'those', 'from', 'have', 'has', 'had', 'will', 'would',
  'shall', 'should', 'must', 'may', 'might', 'can', 'could', 'not', 'but',
  'any', 'all', 'each', 'their', 'them', 'they', 'its', 'our', 'your', 'you',
  'who', 'what', 'when', 'where', 'which', 'into', 'than', 'then', 'also',
  'per', 'via', 'and/or', 'include', 'includes', 'including', 'included',
  'provide', 'provides', 'support', 'supports', 'require', 'requires',
  'required', 'need', 'needs', 'allow', 'allows', 'enable', 'enables',
  'using', 'use', 'used', 'make', 'made', 'ensure', 'deliver', 'delivered',
  'project', 'website', 'site', 'page', 'pages', 'system', 'app', 'application',
  'client', 'team', 'user', 'users', 'work', 'working', 'get', 'set', 'new',
  'add', 'added', 'added.', 'more', 'most', 'such', 'some', 'only', 'over',
  'under', 'within', 'about', 'after', 'before', 'between', 'during', 'while',
  'there', 'here', 'one', 'two', 'first', 'second', 'final', 'existing',
]);

const TECH_TOKENS = [
  'react', 'vue', 'angular', 'svelte', 'nextjs', 'shopify', 'wordpress',
  'woocommerce', 'magento', 'wix', 'webflow', 'flutter', 'reactnative',
  'swift', 'kotlin', 'python', 'node', 'rails', 'php', 'laravel', 'stripe',
  'paypal', 'razorpay', 'graphql', 'rest', 'mysql', 'postgres', 'mongodb',
];

const MONTHS: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4,
  april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8,
  sep: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11,
  dec: 12, december: 12,
  जनवरी: 1, फ़रवरी: 2, फरवरी: 2, मार्च: 3, अप्रैल: 4, मई: 5, जून: 6, जुलाई: 7,
  अगस्त: 8, सितंबर: 9, सितम्बर: 9, अक्टूबर: 10, अक्तूबर: 10, नवंबर: 11, दिसंबर: 12, दिसम्बर: 12,
  ಜನವರಿ: 1, ಫೆಬ್ರವರಿ: 2, ಮಾರ್ಚ್: 3, ಏಪ್ರಿಲ್: 4, ಮೇ: 5, ಜೂನ್: 6, ಜುಲೈ: 7,
  ಆಗಸ್ಟ್: 8, ಸೆಪ್ಟೆಂಬರ್: 9, ಅಕ್ಟೋಬರ್: 10, ನವೆಂಬರ್: 11, ಡಿಸೆಂಬರ್: 12,
  /* Marathi */
  जानेवारी: 1, फेब्रुवारी: 2, एप्रिल: 4, जुलै: 7, ऑगस्ट: 8, सप्टेंबर: 9,
  ऑक्टोबर: 10, नोव्हेंबर: 11, डिसेंबर: 12,
  /* Telugu */
  జనవరి: 1, ఫిబ్రవరి: 2, మార్చి: 3, ఏప్రిల్: 4, జూన్: 6, జూలై: 7,
  ఆగస్టు: 8, సెప్టెంబర్: 9, అక్టోబర్: 10, నవంబర్: 11, డిసెంబర్: 12,
  /* Tamil */
  ஜனவரி: 1, பிப்ரவரி: 2, மார்ச்: 3, ஏப்ரல்: 4, ஜூன்: 6, ஜூலை: 7,
  ஆகஸ்ட்: 8, செப்டம்பர்: 9, அக்டோபர்: 10, நவம்பர்: 11, டிசம்பர்: 12,
  /* Malayalam */
  ജനുവരി: 1, ഫെബ്രുവരി: 2, മാർച്ച്: 3, ഏപ്രിൽ: 4, ജൂൺ: 6, ജൂലൈ: 7,
  ഓഗസ്റ്റ്: 8, സെപ്റ്റംബർ: 9, ഒക്ടോബർ: 10, നവംബർ: 11, ഡിസംബർ: 12,
  /* Bengali */
  জানুয়ারি: 1, ফেব্রুয়ারি: 2, মার্চ: 3, এপ্রিল: 4, মে: 5, জুন: 6, জুলাই: 7,
  আগস্ট: 8, সেপ্টেম্বর: 9, অক্টোবর: 10, নভেম্বর: 11, ডিসেম্বর: 12,
  /* Gujarati */
  જાન્યુઆરી: 1, ફેબ્રુઆરી: 2, માર્ચ: 3, એપ્રિલ: 4, મે: 5, જૂન: 6, જુલાઈ: 7,
  ઓગસ્ટ: 8, સપ્ટેમ્બર: 9, ઓક્ટોબર: 10, નવેમ્બર: 11, ડિસેમ્બર: 12,
  /* Arabic */
  يناير: 1, فبراير: 2, مارس: 3, أبريل: 4, إبريل: 4, ابريل: 4, مايو: 5, يونيو: 6,
  يوليو: 7, أغسطس: 8, اغسطس: 8, سبتمبر: 9, أكتوبر: 10, اكتوبر: 10, نوفمبر: 11, ديسمبر: 12,
  /* Spanish */
  enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8,
  septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12,
  /* French */
  janvier: 1, février: 2, fevrier: 2, mars: 3, avril: 4, mai: 5, juin: 6, juillet: 7,
  août: 8, aout: 8, septembre: 9, octobre: 10, novembre: 11, décembre: 12, decembre: 12,
  /* German */
  januar: 1, februar: 2, märz: 3, maerz: 3, juni: 6, juli: 7,
  oktober: 10, dezember: 12,
};

/** Light singular stem so "payments" and "payment" compare as one token. */
function stem(token: string): string {
  if (token.length > 3 && token.endsWith('ies')) return `${token.slice(0, -3)}y`;
  if (token.length > 3 && token.endsWith('s') && !token.endsWith('ss')) {
    return token.slice(0, -1);
  }
  return token;
}

export function contentTokens(text: string): string[] {
  const parts = text
    .toLowerCase()
    /* `\p{M}` (combining marks) is part of every Indic word: a vowel sign or a
       virama is not a separator. Splitting on letters+digits alone tore
       “ಪಾವತಿ” into “ಪ”, “ವ”, “ತ” and “शामिल” into “श”, “म”, “ल”, every one of
       them shorter than the 3-character floor — so every Hindi/Kannada
       requirement ended up with an EMPTY token set, which silently switched
       off entity matching (and therefore conflict detection) for those
       languages. */
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t))
    .map(stem);
  return Array.from(new Set(parts)).sort();
}

/** Overlap ratio over the smaller token set (0 when either side is empty). */
export function tokenOverlap(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0;
  const setB = new Set(b);
  let hits = 0;
  for (const t of a) if (setB.has(t)) hits += 1;
  return hits / Math.min(a.length, b.length);
}

const NEGATION_RE = new RegExp(
  String.raw`\b(?:must not|shall not|cannot|can not|do not|does not|don't|dont|never|without|exclude[ds]?|excluded|removed?|deleting|deleted|no longer|is not|are not|not be|not use|not include|not support|not allow)\b` +
  '|नहीं|हटाना|हटा|बिना|रहित' +
  '|ಇಲ್ಲ|ತೆಗೆದು|ರದ್ದು|ಸೇರಿಸಬಾರದ|ಮಾಡಬಾರದ|ಬಾರದು|ಬೇಡ|ಹೊರತು'
  + '|नाही|नको|वगळून|शिवाय|काढून टाका|हटवा|वगळा'
  + '|కాదు|వద్దు|లేదు|మినహా|తప్ప|తీసివేయ|తొలగించ|చేయకూడదు|చేర్చకూడదు'
  + '|இல்லை|வேண்டாம்|தவிர|தவிர்த்து|நீக்க|சேர்க்கக்கூடாது|செய்யக்கூடாது'
  + '|അല്ല|വേണ്ട|ഇല്ല|ഒഴികെ|ഒഴിവാക്ക|ചേർക്കരുത്|ചെയ്യരുത്',
  'iu',
);

const PHASE_RE = new RegExp(
  String.raw`\b(?:phase|stage|sprint|milestone|release|launch(?:ing)?|go-live|v[012])\s*[-–]?\s*(\d|[a-z]+)?\b` +
  '|चरण\\s*\\d?' +
  '|ಹಂತ\\s*\\d?',
  'iu',
);

const CONDITION_RE = /\b(?:if|when|unless|in case|provided that)\b[^.!?]{3,70}/iu;

const CURRENCY_TOKEN_RE = /\b(?:₹|rs\.?|inr|usd|\$|€|eur)\b/iu;

function currencyOf(text: string, matchStart: number): string | undefined {
  /* The window covers the figure itself, so a symbol written AFTER the digits
     (“20.000 €”, “٢٠٬٠٠٠ ر.س”) is found just as reliably as one before them. */
  const window = text.slice(Math.max(0, matchStart - 12), matchStart + 24);
  if (/₹|\b(?:rs\.?|inr)\b|रुपये|रुपए|ರೂಪಾಯಿ|రూపాయలు|ரூபாய்|രൂപ|રૂપિયા|টাকা|৳|روبية|ريال|درهم|دينار/iu.test(window)) return 'INR';
  if (/[$]|\busd\b|dólares|dolares|dollars|\bdollar\b|دولار/iu.test(window)) return 'USD';
  if (/€|\beur\b|euros?|\beuro\b|يورو/iu.test(window)) return 'EUR';
  if (CURRENCY_TOKEN_RE.test(window)) return 'INR';
  return undefined;
}

function unitAfter(text: string, matchEnd: number): string | undefined {
  const window = text.slice(matchEnd, matchEnd + 14).toLowerCase();
  if (/\bpages?\b|पेज|पृष्ठ|ಪುಟ|పేజీ|பக்கம்|പേജ്|পেজ|પેજ|صفحة|páginas?|pages?|seiten/.test(window)) return 'pages';
  if (/\bweeks?\b|हफ़्त|हफ्ते|आठवड|ವಾರ|వారం|வாரம்|ആഴ്ച|সপ্তাহ|અઠવાડિય|أسابيع|semanas?|semaines?|wochen?/.test(window)) return 'weeks';
  if (/\bdays?\b|दिन|ದಿನ|రోజు|நாள்|ദിവസം|দিন|દિવસ|أيام|يوم|días?|jours?|tage?n?/.test(window)) return 'days';
  if (/\bmonths?\b|महीने|ಮಹಿನೆ|నెల|மாதம்|മാസം|মাস|મહિન|أشهر|شهور|meses?|mois|monate?/.test(window)) return 'months';
  if (/\bhours?\b|घंटे|ಗಂಟೆ|గంట|மணி|മണിക്കൂർ|ঘণ্টা|કલાક|ساعات|horas?|heures?|stunden?/.test(window)) return 'hours';
  if (/\busers?\b|उपयोगकर्ता|ಬಳಕೆದಾರ|వినియోగదారు|பயனர்கள்|ഉപയോക്താക്കൾ|ব্যবহারকারী|વપરાશકર્તા|مستخدمين|usuarios?|utilisateurs?|benutzer/.test(window)) return 'users';
  /* Catalogues state counts in plain nouns: "must support 500 products" vs
     "the catalogue will hold 2000 products" is a quantity contradiction that
     was invisible because neither word was a known unit. */
  if (/\bproducts?\b|\bitems?\b|\brecords?\b|\bentries\b|\blistings?\b|\bskus?\b|उत्पाद|पदार्थ/.test(window)) return 'items';
  if (/\bmonths?\b/.test(window)) return 'months';
  if (/\b(?:crore|cr)\b/.test(window)) return 'crore';
  if (/\blakh\b/.test(window)) return 'lakh';
  return undefined;
}

/* Qualifiers are rarely glued to the figure: “The maximum budget is ₹45,000”
   and “at most ₹45,000” both put words between the qualifier and the amount.
   The window searches back over those words (but never across a sentence
   break or another number) and ignores the currency mark that sits right
   before the digits. */
const NO_EDGE = '[^.;!?।\\d]{0,26}$';
const MAX_BEFORE_RE = new RegExp(
  String.raw`(?:\bmax(?:imum)?\b|\bat most\b|\bup ?to\b|\bno more than\b|\bnot more than\b|\bunder\b|\bbelow\b|\bwithin\b|\blesser\b|\bbudget cap\b|\bcap of\b|\bceiling\b|अधिकतम|ज़्यादा से ज़्यादा|अधिक से अधिक|ಗರಿಷ್ಠ|गरिच्छ|máximo|maximo|höchstens|maximal|maximum|الحد الأقصى|بحد أقصى|সর্বোচ্চ|મહત્તમ|गरम|గరిష్ఠ|அதிகபட்சம்|പരമാവധി)` + NO_EDGE,
  'iu',
);
const MIN_BEFORE_RE = new RegExp(
  String.raw`(?:\bmin(?:imum)?\b|\bat least\b|\bno less than\b|\bnot less than\b|\bstarting (?:at|from)\b|\bfrom\b|\bover\b|\babove\b|कम से कम|न्यूनतम|ಕನಿಷ್ಠ|mínimo|minimo|mindestens|minimum|الحد الأدنى|بحد أدنى|সর্বনিম্ন|ઓછામાં ઓછ|కనిష్ఠ|குறைந்தபட்சம்|കുറഞ്ഞത്)` + NO_EDGE,
  'iu',
);
/* “₹45,000 maximum”, “₹45,000 or less” — the qualifier after the figure. */
const MAX_AFTER_RE = /^\s*(?:rupees|rs\.?|inr)?\s*(?:max(?:imum)?|or less|or under|at most)\b/iu;
const MIN_AFTER_RE = /^\s*(?:rupees|rs\.?|inr)?\s*(?:min(?:imum)?|or more|and above|at least)\b/iu;
/** A range separator between two figures (“20,000 to 45,000”, “20,000–45,000”). */
const RANGE_SEP_RE = /^(?:to|and|through|until)$/u;

export function parseNumbers(text: string, excludeSpans: Array<[number, number]> = []): NumericConstraint[] {
  const out: NumericConstraint[] = [];
  /* Native digit shapes are matched through a same-length ASCII copy, and the
     separators are interpreted by convention (see ./numbers), so ₹২০,০০০ and
     ₹20,000 are the same amount and “20.000 €” is twenty thousand euros. */
  const normalized = asciiDigits(text);
  for (const figure of parseFigures(normalized)) {
    const { raw: figureRaw, value, start, end } = figure;
    // Digits that belong to a parsed date (“30” in “30 December 2026”) are
    // never counts or budget figures.
    if (excludeSpans.some(([from, to]) => start < to && end > from)) continue;
    void figureRaw;
    const beforeRaw = normalized.slice(Math.max(0, start - 40), start);
    /* Drop the currency mark / symbol glued to the digits (“₹”, “Rs.”) so the
       qualifier window ends at the last word. */
    const before = beforeRaw.replace(/[^\p{L}\p{M}\p{N}]+$/u, '');
    const after = normalized.slice(end, end + 16);
    const currency = currencyOf(normalized, start);
    let unit = unitAfter(normalized, end) ?? (currency ? currency : 'count');
    // Currency amounts use the currency as unit so INR never meets USD.
    if (currency) unit = currency;
    if (unit === 'count' && /(?:budget|cost|price|बजट|बजेट|ಬಜೆಟ್|বাজেট|બજેટ|ميزانية|presupuesto|budget|الميزانية)/iu.test(normalized) && currency) {
      unit = currency;
    }
    let kind: NumericConstraint['kind'] = 'exact';
    if (MAX_BEFORE_RE.test(before)) kind = 'max';
    else if (MIN_BEFORE_RE.test(before)) kind = 'min';
    if (kind === 'exact' && MAX_AFTER_RE.test(after)) kind = 'max';
    else if (kind === 'exact' && MIN_AFTER_RE.test(after)) kind = 'min';
    out.push({ kind, value, unit, currency, start, end });
  }

  /* Ranges: “between ₹20,000 and ₹45,000”, “₹20,000 to ₹45,000”. Two figures
     joined by a range separator are ONE stated window — the lower bound and
     the upper bound — so a single figure inside it is compatible, not a
     contradiction. */
  for (let i = 0; i + 1 < out.length; i += 1) {
    const a = out[i];
    const b = out[i + 1];
    if (a.kind !== 'exact' || b.kind !== 'exact' || a.unit !== b.unit) continue;
    const betweenRaw = normalized.slice(a.end!, b.start!);
    /* “₹20,000 and ₹45,000” — the currency mark of the second figure sits
       inside the gap, so compare the gap on letters only. */
    const betweenWords = betweenRaw.replace(/[^\p{L}\p{M}]+/gu, ' ').trim().toLowerCase();
    const dashSep = /^(?:[–—]|-|\.\.){1,3}$/u.test(betweenRaw.replace(/[\s₹$€]/gu, ''));
    if (!RANGE_SEP_RE.test(betweenWords) && !dashSep) continue;
    const lead = normalized.slice(Math.max(0, a.start! - 30), a.start!).toLowerCase();
    const strongSep = /^(?:to|through|until)$/.test(betweenWords) || dashSep;
    const joined = strongSep || /between|from|range|बीच|दरम्यान|ನಡುವೆ|entre|zwischen|بين|થી|মধ্যে/.test(lead);
    if (!joined) continue;
    if (a.value <= b.value) {
      a.kind = 'min';
      b.kind = 'max';
    } else {
      a.kind = 'max';
      b.kind = 'min';
    }
  }
  return out;
}

export function parseDates(text: string): DateConstraint[] {
  const out: DateConstraint[] = [];
  /* Native digits are matched through a same-length ASCII copy; month names are
     matched on the copy too (letters are untouched), so offsets stay original. */
  const normalized = asciiDigits(text);
  /* Month alternation covers all thirteen languages (keeper: the longest name
     wins, so “मार्च” is never read as “मार”). The digit boundary keeps
     “December 2026” from becoming December 20th, and the day-first pattern
     accepts “30 December 2026”, “30th of December”, “15 de marzo”, “15. März”,
     “১৫ মার্চ” and “૧૫ માર્ચ”. */
  const monthAlt = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join('|');
  const suffix = '(?:st|nd|rd|th)?';
  const connectors = '(?:of|de|del|du|di|dã|તા|তার)?';
  const patterns: Array<{ re: RegExp; month: number; day: number; year: number }> = [
    { re: new RegExp(`(${monthAlt})\\s*(\\d{1,2})${suffix}(?!\\d)(?:,?\\s*(?:de\\s+|del\\s+|du\\s+)?(\\d{4}))?`, 'giu'), month: 1, day: 2, year: 3 },
    { re: new RegExp(`(\\d{1,2})${suffix}\\.?\\s*${connectors}\\s*(${monthAlt})(?!\\p{L})(?:,?\\s*(?:de\\s+|del\\s+|du\\s+)?(\\d{4}))?`, 'giu'), day: 1, month: 2, year: 3 },
  ];
  const seenSpans = new Set<number>();
  /* Spans already read by another pattern. A month-year match that sits inside
     one of them ("December 2026" inside "30 December 2026") is the same date, and
     counting it twice made two identical deadlines look contradictory. */
  const usedSpans: Array<[number, number]> = [];
  for (const { re, month: mi, day: di, year: yi } of patterns) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(normalized)) !== null) {
      if (m.index === re.lastIndex) re.lastIndex += 1;
      if (seenSpans.has(m.index)) continue;
      const month = MONTHS[m[mi].toLowerCase()];
      const day = Number(m[di]);
      const year = m[yi] ? Number(m[yi]) : undefined;
      if (month && day >= 1 && day <= 31) {
        seenSpans.add(m.index);
        usedSpans.push([m.index, m.index + m[0].length]);
        out.push({
          raw: text.slice(m.index, m.index + m[0].length),
          start: m.index, end: m.index + m[0].length,
          month, day, year,
          iso: year ? `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}` : undefined,
        });
      }
    }
  }
  /* Month + year without a day ("live by March 2027", "launch date is August
     2027"): a real deadline for a client, and previously invisible to the
     comparator because every pattern demanded a day number. Day is recorded as
     1 and `monthOnly` keeps it distinguishable from a stated 1st. */
  const monthYear = new RegExp(`(${monthAlt})\\s+(\\d{4})(?!\\d)`, 'giu');
  let m: RegExpExecArray | null;
  while ((m = monthYear.exec(normalized)) !== null) {
    if (seenSpans.has(m.index)) continue;
    if (usedSpans.some(([from, to]) => m!.index < to && m!.index + m![0].length > from)) continue;
    const month = MONTHS[m[1].toLowerCase()];
    const year = Number(m[2]);
    if (!month || year < 1990 || year > 2100) continue;
    seenSpans.add(m.index);
    out.push({
      raw: text.slice(m.index, m.index + m[0].length),
      start: m.index, end: m.index + m[0].length,
      month, day: 1, year, monthOnly: true,
      iso: `${year}-${String(month).padStart(2, '0')}`,
    });
  }

  const iso = /\b(\d{4})-(\d{2})-(\d{2})\b/g;
  while ((m = iso.exec(normalized)) !== null) {
    out.push({
      raw: text.slice(m.index, m.index + m[0].length),
      start: m.index, end: m.index + m[0].length,
      year: Number(m[1]), month: Number(m[2]), day: Number(m[3]), iso: m[0],
    });
  }
  /* 15/03/2027, 15.03.2027, 15-03-2027 — day-first, the order used by every
     language in this product except ISO. The year must be four digits so a
     decimal figure (“20.000”) is never read as a date. */
  const numeric = /\b(\d{1,2})[./-](\d{1,2})[./-](\d{4})\b/g;
  while ((m = numeric.exec(normalized)) !== null) {
    const [, d, mo, y] = m;
    const day = Number(d);
    const month = Number(mo);
    if (day < 1 || day > 31 || month < 1 || month > 12) continue;
    out.push({
      raw: text.slice(m.index, m.index + m[0].length),
      start: m.index, end: m.index + m[0].length,
      month, day, year: Number(y),
      iso: `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`,
    });
  }
  return out;
}

function polarityOf(req: Requirement): 'positive' | 'negative' {
  if (req.excluded || requirementDisposition(req) === 'excluded') return 'negative';
  return NEGATION_RE.test(req.text) ? 'negative' : 'positive';
}

function phaseOf(text: string): string | undefined {
  const m = PHASE_RE.exec(text);
  if (!m) return undefined;
  const label = m[0].toLowerCase().replace(/\s+/g, ' ').trim();
  return label;
}

function conditionOf(req: Requirement): string | undefined {
  if (req.condition) return req.condition;
  const m = CONDITION_RE.exec(req.text);
  return m ? m[0].toLowerCase().trim() : undefined;
}

function stakeholderOf(req: Requirement): string | undefined {
  const s = req.stakeholder?.trim().toLowerCase();
  return s || undefined;
}

function techEntity(text: string): string | undefined {
  const lower = ` ${text.toLowerCase()} `;
  for (const tech of TECH_TOKENS) {
    if (lower.includes(tech)) return tech;
  }
  return undefined;
}

/**
 * The *kind* of money a clause states.
 *
 * Every budget requirement used to share the single entity `budget`, so any two
 * figures in a request were compared: "we have ₹50,000 across marketing and
 * development" against "no more than ₹20,000 on the website", a monthly licence
 * against a one-off build budget, a ₹30,000 deposit against a ₹20,000 handover
 * payment. All of those were reported as contradictions. The client had said
 * something entirely consistent.
 *
 * The scope comes from the sentence, not the extracted phrase ("₹50,000" says
 * nothing on its own), which is why the context text is threaded through.
 */
/** Width of the neighbourhood inspected around a figure, in characters. */
const SCOPE_WINDOW = 90;

/**
 * A window of the sentence centred on the figure the requirement states.
 *
 * Scope used to be read from the whole sentence, so in "Marketing has ₹25,000
 * and development has ₹45,000" *both* figures inherited *both* workstream names
 * and the pair looked like one contradictory scope. Anchoring the window on the
 * figure is what makes the two statements independent again.
 */
function figureWindow(text: string, context: string): { window: string; at: number; end: number } {
  if (!context) return { window: text, at: 0, end: text.length };
  const needle = text.trim();
  let idx = needle ? context.indexOf(needle) : -1;
  if (idx < 0) {
    const figure = /(?:[$€£₹]\s*[\d,]+(?:\.\d+)?|[\d,]+\s*(?:rupees?|dollars?|euros?|pounds?|inr|usd|eur|gbp))/i.exec(needle);
    if (figure) idx = context.indexOf(figure[0]);
  }
  if (idx < 0) return { window: context, at: Math.floor(context.length / 2), end: Math.floor(context.length / 2) };
  /* Stay inside the clause the figure belongs to: "Users pay ₹99 per month.
     Build cost should not exceed ₹28,000." must not let the monthly price make
     the build ceiling look like a subscription. */
  let from = Math.max(0, idx - SCOPE_WINDOW);
  let to = Math.min(context.length, idx + needle.length + SCOPE_WINDOW);
  /* Comma boundaries count too, except inside a figure ("₹1,20,000"): each
     comma-separated statement carries its own qualifier, so "We have ₹2,00,000
     total for the launch, and the website share is ₹50,000" states two scopes. */
  const boundary = (i: number) => {
    if (context[i] === ',') return !(/\d/.test(context[i - 1] ?? '') && /\d/.test(context[i + 1] ?? ''));
    return /[.!?;\n]/.test(context[i]);
  };
  for (let i = idx - 1; i >= from; i -= 1) {
    if (boundary(i)) { from = i + 1; break; }
  }
  for (let i = idx + needle.length; i < to; i += 1) {
    if (boundary(i)) { to = i; break; }
  }
  return { window: context.slice(from, to), at: idx - from, end: idx - from + needle.length };
}

interface ScopeCue { key: string; at: number; end: number }

/** Characters between two spans (0 when they touch or overlap). */
function gap(a: { at: number; end: number }, b: { at: number; end: number }): number {
  if (b.at >= a.end) return b.at - a.end;
  if (a.at >= b.end) return a.at - b.end;
  return 0;
}

/** All scope cues inside the window, with the distance to the figure. */
function scopeCues(window: string): ScopeCue[] {
  const cues: ScopeCue[] = [];
  const push = (re: RegExp, key: string) => {
    const global = new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`);
    for (const m of window.matchAll(global)) {
      cues.push({ key, at: m.index ?? 0, end: (m.index ?? 0) + m[0].length });
    }
  };
  /* Only wording that says the money spans several things. A bare “total” used
     to open a separate scope, so "We have a budget of ₹25,000." and "The total
     cost will be ₹70,000." could never be compared. */
  push(/\b(?:in total|altogether|combined|all in|pot|pots|funds available|across|together)\b/i, 'budget:total');
  push(/\b(?:up ?front|up-front|advance|retainer fee)\b/i, 'budget:deposit:upfront');
  push(/\b(?:on|at)\s+(?:delivery|handover|completion|acceptance)\b/i, 'budget:deposit:delivery');
  push(/\b(?:deposit|instal?ment|instal?lment)\b/i, 'budget:deposit');
  push(/\b(?:share|slice|portion|allocation|allocated|earmarked|set aside|earmark)\b/i, 'budget:stream');
  push(/\b(?:per|each|every|a)\s+(?:month|year|week|quarter|day)\b|\bmonthly\b|\bannually\b|\bannual\b|\byearly\b|\brenewal\b/i, 'budget:recurring');
  push(/\b(?:marketing|advertising|ads|development|design|content|hosting|domain|licen[cs]e|seo|training|photography|operations)\b/i, 'budget:stream');
  push(/\b(?:budget|budgets)\b/i, 'budget');
  return cues;
}

/**
 * The *kind* of money a clause states.
 *
 * Every budget requirement used to share the single entity `budget`, so any two
 * figures in a request were compared: "we have ₹50,000 across marketing and
 * development" against "no more than ₹20,000 on the website", a monthly licence
 * against a one-off build budget, a ₹30,000 deposit against a ₹20,000 handover
 * payment. All of those were reported as contradictions. The client had said
 * something entirely consistent.
 *
 * The scope comes from the *nearest* cue to the figure, not from any cue in the
 * sentence: "Marketing has ₹25,000 and development has ₹45,000" states two
 * separate pots, and each figure must keep its own.
 */
function moneyScope(text: string, context = '', category: RequirementCategory = 'budget'): string {
  const figure = figureWindow(text, context || text);
  const { window } = figure;
  const cues = scopeCues(window)
    .map(cue => ({ ...cue, distance: gap(figure, cue) }))
    .sort((a, b) => a.distance - b.distance);
  const nearest = cues[0]?.key;

  /* The workstream name must be the one nearest the figure: the first match in
     the window made "Marketing has ₹25,000 and development has ₹45,000" give
     both figures the marketing pot, so the pair read as one contradictory
     budget instead of two funded workstreams. */
  const nearestWord = (re: RegExp): string | undefined => {
    const global = new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`);
    let best: { word: string; distance: number } | undefined;
    for (const m of window.matchAll(global)) {
      const start = m.index ?? 0;
      const distance = gap(figure, { at: start, end: start + m[0].length });
      if (!best || distance < best.distance) best = { word: m[1], distance };
    }
    return best?.word;
  };
  const named = nearestWord(/\b(hosting|licen[cs]e|domain|maintenance|support plan|subscription|retainer)\b/gi);
  const stream = nearestWord(/\b(marketing|advertising|ads|development|design|content|seo|training|photography|operations)\b/gi);

  if (category === 'commercial') {
    /* Customer-side pricing: the same figure rules, but never mixed with the
       build budget's own family of entities. */
    const recurring = nearest === 'budget:recurring';
    return recurring ? 'price:recurring' : nearest === 'budget:deposit' || nearest === 'budget:deposit:upfront' || nearest === 'budget:deposit:delivery'
      ? 'price:deposit'
      : 'price';
  }

  if (nearest === 'budget:deposit:upfront') return 'budget:deposit:upfront';
  if (nearest === 'budget:deposit:delivery') return 'budget:deposit:delivery';
  if (nearest === 'budget:deposit') return 'budget:deposit';
  if (nearest === 'budget:recurring') {
    return `budget:recurring:${named ? named.toLowerCase().replace(/\s+/g, '-') : 'other'}`;
  }
  if (nearest === 'budget:stream') {
    const name = stream ?? named ?? 'other';
    return `budget:stream:${name.toLowerCase().replace(/\s+/g, '-')}`;
  }
  if (nearest === 'budget:total') return 'budget:total';
  return 'budget';
}

function fixedEntity(category: RequirementCategory, text: string, context = ''): string | undefined {
  if (category === 'budget' || category === 'commercial') return moneyScope(text, context, category);
  if (category === 'timeline') return 'deadline';
  const businessContext = `${text} ${context}`;
  if (/\b(?:register(?:ed|ing|ation)?|sign[\s-]?up|create an account|account required|log(?:ged)? in|without an account|guest booking)\b/i.test(text)
      && /\b(?:book(?:ing)?|appointments?)\b/i.test(businessContext)) {
    return 'business:appointment-registration';
  }
  /* The action must be in the requirement itself. A short extracted
     audience/platform label may share a source sentence with a storage
     prohibition, but does not independently require data storage. Recognize
     nominal forms such as "permanent storage" and "data retention" too. */
  const dataSubject = text.match(/\b(patient|medical|user|customer|personal|health|booking|payment)\s+(?:records?|data|information|details)\b/i);
  const hasDataSubject = Boolean(dataSubject) || /\b(?:data|records?|information|details)\b/i.test(text);
  if (category !== 'audience' && category !== 'platform' && hasDataSubject
      && /\b(?:stor(?:e|es|ed|ing|age)|sav(?:e|es|ed|ing)|retain(?:s|ed|ing)?|retention|keep(?:s|ing)?|kept)\b/i.test(text)) {
    return `business:data-storage:${(dataSubject?.[1] ?? 'general').toLowerCase()}`;
  }
  /* ‘page-count’ only when the sentence states a NUMBER of pages. Every page
     requirement used to share this entity key, so “login page” and “report
     page” collided: the second one became invisible in version comparisons and
     the first was reported as ambiguous. */
  if (category === 'pages' && parseNumbers(text).some((n) => n.unit === 'pages')) return 'page-count';
  const tech = techEntity(text);
  if (tech) return tech;
  return undefined;
}

/**
 * Normalize one requirement.
 *
 * `contextText` is the sentence the requirement was taken from. Extraction
 * keeps only the matched money phrase (“₹45,000”), so the qualifier that makes
 * it a LIMIT (“the maximum budget is ₹45,000”) lives in the surrounding
 * sentence. Comparing figures against that sentence is what stops a maximum
 * and a figure below it being reported as a contradiction. Display text,
 * tokens and dates always come from the requirement itself.
 */

/**
 * Keep the *value* from the requirement's own text but take the *qualifier*
 * from its clause: extraction stores “₹45,000” for “The maximum budget is
 * ₹45,000”, and without the clause the figure looked like an exact amount
 * rather than a ceiling.
 */
function adoptLimitKinds(own: NumericConstraint[], fromClause: NumericConstraint[]): NumericConstraint[] {
  if (!fromClause.length) return own;
  return own.map(figure => {
    if (figure.kind !== 'exact') return figure;
    const match = fromClause.find(other => other.value === figure.value && other.unit === figure.unit && other.kind !== 'exact');
    return match ? { ...figure, kind: match.kind } : figure;
  });
}

export function normalizeRequirement(req: Requirement, contextText?: string): NormalizedRequirement {
  const tokens = contentTokens(req.text);
  const category = req.category;
  const entity = fixedEntity(category, req.text, contextText) ?? tokens[0] ?? category;
  /* Fixed categories key on their entity (budget / deadline / page-count) so a
     reworded figure compares as a modification, never as remove+add. */
  const fixedKey = entity === 'budget' || entity.startsWith('budget:') || entity === 'deadline'
    || entity.startsWith('business:') || entity === 'page-count';
  /* The first four content tokens alone collapsed “load within 2 seconds” and
     “load within 1 second” into ONE identity, so version comparison reported
     both statements as unchanged and publishing could keep two contradictory
     requirements. Six tokens plus the stated figures and dates keep a changed
     number a change, while a genuine rewording still lands on the same key. */
  const figures = parseNumbers(req.text).map((n) => `${n.value}${n.unit}`).join(',');
  const keyBase = fixedKey
    ? `${category}|${entity}|`
    : `${category}|${tokens.slice(0, 6).join(' ')}|${figures ? `${figures}|` : ''}`;
  const dates = parseDates(req.text);
  /* Figures are read from the requirement's own clause, never from the whole
     request: "Budget is 40000 rupees. Our maximum budget is 90000 rupees."
     used to give BOTH requirements a list of both numbers, so the pair could
     never disagree and a reworded ceiling was invisible to version comparison. */
  const span = req.evidence && Number.isFinite(req.evidence.start) && Number.isFinite(req.evidence.end)
    && req.evidence.end > req.evidence.start && contextText && req.evidence.end <= contextText.length
    ? contextText.slice(req.evidence.start, req.evidence.end)
    : (contextText ?? req.text);
  /* The requirement's own text when it names a figure (“₹45,000”), otherwise
     the clause it came from. Both requirements of "the budget is ₹20,000 and
     should be ₹45,000" used to inherit *both* figures, so the pair could never
     disagree. */
  const ownFigures = parseNumbers(req.text);
  const numberSource = ownFigures.length ? req.text : (span.trim() ? span : req.text);
  const numberDates = numberSource === req.text ? dates : parseDates(numberSource);
  return {
    id: req.id,
    category,
    entity,
    key: `${keyBase}${stakeholderOf(req) ?? ''}`,
    tokens,
    text: req.text,
    disposition: requirementDisposition(req),
    polarity: polarityOf(req),
    numbers: adoptLimitKinds(
      parseNumbers(numberSource, numberDates.map((d) => [d.start, d.end])),
      numberSource === req.text && span.trim() ? parseNumbers(span) : [],
    ),
    dates,
    stakeholder: stakeholderOf(req),
    condition: conditionOf(req),
    phase: phaseOf(req.text),
    context: contextText,
    // Evidence offsets point into the analysed source text; callers validate
    // against that original before displaying (see detect.ts sideOf).
    evidence: req.evidence,
    requirement: req,
  };
}

/** Stable scope key: category + content tokens + stakeholder (never random ids). */
export function stableRequirementKey(req: Requirement): string {
  return normalizeRequirement(req).key;
}

export interface NormalizedResponsibility {
  id: string;
  taskTokens: string[];
  owner: string | null;
  status: Responsibility['status'];
  text: string;
  evidence?: Responsibility['evidence'];
  responsibility: Responsibility;
}

export function normalizeResponsibility(r: Responsibility): NormalizedResponsibility {
  return {
    id: r.id,
    taskTokens: contentTokens(r.task),
    owner: r.owner ? r.owner.trim().toLowerCase() : null,
    status: r.status,
    text: r.task,
    evidence: r.evidence,
    responsibility: r,
  };
}

/** Deterministic content hash (fnv-1a) for stable record ids. */
export function contentHash(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}
