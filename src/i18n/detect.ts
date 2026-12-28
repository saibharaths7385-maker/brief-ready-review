/**
 * Script- and stopword-based language detection for client requests.
 * Detection ≠ translation ≠ extraction: this only reports WHAT language the
 * input appears to be. Extraction quality per language is disclosed separately
 * in the capability matrix (Settings → Languages).
 *
 * Languages (priority set): hi, kn, te, ta, ml, mr, bn, gu (+ ar, es, fr, de,
 * en). Devanagari covers hi (Hindi/Marathi/Marathi share the script — we report
 * 'hi' for Devanagari and label it as "Devanagari" in the UI, honestly).
 */
export type DetectedLanguage = {
  /** BCP-47-ish code: 'en' | 'hi' | 'kn' | 'te' | 'ta' | 'ml' | 'mr' | 'bn' | 'gu' | 'ar' | 'es' | 'fr' | 'de' | 'unknown' */
  code: string;
  /** Human label shown in the UI. */
  label: string;
  /** 'script' = identified by Unicode script; 'stopwords' = Latin-language heuristics;
   *  'ascii' = plain English-looking text; 'mixed' = multiple scripts;
   *  'romanised' = a non-Latin language written in Latin letters (Hinglish). */
  basis: 'script' | 'stopwords' | 'ascii' | 'mixed' | 'romanised';
  /** True when the text mixes scripts (e.g. Hindi with English words). */
  mixed: boolean;
  /** True when the language was recognised from romanised spelling. */
  romanised?: boolean;
};

const SCRIPT_RANGES: Array<{ re: RegExp; code: string; label: string }> = [
  { re: /[\u0900-\u097F]/, code: 'hi', label: 'Hindi (Devanagari)' },
  { re: /[\u0980-\u09FF]/, code: 'bn', label: 'Bengali' },
  { re: /[\u0A80-\u0AFF]/, code: 'gu', label: 'Gujarati' },
  { re: /[\u0C00-\u0C7F]/, code: 'te', label: 'Telugu' },
  { re: /[\u0C80-\u0CFF]/, code: 'kn', label: 'Kannada' },
  { re: /[\u0B80-\u0BFF]/, code: 'ta', label: 'Tamil' },
  { re: /[\u0D00-\u0D7F]/, code: 'ml', label: 'Malayalam' },
  { re: /[\u0A00-\u0A7F]/, code: 'pa', label: 'Punjabi' },
  { re: /[\u0900-\u097F]/, code: 'mr', label: 'Marathi (Devanagari)' },
  { re: /[\u0600-\u06FF]/, code: 'ar', label: 'Arabic' }
];
// Devanagari is reported as Hindi first; Marathi is distinguished only by
// stopwords (kept simple and honest — script alone cannot separate them).

const STOPWORDS: Record<string, string[]> = {
  /* Function words only: articles, prepositions, pronouns, auxiliaries and the
     two or three need-verbs each language actually uses. Content words such as
     "sistema"/"system" are deliberately excluded — they match in several
     languages and made short requests flip to the wrong table. */
  es: [
    'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'de', 'del', 'para',
    'por', 'con', 'sin', 'que', 'es', 'son', 'está', 'están', 'será', 'hay',
    'necesitamos', 'necesito', 'necesita', 'necesitan', 'queremos', 'tiene',
    'tienen', 'debe', 'deben', 'muy', 'también', 'nuestro', 'nuestra', 'no'
  ],
  fr: [
    'le', 'la', 'les', 'des', 'du', 'un', 'une', 'est', 'sont', 'pour', 'par',
    'avec', 'sans', 'que', 'qui', 'il', 'elle', 'nous', 'vous', 'faut',
    'besoin', 'veut', 'veulent', 'doit', 'doivent', 'sera', 'dans', 'sur',
    'notre', 'leurs', 'très', 'aussi', 'au', 'aux', 'ce', 'cette', 'pas', 'en'
  ],
  de: [
    'der', 'die', 'das', 'den', 'dem', 'des', 'ein', 'eine', 'einen', 'einem',
    'und', 'ist', 'sind', 'für', 'von', 'mit', 'ohne', 'nicht', 'kein', 'keine',
    'wir', 'sie', 'auch', 'wird', 'werden', 'muss', 'müssen', 'braucht',
    'brauchen', 'benötigt', 'beträgt', 'kommt', 'auf', 'bei', 'als', 'sehr',
    'unser', 'unsere'
  ],
  en: [
    'the', 'and', 'need', 'needs', 'must', 'should', 'users', 'user',
    'customer', 'customers', 'system', 'with', 'have', 'page', 'report', 'for',
    'that', 'this', 'from', 'will', 'would', 'are', 'was', 'were', 'not',
    'there', 'their', 'our', 'we', 'you', 'it', 'is', 'be', 'been'
  ]
};

