/**
 * Multilingual core (Module 6 + M13 + genuine-extraction upgrade):
 *  - script/stopword detection for hi, kn, ta, bn, ar, es, mixed input
 *  - genuine Hindi & Kannada extraction: objectives, features, budgets,
 *    dates, constraints, responsibilities with EXACT original-language
 *    quotations and UTF-16 evidence offsets
 *  - report output language selectable independently of input language
 *  - honest behaviour for unsupported languages (empty analysis, no
 *    fabricated risks, one clear extraction-unavailable question)
 *  - Hindi/Kannada question + brief translation with English fallback
 *  - English brief generation stays byte-stable (no regression)
 */
import { describe, it, expect } from 'vitest';
import { detectLanguage, extractionSupported } from '../src/i18n/detect';
import { EXTRACTION_LANGUAGES } from '../src/engine/multilingual';
import { translate, translateOr, LOCALES, capabilityLabel } from '../src/i18n';
import { analyzeRequest } from '../src/engine/analyze';
import { createBrief } from '../src/services/brief';

const HINDI_REQUEST =
  'हमें एक ऑनलाइन स्टोर चाहिए जिसमें उत्पाद कैटलॉग और भुगतान हो। ' +
  'बजट ₹40,000 तक है। अंतिम तिथि 15 मार्च 2027 है। ' +
  'ऑनलाइन चैट सुविधा शामिल नहीं है। एक मॉडर्न डिज़ाइन चाहिए।';
const KANNADA_REQUEST =
  'ನಮಗೆ ಉತ್ಪನ್ನ ಕ್ಯಾಟಲಾಗ್ ಮತ್ತು ಪಾವತಿಯೊಂದಿಗೆ ಆನ್‌ಲೈನ್ ಸ್ಟೋರ್ ಬೇಕು। ' +
  'ಲಾಗಿನ್ ಮತ್ತು ಹುಡುಕಾಟ ಇರಬೇಕು। ಬಜೆಟ್ ₹40,000 ವರೆಗೆ। ಕೊನೆಯ ದಿನಾಂಕ 15 ಮಾರ್ಚ್ 2027।';
const TAMIL_REQUEST = 'மாணவர்களுக்கான வருகை பதிவு அமைப்பு தேவை.';
const BENGALI_REQUEST = 'শিক্ষকদের জন্য একটি উপস্থিতি ট্র্যাকিং সিস্টেম তৈরি করতে হবে।';
/* Gurmukhi has no extraction table: it is the language used to prove the
   honest "unsupported" path is still intact after bn/gu/ar/es/fr/de were added. */
const PUNJABI_REQUEST = 'ਸਾਨੂੰ ਵਿਦਿਆਰਥੀਆਂ ਲਈ ਹਾਜ਼ਰੀ ਟ੍ਰੈਕਿੰਗ ਸਿਸਟਮ ਚਾਹੀਦਾ ਹੈ।';
const ARABIC_REQUEST = 'نحتاج إلى متجر إلكتروني لبيع المنتجات.';
const SPANISH_REQUEST = 'Necesito una tienda en línea para clientes con precio y fecha de entrega.';

