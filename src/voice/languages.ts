/**
 * Language support matrix — §3.
 *
 * Every claim in this table is checkable, and each one is checked by
 * `tests/voice-languages.test.ts`:
 *
 *  - `manualSelection` — the reviewer can pick this language for the recogniser.
 *  - `readLanguage`    — the request interpreter reads *text* in this language,
 *    including the romanised form people type.
 *  - `recognition`     — the browser provider must accept the tag; whether it
 *    actually recognises the language is decided by the browser, not by us, so it
 *    is reported as `provider-dependent` and never as "supported".
 *  - `autoDetect`      — always `not-claimed`. The Web Speech API recognises one
 *    language per session and gives no confidence per language; claiming
 *    automatic language identification (or provider code-switching) would be
 *    untrue. What we do detect is the *text* language mix, after the words exist.
 */
import type { LocaleCode } from '../i18n';

export type RecognitionSupport = 'provider-dependent' | 'none';
export type AutoDetectClaim = 'not-claimed';

export interface LanguageSupport {
  code: LocaleCode;
  label: string;
  native: string;
  /** BCP-47 tag handed to the recogniser. */
  speechTag: string;
  manualSelection: boolean;
  /** The interpreter reads this language, native script and romanised. */
  readLanguage: boolean;
  recognition: RecognitionSupport;
  autoDetect: AutoDetectClaim;
  notes: string;
}

export const LANGUAGE_MATRIX: LanguageSupport[] = [
  { code: 'en', label: 'English', native: 'English', speechTag: 'en-IN', manualSelection: true, readLanguage: true, recognition: 'provider-dependent', autoDetect: 'not-claimed', notes: 'Baseline for every rule; other languages are read as additions on top of it.' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी', speechTag: 'hi-IN', manualSelection: true, readLanguage: true, recognition: 'provider-dependent', autoDetect: 'not-claimed', notes: 'Native and romanised (chahiye / nahi chahiye), Devanagari numerals and romanised numerals (bees hazaar).' },
  { code: 'kn', label: 'Kannada', native: 'ಕನ್ನಡ', speechTag: 'kn-IN', manualSelection: true, readLanguage: true, recognition: 'provider-dependent', autoDetect: 'not-claimed', notes: 'Requirement marker ಬೇಕು / beku, exclusion ಬೇಡ / beda.' },
  { code: 'ta', label: 'Tamil', native: 'தமிழ்', speechTag: 'ta-IN', manualSelection: true, readLanguage: true, recognition: 'provider-dependent', autoDetect: 'not-claimed', notes: 'வேண்டும் / venum, வேண்டாம் / venda.' },
  { code: 'te', label: 'Telugu', native: 'తెలుగు', speechTag: 'te-IN', manualSelection: true, readLanguage: true, recognition: 'provider-dependent', autoDetect: 'not-claimed', notes: 'కావాలి / kavali, వద్దు / vaddu.' },
  { code: 'ml', label: 'Malayalam', native: 'മലയാളം', speechTag: 'ml-IN', manualSelection: true, readLanguage: true, recognition: 'provider-dependent', autoDetect: 'not-claimed', notes: 'വേണം / venam, വേണ്ട / venda, illa.' },
  { code: 'mr', label: 'Marathi', native: 'मराठी', speechTag: 'mr-IN', manualSelection: true, readLanguage: true, recognition: 'provider-dependent', autoDetect: 'not-claimed', notes: 'हवे / havi, पाहिजे / pahije, नको / nako.' },
  { code: 'bn', label: 'Bengali', native: 'বাংলা', speechTag: 'bn-IN', manualSelection: true, readLanguage: true, recognition: 'provider-dependent', autoDetect: 'not-claimed', notes: 'Romanised markers lagbe / dorkar / chai na; Bengali script numerals read by the shared numeral rules.' },
  { code: 'gu', label: 'Gujarati', native: 'ગુજરાતી', speechTag: 'gu-IN', manualSelection: true, readLanguage: true, recognition: 'provider-dependent', autoDetect: 'not-claimed', notes: 'Romanised markers joiye / nathi joiye.' },
  { code: 'ar', label: 'Arabic', native: 'العربية', speechTag: 'ar-AE', manualSelection: true, readLanguage: false, recognition: 'provider-dependent', autoDetect: 'not-claimed', notes: 'Recogniser tag available; the request interpreter has no Arabic rules yet, so the transcript is kept verbatim and nothing is extracted. Right-to-left UI is covered by the RTL layout tests.' },
  { code: 'es', label: 'Spanish', native: 'Español', speechTag: 'es-ES', manualSelection: true, readLanguage: false, recognition: 'provider-dependent', autoDetect: 'not-claimed', notes: 'Recogniser tag available; interpreter rules not yet written. Transcript kept verbatim.' },
  { code: 'fr', label: 'French', native: 'Français', speechTag: 'fr-FR', manualSelection: true, readLanguage: false, recognition: 'provider-dependent', autoDetect: 'not-claimed', notes: 'Recogniser tag available; interpreter rules not yet written. Transcript kept verbatim.' },
  { code: 'de', label: 'German', native: 'Deutsch', speechTag: 'de-DE', manualSelection: true, readLanguage: false, recognition: 'provider-dependent', autoDetect: 'not-claimed', notes: 'Recogniser tag available; interpreter rules not yet written. Transcript kept verbatim.' },
];

export function languageSupport(code: string): LanguageSupport | undefined {
  return LANGUAGE_MATRIX.find((entry) => entry.code === code);
}

/** The honest one-line statement shown under the language picker. */
export function languageDisclosure(code: string): string {
  const entry = languageSupport(code);
  if (!entry) return 'This language is not in the matrix. The transcript is kept verbatim and nothing is extracted.';
  if (!entry.readLanguage) return `${entry.label} transcription depends on your browser. The request interpreter does not extract from ${entry.label} text yet, so the transcript is kept verbatim.`;
  return `${entry.label} is read by the request interpreter in native script and romanised form. Recognition itself is performed by your browser, which may refuse this language.`;
}