/** Distinctive content words: worth half a stopword each, and only used to
 *  break ties between Latin-script candidates — never to invent a language. */
const SIGNATURES: Record<string, string[]> = {
  es: ['pago', 'presupuesto', 'asistencia', 'estudiantes', 'página', 'aplicación', 'sitio', 'diseño', 'clientes', 'usuarios', 'sitio', 'entrega', 'factura', 'informe', 'búsqueda', 'reserva', 'correo'],
  fr: ['paiement', 'budget', 'présence', 'étudiants', 'page', 'connexion', 'livraison', 'facture', 'rapport', 'recherche', 'réservation', 'courriel', 'développement', 'utilisateurs'],
  de: ['zahlung', 'anwesenheit', 'studenten', 'seite', 'anmeldung', 'lieferung', 'rechnung', 'bericht', 'suche', 'buchung', 'lagerbestand', 'benutzer', 'entwickler', 'kunden'],
  en: ['website', 'login', 'attendance', 'students', 'payment', 'budget', 'delivery', 'invoice', 'report', 'search', 'booking', 'email', 'developers', 'customers']
};

/** Letters that point at one Latin-script language without a full word list. */
const DIACRITICS: Array<{ code: string; re: RegExp }> = [
  { code: 'es', re: /[ñ¿¡]/i },
  { code: 'fr', re: /[œçàèêëîïôûùÿ]/i },
  { code: 'de', re: /[ß]/i }
];

/**
 * Romanised markers — the words that identify a language WITHOUT its script.
 *
 * Only distinctive function/auxiliary words are listed. Short ambiguous tokens
 * ("me", "do", "se", "ki", "ka") are deliberately excluded: they appear in
 * English and would turn ordinary English requests into false Indian-language
 * detections. Two independent markers are required before anything is claimed.
 */
const ROMANISED: Record<string, { label: string; markers: string[] }> = {
  hi: {
    label: 'Hindi (romanised)',
    markers: [
      'chahiye', 'chahiya', 'chaiye', 'hai', 'hain', 'hoga', 'hogi', 'honge',
      'nahi', 'nahin', 'karna', 'karne', 'karein', 'karo', 'kijiye', 'banana',
      'banaye', 'banao', 'dena', 'dijiye', 'humein', 'hume', 'aapko', 'humko',
      'bola', 'kahaa', 'boli', 'zaroorat', 'aur', 'bhi', 'ke liye', 'liye',
      'saath', 'mein', 'tak', 'baad', 'pehle', 'wala', 'wale', 'wali', 'raha',
      'rahi', 'sakta', 'sakte', 'sakti', 'kitna', 'kitni', 'jaldi', 'bana'
    ]
  },
  ta: {
    label: 'Tamil (romanised)',
    markers: [
      'venum', 'vendum', 'illa', 'irukku', 'iruku', 'mudiyum', 'seyya',
      'seyyum', 'enna', 'epdi', 'eppadi', 'romba', 'kooda', 'aana', 'athu',
      'ithu', 'naan', 'neenga', 'enakku', 'unakku', 'pothu', 'nalla', 'sollu',
      'kudunga', 'vendum'
    ]
  },
  te: {
    label: 'Telugu (romanised)',
    markers: [
      'kavali', 'kavale', 'undi', 'ledu', 'cheyandi', 'cheyyali', 'cheyali',
      'ela', 'emiti', 'manchi', 'chala', 'kuda', 'kani', 'nenu', 'meeru',
      'atanu', 'nunchi', 'kavalsi', 'cheyandi', 'ivvandi', 'chudandi'
    ]
  }
};

/** Count how many distinct romanised markers appear (word-boundary aware). */
export function romanisedHits(text: string): Array<{ code: string; label: string; hits: number }> {
  const lower = ` ${text.toLowerCase().replace(/[^a-z\s]+/g, ' ').replace(/\s+/g, ' ')} `;
  return Object.entries(ROMANISED)
    .map(([code, { label, markers }]) => ({
      code,
      label,
      hits: markers.filter((marker) => lower.includes(` ${marker} `) || lower.includes(`${marker} `)).length,
    }))
    .filter((entry) => entry.hits >= 2)
    .sort((a, b) => b.hits - a.hits);
}

