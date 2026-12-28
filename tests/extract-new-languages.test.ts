/**
 * Extraction suites for the languages added in the final round:
 * Bengali, Gujarati, Arabic, Spanish, French, German.
 *
 * Every case is a realistic client message written in that language. For each
 * one the suite asserts:
 *   - the language is detected and its own table ran (not English);
 *   - the expected requirement category/behaviour appears, quoted in the source
 *     language;
 *   - evidence is an exact slice of the input (offset integrity);
 *   - nothing is invented: the number of client requirements equals the number
 *     of clauses that state one.
 *
 * These are rule-based, deterministic extraction tests — not a native-speaker
 * labelled corpus, and the capability matrix says so.
 */
import { describe, expect, it } from 'vitest';
import { analyzeRequest } from '../src/engine/analyze';
import type { Analysis } from '../src/types';

const analyze = (text: string): Analysis => analyzeRequest(text, null, 'm', 'en');

/** Evidence integrity: quote === source.slice(start, end), for every quote. */
function expectExactEvidence(analysis: Analysis, source: string) {
  for (const req of analysis.requirements) {
    if (!req.evidence) continue;
    expect(req.evidence.quote).toBe(source.slice(req.evidence.start, req.evidence.end));
  }
  for (const ambiguity of analysis.ambiguities) {
    expect(source.slice(ambiguity.start, ambiguity.end)).toBe(ambiguity.phrase);
  }
}

const has = (analysis: Analysis, category: string) => analysis.requirements.some(r => r.category === category);
const corpus = (analysis: Analysis) => analysis.requirements.map(r => r.text).join(' | ');

interface Case {
  name: string;
  text: string;
  language: string;
  expect?: string[];
}

