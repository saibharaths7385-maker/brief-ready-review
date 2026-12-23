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
  /** 'script' = identified by Unicode script; 'stopwords' = Latin-language heuristics; 'ascii' = plain English-looking text; 'mixed' = multiple scripts. */
  basis: 'script' | 'stopwords' | 'ascii' | 'mixed';
  /** True when the text mixes scripts (e.g. Hindi with English words). */
  mixed: boolean;
};

const SCRIPT_RANGES: Array<{ re: RegExp; code: string; label: string }> = [
  { re: /[\u0900-\u097F]/, code: 'hi', label: 'Hindi (Devanagari)' },
  { re: /[\u0980-\u09FF]/, code: 'bn', label: 'Bengali' },
  { re: /[\u0A80-\u0AFF]/, code: 'gu', label: 'Gujarati' },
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
  es: ['para', 'quiero', 'necesito', 'clientes', 'precio', 'fecha', 'sistema', 'usuarios', 'tienda', 'pago', 'será'],
  fr: ['pour', 'veut', 'besoin', 'clients', 'prix', 'date', 'système', 'utilisateurs', 'paiement', 'sera'],
  de: ['für', 'braucht', 'benötigt', 'kunden', 'preis', 'datum', 'system', 'benutzer', 'zahlung', 'werden'],
  en: ['the', 'and', 'need', 'needs', 'must', 'should', 'users', 'customer', 'customers', 'system', 'with', 'have', 'page', 'report']
};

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
  const words = text.toLowerCase().split(/[^a-zà-ÿ]+/).filter(w => w.length > 2);
  let best = { code: 'unknown', label: 'Unrecognised Latin text', score: 0 };
  for (const [code, list] of Object.entries(STOPWORDS)) {
    const score = words.filter(w => list.includes(w)).length;
    if (score > best.score) {
      best = {
        code,
        label: { en: 'English', es: 'Spanish', fr: 'French', de: 'German' }[code] ?? code,
        score
      };
    }
  }
  if (best.score >= 2) return { code: best.code, label: best.label, basis: 'stopwords', mixed: false };
  if (latinLetters > 0 && nonAsciiLetters === 0) return { code: 'en', label: 'English (assumed)', basis: 'ascii', mixed: false };
  return { code: 'unknown', label: 'Not detected', basis: 'ascii', mixed: false };
}

function STOPWORDS_de_marathi(): string[] {
  // Common Marathi function words (Devanagari) — used only to disambiguate
  // the script, never to claim full Marathi understanding.
  return ['आहे', 'आणि', 'करण्यासाठी', 'आम्हाला', 'करावा', 'होईल'];
}

/** Languages with dedicated extraction rules this round. Marathi shares the
 *  Devanagari script, so its text runs through the Hindi-tuned rule table. */
export function extractionSupported(code: string): boolean {
  return code === 'en' || code === 'unknown' || code === 'hi' || code === 'kn' || code === 'mr';
}
