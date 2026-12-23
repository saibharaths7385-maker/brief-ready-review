/**
 * Multilingual core (Module 6 + M13):
 *  - script/stopword detection for hi, ta, bn, ar, es, mixed input
 *  - honest behaviour for non-English input (extraction-unavailable question)
 *  - Hindi question + brief translation with English fallback
 *  - English brief generation stays byte-stable (no regression)
 * Expectations are human-reviewable: each asserts what a Hindi reader can verify.
 */
import { describe, it, expect } from 'vitest';
import { detectLanguage, extractionSupported } from '../src/i18n/detect';
import { translate, translateOr, LOCALES, capabilityLabel } from '../src/i18n';
import { analyzeRequest } from '../src/engine/analyze';
import { createBrief } from '../src/services/brief';

const HINDI_REQUEST = 'हमें एक ऑनलाइन स्टोर चाहिए जिसमें उत्पाद कैटलॉग और भुगतान हो। बजट अभी तय नहीं है।';
const TAMIL_REQUEST = 'மாணவர்களுக்கான வருகை பதிவு அமைப்பு தேவை.';
const BENGALI_REQUEST = 'শিক্ষকদের জন্য একটি উপস্থিতি ট্র্যাকিং সিস্টেম তৈরি করতে হবে।';
const ARABIC_REQUEST = 'نحتاج إلى متجر إلكتروني لبيع المنتجات.';
const SPANISH_REQUEST = 'Necesito una tienda en línea para clientes con precio y fecha de entrega.';

describe('language detection (M13 multilingual)', () => {
  it('detects Devanagari as Hindi and labels the script honestly', () => {
    const d = detectLanguage(HINDI_REQUEST);
    expect(d.code).toBe('hi');
    expect(d.label).toContain('Devanagari');
    expect(d.basis).toBe('script');
  });

  it('detects Tamil, Bengali and Arabic by script', () => {
    expect(detectLanguage(TAMIL_REQUEST).code).toBe('ta');
    expect(detectLanguage(BENGALI_REQUEST).code).toBe('bn');
    expect(detectLanguage(ARABIC_REQUEST).code).toBe('ar');
  });

  it('detects Spanish via stopword heuristics and English via ASCII', () => {
    expect(detectLanguage(SPANISH_REQUEST).code).toBe('es');
    const en = detectLanguage('Build a simple website for a bakery with a menu page.');
    expect(en.code).toBe('en');
    expect(extractionSupported(en.code)).toBe(true);
    expect(extractionSupported('hi')).toBe(false);
  });

  it('flags mixed-language input instead of picking one language silently', () => {
    const mixed = detectLanguage('हमें एक online store चाहिए जिसमें product catalog और shopping cart हो। checkout भी चाहिए। यह बहुत ज़रूरी है।');
    expect(mixed.code).toBe('hi');
    expect(mixed.mixed).toBe(true);
    expect(mixed.basis).toBe('mixed');
  });

  it('never claims extraction support it does not have', () => {
    for (const l of LOCALES) {
      if (l.code !== 'en') expect(l.capability).not.toBe('full');
      expect(capabilityLabel(l.capability)).toBeTruthy();
    }
  });
});

describe('non-English requests (honest engine behaviour)', () => {
  it('records detection and asks the extraction-unavailable question instead of silently returning nothing', () => {
    const analysis = analyzeRequest(HINDI_REQUEST, null, 'ref-hi', 'hi');
    expect(analysis.detectedLanguage?.code).toBe('hi');
    expect(analysis.requirements.filter(r => r.source === 'client')).toHaveLength(0);
    const notice = analysis.questions.find(q => q.text.includes('अनुवाद') || q.text.includes('not in English'));
    expect(notice).toBeTruthy();
    expect(notice?.priority).toBe('critical');
  });

  it('keeps the English notice wording when the brief language is English', () => {
    const analysis = analyzeRequest(HINDI_REQUEST, null, 'ref-hi-en', 'en');
    const notice = analysis.questions.find(q => q.text.includes('not in English'));
    expect(notice?.text).toContain('Translate it to English first');
  });

  it('still analyses English normally alongside detection bookkeeping', () => {
    const analysis = analyzeRequest('Build a website with a contact form.', null, 'ref-en');
    expect(analysis.detectedLanguage?.code).toBe('en');
    expect(analysis.requirements.length).toBeGreaterThan(0);
    expect(analysis.questions.some(q => q.text.includes('not in English'))).toBe(false);
  });
});

describe('Hindi translation of questions and brief (with honest fallback)', () => {
  it('translates fixed clarification-question templates into Hindi', () => {
    const analysis = analyzeRequest(HINDI_REQUEST, null, 'ref-hi-q', 'hi');
    expect(analysis.questions.some(q => q.text === 'बजट सीमा या अधिकतम बजट क्या होना चाहिए?'
      || q.text === 'इस परियोजना को क्या हासिल करना चाहिए?')).toBe(true);
    // every question is non-empty text (no raw keys ever leak into output)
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

  it('Arabic briefs get rtl direction; missing translations fall back to visible English', () => {
    const analysis = analyzeRequest('Build a website with a contact form.', null, 'ref-ar');
    const ar = createBrief(analysis, 'Project Brief', 'ar');
    expect(ar.dir).toBe('rtl');
    expect(ar.language).toBe('ar');
    // no Arabic catalog this round → titles fall back to English, not to raw keys
    expect(ar.sections[0].title).toBe('Objective');
    expect(translate('fr', 'nav.analysis')).toBe('Analysis studio');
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

