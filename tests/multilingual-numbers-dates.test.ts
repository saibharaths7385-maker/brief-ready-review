/**
 * P0-02 / P0-03 — locale-aware figures and dates.
 *
 * These are the cases the audit named as failing:
 *   - native-digit budgets (Arabic, Bengali, Gujarati) never produced a figure,
 *     so no contradiction between them was ever detected;
 *   - “20.000 €” (es/de) was read as 20 instead of 20000;
 *   - “20 000 €” (fr) was split into two figures.
 * Decimal handling for English (2.5, 1,234.56) must stay exactly as it was.
 */
import { describe, expect, it } from 'vitest';
import { figureValue, parseFigures } from '../src/engine/conflicts/numbers';
import { parseDates, parseNumbers } from '../src/engine/conflicts/normalize';

const values = (text: string) => parseFigures(text).map(f => f.value);

describe('figure parsing across locales', () => {
  it('reads ASCII comma-grouped amounts (unchanged behaviour)', () => {
    expect(values('The budget is ₹20,000.')).toEqual([20000]);
    expect(values('Budget ₹1,23,456 for phase one.')).toEqual([123456]);
  });

  it('reads native digits as the same amount', () => {
    expect(values('बजट ₹२०,००० है।')).toEqual([20000]);          // Devanagari
    expect(values('বাজেট ₹২০,০০০।')).toEqual([20000]);           // Bengali
    expect(values('બજેટ ₹૨૦,૦૦૦ છે.')).toEqual([20000]);          // Gujarati
    expect(values('الميزانية ₹٢٠٬٠٠٠.')).toEqual([20000]);         // Arabic-Indic
    expect(values('బడ్జెట్ ₹౨౦,౦౦౦.')).toEqual([20000]);          // Telugu
  });

  it('reads European dot grouping as thousands, not a decimal point', () => {
    expect(values('El presupuesto es 20.000 €.')).toEqual([20000]);   // es
    expect(values('Das Budget beträgt 20.000 €.')).toEqual([20000]); // de
    expect(values('El total es 20.000,50 €.')).toEqual([20000.5]);
  });

  it('reads French space grouping as one figure', () => {
    expect(values('Le budget est de 20 000 €.')).toEqual([20000]);
    expect(values('Le budget est de 20\u202F000 €.')).toEqual([20000]);
    expect(values('Le budget est de 20 000,50 €.')).toEqual([20000.5]);
  });

  it('keeps genuine decimals and mixed grouping intact', () => {
    expect(values('Load within 2.5 seconds.')).toEqual([2.5]);
    expect(values('The total is 1,234.56 USD.')).toEqual([1234.56]);
    expect(values('Pay 20,50 € today.')).toEqual([20.5]);
    expect(figureValue('10.00')).toBe(10);
  });

  it('reports offsets into the ORIGINAL string (native digits included)', () => {
    const text = 'বাজেট ₹২০,০০০ এবং সময়সীমা ১৫ মার্চ ২০২৭।';
    for (const figure of parseFigures(text)) {
      expect(text.slice(figure.start, figure.end)).toBe(figure.raw);
    }
    const numbers = parseNumbers(text, parseDates(text).map(d => [d.start, d.end] as [number, number]));
    expect(numbers.map(n => n.value)).toEqual([20000]);
    expect(numbers[0].currency).toBe('INR');
  });
});

describe('budget qualifiers still work with the new parser', () => {
  it('keeps max / min qualifiers', () => {
    expect(parseNumbers('The maximum budget is ₹45,000.').map(n => n.kind)).toEqual(['max']);
    expect(parseNumbers('At least ₹10,000 is needed.').map(n => n.kind)).toEqual(['min']);
    expect(parseNumbers('El presupuesto máximo es 20.000 €.').map(n => n.kind)).toEqual(['max']);
  });

  it('recognises currency written after the figure', () => {
    expect(parseNumbers('20.000 €')[0].currency).toBe('EUR');
    expect(parseNumbers('20 000 €')[0].currency).toBe('EUR');
    expect(parseNumbers('٤٥٬٠٠٠ ريال')[0].currency).toBe('INR');
  });

  it('keeps ranges as one window', () => {
    const window = parseNumbers('Budget between ₹20,000 and ₹45,000.');
    expect(window.map(n => n.kind)).toEqual(['min', 'max']);
  });
});

describe('dates across the thirteen languages', () => {
  const cases: Array<[string, string, string]> = [
    ['en', 'The deadline is 15 March 2027.', '2027-03-15'],
    ['hi', 'अंतिम तिथि 15 मार्च 2027 है।', '2027-03-15'],
    ['kn', 'ಕೊನೆಯ ದಿನಾಂಕ 15 ಮಾರ್ಚ್ 2027.', '2027-03-15'],
    ['bn', 'চূড়ান্ত তারিখ ১৫ মার্চ ২০২৭।', '2027-03-15'],
    ['gu', 'અંતિમ તારીખ ૧૫ માર્ચ ૨૦૨૭ છે.', '2027-03-15'],
    ['ar', 'الموعد النهائي ١٥ مارس ٢٠٢٧.', '2027-03-15'],
    ['es', 'La fecha límite es el 15 de marzo de 2027.', '2027-03-15'],
    ['fr', 'La date limite est le 15 mars 2027.', '2027-03-15'],
    ['de', 'Die Frist ist der 15. März 2027.', '2027-03-15'],
  ];

  it.each(cases)('%s reads its own month name and its own digits', (_code, text, iso) => {
    const dates = parseDates(text);
    expect(dates.some(d => d.iso === iso)).toBe(true);
    for (const date of dates) expect(text.slice(date.start, date.end)).toBe(date.raw);
  });

  it('reads day-first numeric dates with dot, slash and dash separators', () => {
    expect(parseDates('Lieferung 15.03.2027').some(d => d.iso === '2027-03-15')).toBe(true);
    expect(parseDates('Entrega 15/03/2027').some(d => d.iso === '2027-03-15')).toBe(true);
    expect(parseDates('التسليم ١٥/٠٣/٢٠٢٧').some(d => d.iso === '2027-03-15')).toBe(true);
  });

  it('never invents a date from an amount', () => {
    expect(parseDates('El presupuesto es 20.000 €.')).toEqual([]);
    expect(parseDates('Das Budget beträgt 20.000 €.')).toEqual([]);
  });
});