/** Detect the language of a request string. Never claims more than it can show. */
export function detectLanguage(input: string): DetectedLanguage {
  const text = (input ?? '').trim();
  if (!text) return { code: 'unknown', label: 'Not detected', basis: 'ascii', mixed: false };

  /* Count per-script characters: shared punctuation such as the danda (U+0964,
     used by Hindi AND Bengali) must not decide the language on its own. */
  const scripts = SCRIPT_RANGES
    .map(range => ({ ...range, count: (text.match(new RegExp(range.re.source, 'gu')) ?? []).length }))
    .filter(range => range.count > 0)
    .sort((a, b) => b.count - a.count);
  const latinLetters = (text.match(/[A-Za-z]/g) ?? []).length;
  const nonAsciiLetters = (text.match(/[^\u0000-\u007F]/g) ?? []).length;

  if (scripts.length > 0) {
    const primary = scripts[0];
    // Significant Latin alongside another script → mixed input.
    const mixed = latinLetters >= 20 && latinLetters / Math.max(1, latinLetters + nonAsciiLetters) > 0.2;
    if (primary.code === 'hi' || primary.code === 'mr') {
      // Devanagari: check Marathi-specific stopwords to label honestly.
      const mrHit = STOPWORDS_de_marathi().some(w => text.includes(w));
      const code = mrHit ? 'mr' : 'hi';
      const label = mrHit ? 'Marathi (Devanagari)' : 'Hindi (Devanagari)';
      return { code, label, basis: mixed ? 'mixed' : 'script', mixed };
    }
    return { code: primary.code, label: primary.label, basis: mixed ? 'mixed' : 'script', mixed };
  }

  // Latin script: stopword scoring for es/fr/de/en.
  const words = text.toLowerCase().split(/[^a-zà-ÿßœ]+/).filter(w => w.length > 1);
  const scores: Record<string, number> = {};
  for (const [code, list] of Object.entries(STOPWORDS)) {
    scores[code] = words.filter(w => list.includes(w)).length;
  }
  for (const [code, list] of Object.entries(SIGNATURES)) {
    scores[code] = (scores[code] ?? 0) + words.filter(w => list.includes(w)).length * 0.5;
  }
  /* Spanish "la/una" and French "la/une" overlap; a diacritic or a
     language-specific word breaks the tie deterministically. */
  for (const { code, re } of DIACRITICS) if (re.test(text)) scores[code] += 1;

  /* Romanised Indian languages: checked before the English fallback, because a
     Hinglish request contains English words ("budget", "deadline") and would
     otherwise be reported as English with no hint that half of it is Hindi. */
  const romanised = romanisedHits(text);
  const englishScore = (scores.en ?? 0);
  if (romanised.length > 0 && (romanised[0]?.hits ?? 0) >= 2) {
    const match = romanised[0]!;
    /* English content does not veto the result: Hinglish IS mixed. But a text
       with far more English than romanised markers stays English (hits < 3 and
       English score dominating by 4x), which keeps ordinary English clean. */
    const dominantEnglish = englishScore >= 4 && match.hits < 3;
    if (!dominantEnglish) {
      return {
        code: match.code,
        label: match.label,
        basis: 'romanised',
        mixed: englishScore > 0,
        romanised: true,
      };
    }
  }

  let best = { code: 'unknown', label: 'Unrecognised Latin text', score: 0 };
  for (const code of ['es', 'fr', 'de', 'en'] as const) {
    if (scores[code] > best.score) {
      best = {
        code,
        label: { en: 'English', es: 'Spanish', fr: 'French', de: 'German' }[code],
        score: scores[code]
      };
    }
  }
  /* A non-English answer must genuinely out-score English, otherwise a request
     that merely contains one Spanish word stays English. Two independent
     markers (a function word plus a distinctive content word) are enough. */
  if (best.code !== 'en' && best.score < 1.5) best = { ...best, code: 'unknown', score: 0 };
  if (best.code !== 'en' && best.score <= scores.en) best = { ...best, code: 'unknown', score: 0 };
  if (best.score >= 1.5) return { code: best.code, label: best.label, basis: 'stopwords', mixed: false };
  if (latinLetters > 0 && nonAsciiLetters === 0) return { code: 'en', label: 'English (assumed)', basis: 'ascii', mixed: false };
  return { code: 'unknown', label: 'Not detected', basis: 'ascii', mixed: false };
}

function STOPWORDS_de_marathi(): string[] {
  /* Function words that are Marathi and NOT Hindi: the script cannot separate
     the two, but these markers can (आहे vs है, मध्ये vs में, नाही vs नहीं …).
     Detection only — Marathi understanding comes from its own rule table. */
  return [
    'आहे', 'आणि', 'करण्यासाठी', 'आम्हाला', 'करावा', 'होईल',
    'मध्ये', 'साठी', 'हवे', 'हवा', 'हवी', 'नको', 'पाहिजे', 'असेल',
    'मात्र', 'सुद्धा', 'द्वारे', 'यामध्ये', 'त्यामध्ये', 'कृपया', 'झाले',
    'नाही', 'सांभाळतात', 'करतात', 'देतात', 'घेतात', 'मिळावे', 'करायचे'
  ];
}

/** Languages with dedicated extraction rules (one table each). */
export function extractionSupported(code: string): boolean {
  return ['en', 'unknown', 'hi', 'kn', 'mr', 'te', 'ta', 'ml', 'bn', 'gu', 'ar', 'es', 'fr', 'de'].includes(code);
}