describe('language detection (M13 multilingual)', () => {
  it('detects Devanagari as Hindi and labels the script honestly', () => {
    const d = detectLanguage(HINDI_REQUEST);
    expect(d.code).toBe('hi');
    expect(d.label).toContain('Devanagari');
    expect(d.basis).toBe('script');
  });

  it('detects Kannada, Tamil, Bengali and Arabic by script', () => {
    expect(detectLanguage(KANNADA_REQUEST).code).toBe('kn');
    expect(detectLanguage(TAMIL_REQUEST).code).toBe('ta');
    expect(detectLanguage(BENGALI_REQUEST).code).toBe('bn');
    expect(detectLanguage(ARABIC_REQUEST).code).toBe('ar');
  });

  it('detects Spanish via stopword heuristics and English via ASCII', () => {
    expect(detectLanguage(SPANISH_REQUEST).code).toBe('es');
    const en = detectLanguage('Build a simple website for a bakery with a menu page.');
    expect(en.code).toBe('en');
    expect(extractionSupported(en.code)).toBe(true);
    expect(extractionSupported('hi')).toBe(true);
    expect(extractionSupported('kn')).toBe(true);
    expect(extractionSupported('mr')).toBe(true);
    /* Every language with a rule table is extraction-supported. The final round
       added bn, gu, ar, es, fr and de — the list is asserted in full so a table
       can never be added without wiring it in. */
    for (const code of EXTRACTION_LANGUAGES) expect(extractionSupported(code), code).toBe(true);
    expect(EXTRACTION_LANGUAGES).toHaveLength(13);
    /* Gurmukhi still has no table: the honest path must stay reachable. */
    expect(extractionSupported('pa')).toBe(false);
  });

  it('flags mixed-language input instead of picking one language silently', () => {
    const mixed = detectLanguage('हमें एक online store चाहिए जिसमें product catalog और shopping cart हो। checkout भी चाहिए। यह बहुत ज़रूरी है।');
    expect(mixed.code).toBe('hi');
    expect(mixed.mixed).toBe(true);
    expect(mixed.basis).toBe('mixed');
  });

  it('capability labels match the honesty contract for every locale', () => {
    for (const l of LOCALES) {
      expect(capabilityLabel(l.capability)).toBeTruthy();
      if (l.capability === 'full' || l.capability === 'extract') {
        /* claiming extraction rules ⇒ the engine must actually support it */
        expect(extractionSupported(l.code)).toBe(true);
      }
      if (l.capability === 'detection') {
        /* detection-only ⇒ never claims extraction or full support */
        expect(extractionSupported(l.code)).toBe(false);
        expect(l.capability).not.toBe('full');
      }
      if (l.code === 'hi' || l.code === 'kn') {
        /* this round's genuine extraction languages */
        expect(['full', 'extract']).toContain(l.capability);
      }
    }
    for (const code of ['mr', 'te', 'ta', 'ml', 'bn', 'gu', 'ar', 'es', 'fr', 'de']) {
      expect(LOCALES.find(l => l.code === code)?.capability, code).toBe('extract');
    }
    /* No locale may claim a capability the engine cannot back up. */
    for (const locale of LOCALES) {
      const claimsExtraction = locale.capability === 'full' || locale.capability === 'extract';
      expect(extractionSupported(locale.code), locale.code).toBe(claimsExtraction);
    }
  });
});

describe('unsupported languages (honest empty analysis, Punjabi)', () => {
  it('returns an empty analysis with one clear notice — no fabricated risks', () => {
    const analysis = analyzeRequest(PUNJABI_REQUEST, null, 'ref-pa', 'en');
    expect(analysis.detectedLanguage?.code).toBe('pa');
    expect(analysis.extractionLanguage).toBe('unsupported');
    expect(analysis.requirements.filter(r => r.source === 'client')).toHaveLength(0);
    expect(analysis.missing).toHaveLength(0);
    expect(analysis.risks).toHaveLength(0);
    expect(analysis.suggestions).toHaveLength(0);
    expect(analysis.ambiguities).toHaveLength(0);
    expect(analysis.stakeholders).toHaveLength(0);
    expect(analysis.responsibilities).toHaveLength(0);
    expect(analysis.readiness.score).toBe(0);
    expect(analysis.readiness.disclaimer).toContain('unsupported input language');
    expect(analysis.readiness.disclaimer).toContain('Bengali');
    expect(analysis.readiness.disclaimer).toContain('German');
    const notice = analysis.questions.filter(q => q.priority === 'critical');
    expect(notice).toHaveLength(1);
    expect(notice[0].text).toContain('not in a supported extraction language');
    expect(notice[0].text).toContain('Nothing was extracted');
  });

  it('keeps the English notice wording when the brief language is English', () => {
    const analysis = analyzeRequest(PUNJABI_REQUEST, null, 'ref-pa-en', 'en');
    const notice = analysis.questions.find(q =>
      q.text.includes('not in a supported extraction language'));
    expect(notice?.text).toContain('Nothing was extracted');
    expect(notice?.text).toContain('supported: English');
  });

  it('translates the notice when the report language is Hindi', () => {
    const analysis = analyzeRequest(PUNJABI_REQUEST, null, 'ref-pa-hi', 'hi');
    const notice = analysis.questions.find(q => q.text.includes('अनुवाद'));
    expect(notice?.priority).toBe('critical');
  });

  it('still analyses English normally alongside detection bookkeeping', () => {
    const analysis = analyzeRequest('Build a website with a contact form.', null, 'ref-en');
    expect(analysis.detectedLanguage?.code).toBe('en');
    expect(analysis.extractionLanguage).toBe('en');
    expect(analysis.requirements.length).toBeGreaterThan(0);
    expect(analysis.questions.some(q => q.text.includes('not in English'))).toBe(false);
  });
});

