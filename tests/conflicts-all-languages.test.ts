/**
 * P0-04 — conflict detection in every extraction language.
 *
 * Contradictions are stated twice in the same message and must be found by the
 * real pipeline (detection → extraction → conflict engine), not by fixtures.
 * Each case keeps the client's own words and its own digit shapes so the test
 * fails if either the extraction table or the numeric parser regresses.
 */
import { describe, expect, it } from 'vitest';
import { analyzeRequest } from '../src/engine/analyze';
import { detectConflicts } from '../src/engine/conflicts';

const cases: Array<[string, string, string]> = [
  ['en', 'The budget is ₹20,000. The budget is ₹45,000.', 'budget'],
  ['hi', 'बजट ₹20,000 है। बजट ₹45,000 है।', 'budget'],
  ['kn', 'ಬಜೆಟ್ ₹20,000. ಬಜೆಟ್ ₹45,000.', 'budget'],
  ['mr', 'बजेट ₹20,000 आहे. बजेट ₹45,000 आहे.', 'budget'],
  ['te', 'బడ్జెట్ ₹20,000. బడ్జెట్ ₹45,000.', 'budget'],
  ['ta', 'பட்ஜெட் ₹20,000. பட்ஜெட் ₹45,000.', 'budget'],
  ['ml', 'ബജറ്റ് ₹20,000. ബജറ്റ് ₹45,000.', 'budget'],
  ['bn', 'বাজেট ₹২০,০০০। বাজেট ₹৪৫,০০০।', 'budget'],
  ['gu', 'બજેટ ₹૨૦,૦૦૦ છે. બજેટ ₹૪૫,૦૦૦ છે.', 'budget'],
  ['ar', 'الميزانية ₹٢٠٬٠٠٠. الميزانية ₹٤٥٬٠٠٠.', 'budget'],
  ['es', 'El presupuesto es 20.000 €. El presupuesto es 45.000 €.', 'budget'],
  ['fr', 'Le budget est de 20 000 €. Le budget est de 45 000 €.', 'budget'],
  ['de', 'Das Budget beträgt 20.000 €. Das Budget beträgt 45.000 €.', 'budget'],
];

describe('budget contradictions are detected in every language', () => {
  it.each(cases)('%s', (code, text) => {
    const analysis = analyzeRequest(text, null, 'm', 'en');
    expect(analysis.detectedLanguage?.code, `${code}: detection`).toBe(code);
    const budgets = analysis.requirements.filter(r => r.category === 'budget');
    expect(budgets.length, `${code}: budget requirements`).toBeGreaterThanOrEqual(2);
    const conflicts = detectConflicts(analysis.requirements, analysis.responsibilities ?? [], text);
    expect(conflicts.length, `${code}: conflicts`).toBeGreaterThan(0);
  });
});

describe('deadline contradictions are detected with localized dates and digits', () => {
  const dated: Array<[string, string]> = [
    ['en', 'The deadline is 15 March 2027. The deadline is 30 April 2027.'],
    ['bn', 'চূড়ান্ত তারিখ ১৫ মার্চ ২০২৭। চূড়ান্ত তারিখ ৩০ এপ্রিল ২০২৭।'],
    ['ar', 'الموعد النهائي ١٥ مارس ٢٠٢٧. الموعد النهائي ٣٠ أبريل ٢٠٢٧.'],
    ['es', 'La fecha límite es el 15 de marzo de 2027. La fecha límite es el 30 de abril de 2027.'],
    ['fr', 'La date limite est le 15 mars 2027. La date limite est le 30 avril 2027.'],
    ['de', 'Die Frist ist der 15. März 2027. Die Frist ist der 30. April 2027.'],
  ];

  it.each(dated)('%s', (code, text) => {
    const analysis = analyzeRequest(text, null, 'm', 'en');
    expect(analysis.detectedLanguage?.code, `${code}: detection`).toBe(code);
    const timelines = analysis.requirements.filter(r => r.category === 'timeline');
    expect(timelines.length, `${code}: timeline requirements`).toBeGreaterThanOrEqual(2);
    const conflicts = detectConflicts(analysis.requirements, analysis.responsibilities ?? [], text);
    expect(conflicts.length, `${code}: conflicts`).toBeGreaterThan(0);
  });
});

describe('a consistent multilingual request produces no invented conflict', () => {
  const consistent: Array<[string, string]> = [
    ['bn', 'বাজেট ₹২০,০০০। পেমেন্ট দরকার নেই।'],
    ['gu', 'બજેટ ₹૨૦,૦૦૦ છે. પેમેન્ટની જરૂર નથી.'],
    ['ar', 'الميزانية ₹٢٠٬٠٠٠. لا نحتاج الدفع.'],
    ['es', 'El presupuesto es 20.000 €. No necesitamos pago.'],
    ['fr', 'Le budget est de 20 000 €. Pas de paiement.'],
    ['de', 'Das Budget beträgt 20.000 €. Keine Zahlung.'],
  ];

  it.each(consistent)('%s', (code, text) => {
    const analysis = analyzeRequest(text, null, 'm', 'en');
    expect(analysis.detectedLanguage?.code, `${code}: detection`).toBe(code);
    expect(detectConflicts(analysis.requirements, analysis.responsibilities ?? [], text)).toHaveLength(0);
  });
});
