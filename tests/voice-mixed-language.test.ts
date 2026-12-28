/**
 * §4 — natural mixed-language conversations.
 *
 * The canonical example from the specification:
 *
 *   "I need an attendance website, budget twenty thousand hai,
 *    Kannada support ಬೇಕು, but payment gateway nahi chahiye."
 *   → Project: attendance website · Budget: ₹20,000 ·
 *     Feature: Kannada language support · Excluded: online payment gateway
 *
 * Asserted here: the reading is right, the transcript is untouched, every
 * reading points at real characters, and an inferred currency/negation is
 * disclosed instead of being presented as fact.
 */
import { describe, expect, it } from 'vitest';
import { interpretMixedRequest, summariseMixedRequest } from '../src/voice/mixed-language';

const CANONICAL =
  'I need an attendance website, budget twenty thousand hai, Kannada support ಬೇಕು, but payment gateway nahi chahiye.';

describe('the specification example', () => {
  const reading = interpretMixedRequest(CANONICAL);

  it('reads the project, budget, wanted feature and excluded feature', () => {
    expect(reading.project?.text).toBe('attendance website');
    expect(reading.budget?.amount).toBe(20_000);
    expect(reading.budget?.display).toBe('₹20,000');
    expect(reading.features.map((f) => f.text)).toEqual(['Kannada support']);
    expect(reading.exclusions.map((e) => e.text)).toEqual(['payment gateway']);
    expect(reading.exclusions[0]?.marker).toMatch(/nahi chahiye/);
  });

  it('keeps the transcript verbatim', () => {
    expect(reading.transcript).toBe(CANONICAL);
  });

  it('points every reading at real characters in the transcript', () => {
    const spans = [
      reading.project, reading.budget, ...reading.features, ...reading.exclusions, ...reading.conditions,
    ].filter(Boolean) as Array<{ spoken: string; start: number; end: number }>;
    expect(spans.length).toBeGreaterThan(3);
    for (const span of spans) {
      expect(CANONICAL.slice(span.start, span.end)).toBe(span.spoken);
    }
  });

  it('names the languages it saw and does not translate anything', () => {
    expect(reading.languages.map((l) => l.code)).toContain('kn');
    expect(reading.transcript).toContain('ಬೇಕು');
    expect(reading.transcript).toContain('nahi chahiye');
  });

  it('discloses the inferred currency and the exclusion instead of hiding them', () => {
    expect(reading.budget?.assumed).toBe(true);
    expect(reading.caveats.join(' ')).toMatch(/No currency was spoken/);
    expect(reading.caveats.join(' ')).toMatch(/read as an exclusion/);
  });

  it('summarises the reading for the panel', () => {
    const summary = summariseMixedRequest(reading);
    expect(summary).toContain('attendance website');
    expect(summary).toContain('₹20,000');
    expect(summary).toContain('1 feature');
  });
});

describe('language pairs', () => {
  it('Hindi + English', () => {
    const reading = interpretMixedRequest('Humein ek attendance website chahiye, budget bees hazaar hai, Kannada support bhi chahiye, payment gateway nahi chahiye.');
    expect(reading.project?.text).toBe('attendance website');
    expect(reading.budget?.amount).toBe(20_000);
    expect(reading.exclusions.map((e) => e.text)).toContain('payment gateway');
    expect(reading.languages.map((l) => l.code)).toContain('hi');
  });

  it('Kannada + English', () => {
    const reading = interpretMixedRequest('We need a booking app, budget twenty five thousand, Kannada support ಬೇಕು, login ಬೇಡ.');
    expect(reading.project?.text).toContain('booking app');
    expect(reading.budget?.amount).toBe(25_000);
    expect(reading.features.map((f) => f.text).join(' ')).toMatch(/Kannada support/);
    expect(reading.exclusions.map((e) => e.text)).toContain('login');
  });

  it('Tamil + English', () => {
    const reading = interpretMixedRequest('Enakku oru website venum, budget 20,000 rupees, login illa.');
    expect(reading.project?.text).toContain('website');
    expect(reading.budget?.display).toBe('₹20,000');
    expect(reading.budget?.assumed).toBe(false);
    expect(reading.exclusions.map((e) => e.text)).toEqual(['login']);
  });

  it('Telugu + English', () => {
    const reading = interpretMixedRequest('Naaku attendance app kavali, budget thirty thousand, payment gateway vaddu.');
    expect(reading.project?.text).toContain('attendance app');
    expect(reading.budget?.amount).toBe(30_000);
    expect(reading.exclusions.map((e) => e.text)).toEqual(['payment gateway']);
  });

  it('Hindi + Kannada + English in one breath', () => {
    const reading = interpretMixedRequest('I need a support portal, budget pachas hazaar, Kannada support ಬೇಕು aur Hindi support chahiye, payment gateway nahi chahiye.');
    expect(reading.project?.text).toContain('support portal');
    expect(reading.budget?.amount).toBe(50_000);
    const features = reading.features.map((f) => f.text).join(' | ');
    expect(features).toMatch(/Kannada support/);
    expect(features).toMatch(/Hindi support/);
    expect(reading.exclusions.map((e) => e.text)).toEqual(['payment gateway']);
  });
});

describe('numbers, dates and negative requirements', () => {
  it('reads figures with Indian grouping and does not mistake them for clauses', () => {
    const reading = interpretMixedRequest('Budget ₹1,50,000 hai, delivery 15 March 2027.');
    expect(reading.budget?.amount).toBe(150_000);
    expect(reading.values.some((value) => value.kind === 'date')).toBe(true);
  });

  it('keeps a conditional feature conditional', () => {
    const reading = interpretMixedRequest('Include a chat feature if the budget allows.');
    expect(reading.features.map((f) => f.text)).toEqual(['chat feature']);
    expect(reading.conditions.map((c) => c.text)).toEqual(['if budget allows']);
  });

  it('never treats an exclusion as a feature', () => {
    const reading = interpretMixedRequest('We need login and reports, but no online payments.');
    expect(reading.features.map((f) => f.text).join(' ')).toMatch(/login|reports/);
    expect(reading.exclusions.map((e) => e.text).join(' ')).toMatch(/online payments/);
  });

  it('does not invent a budget when none was spoken', () => {
    const reading = interpretMixedRequest('Humein ek website chahiye.');
    expect(reading.budget).toBeUndefined();
    expect(reading.caveats.join(' ')).not.toMatch(/₹/);
  });

  it('leaves plain English requests unchanged in meaning', () => {
    const reading = interpretMixedRequest('We need a dashboard with PDF export. The budget is $12,000.');
    expect(reading.project?.text).toContain('dashboard');
    expect(reading.budget?.currency).toBe('USD');
    expect(reading.features.map((f) => f.text).join(' ')).toMatch(/PDF export/);
    expect(reading.languages).toHaveLength(0);
  });
});