describe('genuine Hindi extraction (original-language quotations)', () => {
  const analysis = analyzeRequest(HINDI_REQUEST, null, 'ref-hi-ex', 'hi');

  it('extracts requirements in Hindi with extractionLanguage hi', () => {
    expect(analysis.extractionLanguage).toBe('hi');
    const client = analysis.requirements.filter(r => r.source === 'client');
    expect(client.length).toBeGreaterThanOrEqual(6);
  });

  it('every quotation matches its UTF-16 offsets exactly', () => {
    for (const req of analysis.requirements) {
      expect(req.evidence.quote.length).toBeGreaterThan(0);
      expect(HINDI_REQUEST.slice(req.evidence.start, req.evidence.end)).toBe(req.evidence.quote);
      expect(req.evidence.sourceRef).toBe('ref-hi-ex');
    }
  });

  it('preserves currency, dates, exclusions and vague language', () => {
    const texts = analysis.requirements.map(r => r.text).join(' | ');
    expect(texts).toContain('₹40,000');
    expect(texts).toContain('15 मार्च 2027');
    const excluded = analysis.requirements.find(r => r.excluded);
    expect(excluded?.text).toContain('चैट');
    expect(analysis.requirements.some(r => r.status === 'unclear')).toBe(true);
    expect(analysis.ambiguities.some(a => a.phrase.includes('मॉडर्न'))).toBe(true);
  });

  it('asks clarifying questions in Hindi when the report language is Hindi', () => {
    expect(analysis.missing.length).toBeGreaterThan(0);
    for (const q of analysis.questions) {
      expect(q.text.length).toBeGreaterThan(5);
      expect(q.text).not.toMatch(/^missing\.|^ambiguous\.|^brief\./);
    }
    /* audience/acceptance questions stay open for this request and must
       come out of the Hindi catalog — never raw keys, never English */
    const hindiQ = analysis.questions.find(q =>
      q.text.includes('ज़रूरतें') || q.text.includes('स्वीकार्य') || q.text.includes('कैसे'));
    expect(hindiQ).toBeTruthy();
    expect(hindiQ?.text).not.toMatch(/^missing\./);
  });
});

describe('genuine Kannada extraction (original-language quotations)', () => {
  const analysis = analyzeRequest(KANNADA_REQUEST, null, 'ref-kn-ex', 'kn');

  it('extracts requirements in Kannada with extractionLanguage kn', () => {
    expect(analysis.extractionLanguage).toBe('kn');
    const client = analysis.requirements.filter(r => r.source === 'client');
    expect(client.length).toBeGreaterThanOrEqual(4);
  });

  it('every quotation matches its UTF-16 offsets exactly', () => {
    for (const req of analysis.requirements) {
      expect(req.evidence.quote.length).toBeGreaterThan(0);
      expect(KANNADA_REQUEST.slice(req.evidence.start, req.evidence.end)).toBe(req.evidence.quote);
    }
  });

  it('preserves currency and dates verbatim', () => {
    const texts = analysis.requirements.map(r => r.text).join(' | ');
    expect(texts).toContain('₹40,000');
    expect(texts).toContain('15 ಮಾರ್ಚ್ 2027');
  });

  it('asks clarifying questions with Kannada templates', () => {
    expect(analysis.missing.length).toBeGreaterThan(0);
    const knQ = analysis.questions.find(q =>
      q.text.includes('ಬೇಕು') || q.text.includes('ಯಾವುದು') || q.text.includes('ಹೇಗೆ'));
    expect(knQ).toBeTruthy();
  });
});

describe('mixed-language input and independent output language', () => {
  it('records hi+en and extracts from both languages', () => {
    const mixed = 'Build a login page. इसमें सर्च भी चाहिए।';
    const analysis = analyzeRequest(mixed, null, 'ref-mixed', 'en');
    expect(analysis.extractionLanguage).toBe('hi+en');
    const texts = analysis.requirements.map(r => r.text).join(' | ');
    expect(texts).toContain('login');
    expect(texts).toContain('सर्च');
    for (const req of analysis.requirements) {
      expect(mixed.slice(req.evidence.start, req.evidence.end)).toBe(req.evidence.quote);
    }
  });

  it('English input + Hindi report language → Hindi questions, English extraction', () => {
    const analysis = analyzeRequest('Build a website with a contact form.', null, 'ref-out-hi', 'hi');
    expect(analysis.extractionLanguage).toBe('en');
    expect(analysis.missing.length).toBeGreaterThan(0);
    /* questions come from the Hindi catalog, not raw keys */
    expect(analysis.questions.some(q => /[ऀ-ॿ]/.test(q.text))).toBe(true);
    for (const q of analysis.questions) {
      expect(q.text).not.toMatch(/^missing\.|^ambiguous\./);
    }
  });

  it('Hindi input + English report language → English questions, Hindi extraction', () => {
    const analysis = analyzeRequest(HINDI_REQUEST, null, 'ref-out-en', 'en');
    expect(analysis.extractionLanguage).toBe('hi');
    expect(analysis.requirements.filter(r => r.source === 'client').length).toBeGreaterThan(0);
    const notice = analysis.questions.find(q => q.text.includes('not in English'));
    expect(notice).toBeUndefined();
    /* English templates: questions open with English interrogatives (a Hindi
       phrase may still appear inside — original terms are quoted, not translated) */
    expect(analysis.questions.some(q => /^(What|How|Who|Which|When|Where|Why)\b/.test(q.text))).toBe(true);
  });
});

