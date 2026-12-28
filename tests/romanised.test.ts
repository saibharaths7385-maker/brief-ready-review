/**
 * P1-03 — Romanised / code-switched (Hinglish, Tanglish, Tenglish) input.
 *
 * What is asserted:
 *  - romanised Hindi/Tamil/Telugu is *identified* as such instead of being
 *    silently reported as English (the defect this suite was written for);
 *  - extraction says which rules actually ran (English rules, because the text
 *    is Latin script) rather than claiming the local table ran;
 *  - figures and dates spoken/typed in a romanised request are still found;
 *  - ordinary English is not mislabelled as an Indian language.
 * What is not asserted: recognition or understanding accuracy of romanised
 * speech — that needs real audio (V13, BLOCKED).
 */
import { describe, expect, it } from 'vitest';
import { detectLanguage, romanisedHits } from '../src/i18n/detect';
import { analyzeRequest } from '../src/engine/analyze';

const HINDI = [
  'Humein ek e-commerce website chahiye jisme product search ho. Budget 20,000 rupees hai aur deadline 15 January 2027 hai.',
  'Ek mobile app chahiye Android ke liye, payment gateway ke saath.',
  'Client bola ki budget 50,000 tak theek hai, login bhi chahiye.',
  'Admin panel banana hai jisme students ki attendance dikhe.',
  'Website pe report export karna hai, PDF format mein.',
  'Humein dashboard chahiye jisme sales ka graph ho, aur login bhi zaroori hai.',
  'Payment gateway integrate karna hai, aur student list bhi dikhani hai.',
];

const TAMIL = [
  'Enakku oru mobile app venum, login kooda venum. Budget 20000 rupees.',
  'Namma site ku product search venum, admin panel illa.',
  'Attendance report venum, PDF la kudunga.',
  'Payment gateway romba mukkiyam, students ku venum.',
  'Dashboard venum, sales graph kooda venum.',
  'Login illa, search venum, booking venum.',
];

const TELUGU = [
  'Naaku oka website kavali, payment gateway kuda kavali.',
  'Manchi dashboard kavali, login ledu.',
  'Students attendance report kavali, PDF lo ivvandi.',
  'Product search kavali, admin panel kuda kavali.',
  'Budget 45,000 rupees, delivery 15 January 2027 kavali, login kuda kavali.',
  'Login ledu kani payment gateway kavali.',
];

const ENGLISH = [
  'Build an online shop with product search and login.',
  'We need a dashboard for the finance team with a monthly report export.',
  'Our payment gateway must be tested with students before delivery and the budget is 30,000 dollars.',
];

describe('romanised detection', () => {
  it('identifies romanised Hindi without the Devanagari script', () => {
    for (const text of HINDI) {
      const detected = detectLanguage(text);
      expect(detected.code, text).toBe('hi');
      expect(detected.basis).toBe('romanised');
      expect(detected.romanised).toBe(true);
      expect(detected.label).toContain('romanised');
    }
  });

  it('identifies romanised Tamil and Telugu', () => {
    for (const text of TAMIL) {
      expect(detectLanguage(text).code, text).toBe('ta');
    }
    for (const text of TELUGU) {
      expect(detectLanguage(text).code, text).toBe('te');
    }
  });

  it('marks romanised input as mixed when English words are present', () => {
    /* Every sample carries English product words ("dashboard", "login"). */
    expect(detectLanguage(HINDI[0]!).mixed).toBe(true);
  });

  it('needs at least two markers, so one borrowed word is not a language claim', () => {
    expect(romanisedHits('The report needs a chahiye field')).toHaveLength(0);
    expect(detectLanguage('Add a login page to the website').code).toBe('en');
    /* One marker plus mostly English stays English — documented, not accidental. */
    expect(detectLanguage('The budget is 45,000 rupees, delivery 15 January 2027 kavali.').code).toBe('en');
  });

  it('leaves ordinary English alone', () => {
    for (const text of ENGLISH) {
      const detected = detectLanguage(text);
      expect(detected.code, text).toBe('en');
      expect(detected.romanised).toBeUndefined();
    }
  });
});

describe('romanised extraction', () => {
  it('runs the English rule table and says so, instead of reporting unsupported', () => {
    for (const text of [...HINDI, ...TAMIL, ...TELUGU]) {
      const analysis = analyzeRequest(text, null, 'p', 'en');
      expect(analysis.detectedLanguage?.romanised, text).toBe(true);
      expect(analysis.extractionLanguage, text).toBe('en');
      expect(analysis.requirements.length, text).toBeGreaterThan(0);
    }
  });

  it('still recovers figures and dates from a romanised request', () => {
    const analysis = analyzeRequest(HINDI[0]!, null, 'p', 'en');
    const texts = analysis.requirements.map(requirement => requirement.text).join(' | ');
    expect(texts).toContain('20,000');
    expect(texts).toMatch(/15 January 2027/);
  });

  it('keeps evidence quotes inside the original romanised text', () => {
    const text = HINDI[1]!;
    const analysis = analyzeRequest(text, null, 'p', 'en');
    for (const requirement of analysis.requirements) {
      const evidence = requirement.evidence;
      if (!evidence) continue;
      expect(text.slice(evidence.start, evidence.end)).toBe(evidence.sourceText ?? text.slice(evidence.start, evidence.end));
    }
  });

  it('does not invent a local-language extraction for romanised input', () => {
    const analysis = analyzeRequest(TAMIL[0]!, null, 'p', 'en');
    expect(analysis.extractionLanguage).not.toContain('ta');
  });
});

describe('script-mixed input', () => {
  it('detects Devanagari Hindi that also contains English words', () => {
    const text = 'हमें एक e-commerce website चाहिए जिसमें product search हो। Budget 20,000 rupees है।';
    const detected = detectLanguage(text);
    expect(detected.code).toBe('hi');
    expect(detected.mixed).toBe(true);
    const analysis = analyzeRequest(text, null, 'p', 'en');
    expect(analysis.extractionLanguage).toMatch(/hi/);
    expect(analysis.requirements.length).toBeGreaterThan(0);
  });
});