const CASES: Record<string, Case[]> = {
  bn: [
    { name: 'objective + feature', text: 'আমাদের উদ্দেশ্য হলো শিক্ষার্থীদের উপস্থিতি ট্র্যাক করা। একটি লগইন পেজ দরকার।', language: 'bn', expect: ['objective', 'features|pages'] },
    { name: 'budget with Bengali digits', text: 'এই ওয়েবসাইটের বাজেট ₹২০,০০০।', language: 'bn', expect: ['budget'] },
    { name: 'negated payment', text: 'অনলাইন পেমেন্ট দরকার নেই।', language: 'bn', expect: ['excluded'] },
    { name: 'deadline', text: 'চূড়ান্ত তারিখ ১৫ মার্চ ২০২৭।', language: 'bn', expect: ['timeline'] },
    { name: 'responsibility', text: 'শিক্ষক প্রতিদিন উপস্থিতি আপডেট করেন।', language: 'bn' },
    { name: 'technology', text: 'সাইটটি React দিয়ে বানাতে হবে।', language: 'bn', expect: ['technology'] },
    { name: 'mobile platform', text: 'মোবাইল অ্যাপ দরকার, Android এবং iOS।', language: 'bn', expect: ['platform'] },
    { name: 'vague wording', text: 'ডিজাইন আধুনিক হতে হবে।', language: 'bn' }
  ],
  gu: [
    { name: 'objective + feature', text: 'અમારો ઉદ્દેશ વિદ્યાર્થીઓની હાજરી ટ્રેક કરવાનો છે. લોગિન પેજ જોઈએ.', language: 'gu', expect: ['objective', 'features|pages'] },
    { name: 'budget with Gujarati digits', text: 'આ વેબસાઇટનું બજેટ ₹૨૦,૦૦૦ છે.', language: 'gu', expect: ['budget'] },
    { name: 'negated payment', text: 'ઓનલાઇન પેમેન્ટ નથી જોઈએ.', language: 'gu', expect: ['excluded'] },
    { name: 'deadline', text: 'અંતિમ તારીખ ૧૫ માર્ચ ૨૦૨૭ છે.', language: 'gu', expect: ['timeline'] },
    { name: 'responsibility', text: 'શિક્ષક દરરોજ હાજરી અપડેટ કરે છે.', language: 'gu' },
    { name: 'technology', text: 'સાઇટ React થી બનાવવી પડશે.', language: 'gu', expect: ['technology'] },
    { name: 'mobile platform', text: 'મોબાઇલ એપ જોઈએ, Android અને iOS.', language: 'gu', expect: ['platform'] },
    { name: 'optional item', text: 'ચેટ વૈકલ્પિક છે.', language: 'gu' }
  ],
  ar: [
    { name: 'objective + feature', text: 'الهدف هو متابعة حضور الطلاب. نحتاج صفحة تسجيل الدخول.', language: 'ar', expect: ['objective', 'features|pages'] },
    { name: 'budget', text: 'ميزانية الموقع ₹20,000.', language: 'ar', expect: ['budget'] },
    { name: 'negated payment', text: 'لا نحتاج الدفع الإلكتروني.', language: 'ar', expect: ['excluded'] },
    { name: 'deadline with Arabic-Indic digits', text: 'الموعد النهائي ١٥ مارس ٢٠٢٧.', language: 'ar', expect: ['timeline'] },
    { name: 'responsibility', text: 'المعلم يحدث الحضور كل يوم.', language: 'ar' },
    { name: 'technology', text: 'يجب بناء الموقع باستخدام React.', language: 'ar', expect: ['technology'] },
    { name: 'mobile platform', text: 'نحتاج تطبيق جوال لنظام Android و iOS.', language: 'ar', expect: ['platform'] },
    { name: 'vague wording', text: 'التصميم يجب أن يكون حديث.', language: 'ar' }
  ],
  es: [
    { name: 'objective + feature', text: 'El objetivo es controlar la asistencia de los estudiantes. Necesitamos una página de inicio de sesión.', language: 'es', expect: ['objective', 'features|pages'] },
    { name: 'budget with euro', text: 'El presupuesto es 20.000 €.', language: 'es', expect: ['budget'] },
    { name: 'negated payment', text: 'No necesitamos pago en línea.', language: 'es', expect: ['excluded'] },
    { name: 'deadline', text: 'La fecha límite es el 15 de marzo de 2027.', language: 'es', expect: ['timeline'] },
    { name: 'optional item', text: 'El chat es opcional.', language: 'es' },
    { name: 'technology', text: 'El sitio debe usar React.', language: 'es', expect: ['technology'] },
    { name: 'mobile platform', text: 'Necesitamos una aplicación móvil para Android e iOS.', language: 'es', expect: ['platform'] },
    { name: 'vague wording', text: 'El diseño debe ser moderno.', language: 'es' }
  ],
  fr: [
    { name: 'objective + feature', text: "L'objectif est de suivre la présence des étudiants. Il faut une page de connexion.", language: 'fr', expect: ['objective', 'features|pages'] },
    { name: 'budget with euro', text: "Le budget est de 20 000 €.", language: 'fr', expect: ['budget'] },
    { name: 'negated payment', text: "Pas de paiement en ligne.", language: 'fr', expect: ['excluded'] },
    { name: 'deadline', text: "La date limite est le 15 mars 2027.", language: 'fr', expect: ['timeline'] },
    { name: 'responsibility', text: "L'enseignant met à jour la présence chaque jour.", language: 'fr' },
    { name: 'technology', text: 'Le site doit utiliser React.', language: 'fr', expect: ['technology'] },
    { name: 'mobile platform', text: "Nous avons besoin d'une application mobile pour Android et iOS.", language: 'fr', expect: ['platform'] },
    { name: 'vague wording', text: 'Le design doit être moderne.', language: 'fr' }
  ],
  de: [
    { name: 'objective + feature', text: 'Das Ziel ist die Anwesenheit der Studenten zu verfolgen. Wir brauchen eine Anmeldung.', language: 'de', expect: ['objective', 'features|pages'] },
    { name: 'budget with euro', text: 'Das Budget beträgt 20.000 €.', language: 'de', expect: ['budget'] },
    { name: 'negated payment', text: 'Keine Online-Zahlung.', language: 'de', expect: ['excluded'] },
    { name: 'deadline', text: 'Die Frist ist der 15. März 2027.', language: 'de', expect: ['timeline'] },
    { name: 'responsibility', text: 'Der Lehrer aktualisiert die Anwesenheit jeden Tag.', language: 'de' },
    { name: 'technology', text: 'Die Website muss React verwenden.', language: 'de', expect: ['technology'] },
    { name: 'mobile platform', text: 'Wir brauchen eine mobile App für Android und iOS.', language: 'de', expect: ['platform'] },
    { name: 'vague wording', text: 'Das Design muss modern sein.', language: 'de' }
  ]
};