describe('Hindi translation of questions and brief (with honest fallback)', () => {
  it('translates fixed clarification-question templates into Hindi', () => {
    const analysis = analyzeRequest(
      'हमें एक ऑनलाइन स्टोर चाहिए। बजट अभी तय नहीं है।',
      null, 'ref-hi-q', 'hi'
    );
    expect(analysis.questions.some(q => q.text === 'बजट सीमा या अधिकतम बजट क्या होना चाहिए?'
      || q.text === 'इस परियोजना को क्या हासिल करना चाहिए?')).toBe(true);
    for (const q of analysis.questions) {
      expect(q.text.length).toBeGreaterThan(5);
      expect(q.text).not.toMatch(/^missing\.|^ambiguous\.|^brief\./);
    }
  });

  it('translates brief section titles and sets language/dir metadata', () => {
    const analysis = analyzeRequest('Build a website with a contact form.', null, 'ref-b');
    const hi = createBrief(analysis, 'प्रोजेक्ट ब्रीफ', 'hi');
    expect(hi.language).toBe('hi');
    expect(hi.dir).toBe('ltr');
    expect(hi.sections[0].title).toBe('उद्देश्य');
    expect(hi.sections.some(s => s.title === 'अनसुलझे प्रश्न')).toBe(true);
    // original evidence quotations stay in the source language (never translated);
    // only the surrounding label is localised (स्रोत in Hindi).
    const confirmed = hi.sections.find(s => s.title === 'पुष्टि की गई आवश्यकताएँ');
    expect(confirmed?.content).toContain('“Build a website with a contact form.”');
    expect(confirmed?.content).toContain('स्रोत: “');
  });

  it('Kannada brief section titles come from the Kannada catalog', () => {
    const analysis = analyzeRequest(KANNADA_REQUEST, null, 'ref-kn-b', 'kn');
    const knBrief = createBrief(analysis, 'ಯೋಜನಾ ಸಾರಾಂಶ', 'kn');
    expect(knBrief.language).toBe('kn');
    expect(knBrief.sections[0].title).toBe('ಉದ್ದೇಶ');
    /* quotations stay in the original Kannada */
    const confirmed = knBrief.sections.find(s => s.title === 'ದೃಢೀಕರಿಸಿದ ಅಗತ್ಯತೆಗಳು');
    expect(confirmed?.content).toContain('“ನಮಗೆ');
    expect(confirmed?.content).toContain('ಮೂಲ: “');
  });

  it('Arabic briefs get rtl direction; missing translations fall back to visible English', () => {
    const analysis = analyzeRequest('Build a website with a contact form.', null, 'ref-ar');
    const ar = createBrief(analysis, 'Project Brief', 'ar');
    expect(ar.dir).toBe('rtl');
    expect(ar.language).toBe('ar');
    // no Arabic catalog this round → titles fall back to English, not to raw keys
    expect(ar.sections[0].title).toBe('Objective');
    /* French carries the translated core shell; a key it has not authored
       still falls back to English rather than showing a raw key. */
    expect(translate('fr', 'nav.analysis')).toBe('Studio d’analyse');
    expect(translateOr('fr', 'brief.section.budget', 'Budget')).toBe('Budget');
    expect(translate('hi', 'nav.analysis')).toBe('विश्लेषण स्टूडियो');
    expect(translateOr('hi', 'no.such.key', 'fallback text')).toBe('fallback text');
  });

  it('English brief output stays byte-stable (no translation side effects)', () => {
    const analysis = analyzeRequest('Build a website with a contact form.', null, 'ref-en-stable');
    const en = createBrief(analysis, 'Project Brief');
    expect(en.language).toBe('en');
    expect(en.sections[0].title).toBe('Objective');
    expect(en.sections.map(s => s.title)).toContain('Unresolved questions');
    expect(en.sections.map(s => s.title)).toContain('Risks (assessments)');
  });
});