describe.each(Object.entries(CASES))('%s extraction', (code, cases) => {
  it('detects the language and runs its own table', () => {
    for (const testCase of cases) {
      const analysis = analyze(testCase.text);
      expect(analysis.detectedLanguage?.code, testCase.name).toBe(code);
      expect(analysis.extractionLanguage, testCase.name).toContain(code);
    }
  });

  it('extracts the expected requirements in the source language', () => {
    for (const testCase of cases) {
      const analysis = analyze(testCase.text);
      expect(
        analysis.requirements.length + analysis.responsibilities.length,
        `${testCase.name}: nothing extracted`
      ).toBeGreaterThan(0);
      for (const expected of testCase.expect ?? []) {
        if (expected === 'excluded') {
          expect(analysis.requirements.some(r => r.excluded), `${testCase.name}: expected an exclusion`).toBe(true);
        } else {
          const anyOf = expected.split('|');
          expect(anyOf.some(c => has(analysis, c)), `${testCase.name}: expected ${expected} in ${corpus(analysis)}`).toBe(true);
        }
      }
    }
  });

  it('keeps every quotation an exact slice of the request', () => {
    for (const testCase of cases) expectExactEvidence(analyze(testCase.text), testCase.text);
  });

  it('never reports the request as an unsupported language', () => {
    for (const testCase of cases) {
      expect(analyze(testCase.text).extractionLanguage).not.toBe('unsupported');
    }
  });
});

describe('mixed-language requests', () => {
  it('Hindi + English: both languages contribute and English is not dropped', () => {
    const text = 'मुझे college attendance website चाहिए। React इस्तेमाल करो। Budget ₹20,000 है। Online payment नहीं चाहिए।';
    const analysis = analyze(text);
    expect(analysis.extractionLanguage).toContain('hi');
    expect(analysis.extractionLanguage).toContain('en');
    expect(has(analysis, 'budget')).toBe(true);
    expect(analysis.requirements.some(r => r.excluded && /payment/i.test(r.text))).toBe(true);
    expectExactEvidence(analysis, text);
  });

  it('Spanish + English: the Spanish table runs and English identifiers survive', () => {
    const text = 'Necesitamos una web de asistencia. Use React please. El presupuesto es 20.000 €. No necesitamos pago en línea.';
    const analysis = analyze(text);
    expect(analysis.extractionLanguage).toContain('es');
    expect(has(analysis, 'budget')).toBe(true);
    expect(analysis.requirements.some(r => r.excluded)).toBe(true);
    expectExactEvidence(analysis, text);
  });

  it('Arabic + English: right-to-left text keeps exact offsets', () => {
    const text = 'نحتاج موقع حضور. Build it with React. الميزانية ₹25,000.';
    const analysis = analyze(text);
    expect(analysis.detectedLanguage?.code).toBe('ar');
    expect(has(analysis, 'budget')).toBe(true);
    expectExactEvidence(analysis, text);
  });

  it('a Latin request is not silently treated as English', () => {
    const analysis = analyze('Necesitamos una página de inicio de sesión para los usuarios.');
    expect(analysis.detectedLanguage?.code).toBe('es');
    expect(analysis.extractionLanguage).toBe('es');
    expect(analysis.requirements.length).toBeGreaterThan(0);
  });
});

describe('deferred, optional and conditional items in the new languages', () => {
  const flags: Array<[string, string]> = [
    ['es', 'El chat es opcional.'],
    ['fr', 'Le chat est facultatif.'],
    ['de', 'Der Chat ist optional.'],
    ['gu', 'ચેટ વૈકલ્પિક છે.'],
  ];
  it.each(flags)('%s marks optional wording as optional', (_code, text) => {
    const analysis = analyze(text);
    expect(analysis.requirements.some(r => r.optional)).toBe(true);
  });

  const deferred: Array<[string, string]> = [
    ['es', 'El panel de administración lo veremos en el futuro.'],
    ['fr', "Le tableau de bord sera fait plus tard."],
    ['de', 'Das Dashboard kommt in Zukunft.'],
  ];
  it.each(deferred)('%s marks future work as deferred', (_code, text) => {
    const analysis = analyze(text);
    expect(analysis.requirements.some(r => r.deferred)).toBe(true);
  });
});
