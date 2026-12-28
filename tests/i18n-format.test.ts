/**
 * Locale formatting contract.
 *
 * The risk this suite guards against is silent fabrication: an amount shown in
 * the wrong grouping, a currency implied rather than printed, a date that
 * disappears in one locale, or a "localised" digit form that no longer matches
 * the client's own message.
 */
import { describe, expect, it } from 'vitest';
import {
  directionOf,
  groupingStyle,
  formatCount,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatNumber,
  formatPercent,
  formattingPreview,
  intlTag,
  isoDate,
} from '../src/i18n/format';
import { LOCALES } from '../src/i18n';

describe('grouping follows the locale, not the machine', () => {
  /* Measured against this runtime's ICU data. The point of these assertions is
     that the *behaviour* is declared explicitly — including the inconvenient
     cases where an Indian language does NOT get lakh grouping. If a future ICU
     changes one of them, this suite says so instead of drifting silently. */
  it('declares the grouping each locale actually gets', () => {
    expect(groupingStyle('en')).toBe('lakh');
    expect(groupingStyle('hi')).toBe('lakh');
    expect(groupingStyle('ta')).toBe('lakh');
    expect(groupingStyle('te')).toBe('lakh');
    expect(groupingStyle('bn')).toBe('lakh');
    expect(groupingStyle('gu')).toBe('lakh');
    /* Honest exceptions: kn-IN and ar-AE group by thousands today. */
    expect(groupingStyle('kn')).toBe('thousands');
    expect(groupingStyle('ar')).toBe('thousands');
    expect(groupingStyle('de')).toBe('european');
    expect(groupingStyle('es')).toBe('european');
  });

  it('formats numbers consistently with the declared style', () => {
    for (const { code } of LOCALES) {
      const style = groupingStyle(code);
      const out = formatNumber(code, 1234567);
      const digits = out.replace(/\D/g, '');
      expect(digits, code).toBe('1234567');
      if (style === 'lakh') expect(out, code).toBe('12,34,567');
      if (style === 'european') expect(out, code).toMatch(/^1[.\u202F\u00A0 ]?234/);
      if (style === 'thousands') expect(out, code).toBe('1,234,567');
    }
  });

  it('French uses a narrow no-break space, not an ASCII space', () => {
    const fr = formatNumber('fr', 1234567);
    expect(fr).toMatch(/\u202F|\u00A0/);
    expect(fr).not.toContain(' ');
  });

  it('keeps Latin digits in every locale so quotes stay comparable', () => {
    for (const { code } of LOCALES) {
      const out = formatNumber(code, 1234567);
      expect(out, code).toMatch(/^[\d.,\s\u00A0\u202F]+$/);
      expect(out.replace(/\D/g, ''), code).toBe('1234567');
    }
  });

  it('refuses to invent a number for garbage input', () => {
    expect(formatNumber('en', Number.NaN)).toBe('—');
    expect(formatCurrency('en', Number.NaN, 'INR')).toBe('—');
    expect(formatDate('en', 'not-a-date')).toBe('—');
  });
});

describe('counts and percentages', () => {
  it('counts are integer-formatted', () => {
    expect(formatCount('en', 40)).toBe('40');
    expect(formatCount('en', 40.6)).toBe('41');
  });

  it('percentages are locale-formatted', () => {
    expect(formatPercent('en', 0.7312)).toBe('73%');
    expect(formatPercent('en', 1)).toBe('100%');
    expect(formatPercent('en', Number.NaN)).toBe('—');
  });
});

describe('currency is always printed with its code', () => {
  it('shows the ISO code alongside the symbol', () => {
    const inr = formatCurrency('en', 125000, 'INR');
    expect(inr).toContain('INR');
    expect(inr.replace(/\D/g, '')).toBe('125000');
    expect(formatCurrency('de', 125000, 'EUR')).toContain('EUR');
    expect(formatCurrency('ar', 125000, 'AED')).toContain('AED');
  });

  it('never formats without a currency code', () => {
    expect(formatCurrency('en', 125000, '')).toBe('—');
  });

  it('keeps paise only when they exist', () => {
    expect(formatCurrency('en', 125000, 'INR')).not.toMatch(/[.,]00\b/);
    expect(formatCurrency('en', 125000.5, 'INR')).toMatch(/50|\.5/);
  });
});

describe('dates', () => {
  const sample = new Date(Date.UTC(2026, 11, 22, 9, 30));

  it('formats a date in every locale without throwing', () => {
    for (const { code } of LOCALES) {
      const out = formatDate(code, sample);
      expect(out, code).not.toBe('—');
      expect(out, code).toMatch(/2026/);
    }
  });

  it('formats date+time and ISO timestamps', () => {
    expect(formatDateTime('en', sample)).toMatch(/2026/);
    expect(isoDate(sample)).toBe('2026-12-22T09:30:00.000Z');
    expect(isoDate('nope')).toBe('');
  });

  it('accepts strings and numbers', () => {
    expect(formatDate('en', '2026-12-22T00:00:00.000Z')).toMatch(/2026/);
    expect(formatDate('en', sample.getTime())).toMatch(/2026/);
  });
});

describe('direction and tags', () => {
  it('knows Arabic is right-to-left and everything else is not', () => {
    expect(directionOf('ar')).toBe('rtl');
    for (const { code } of LOCALES.filter(l => l.code !== 'ar')) {
      expect(directionOf(code), code).toBe('ltr');
    }
    /* The LOCALES table and the formatter must agree. */
    for (const { code, dir } of LOCALES) expect(directionOf(code), code).toBe(dir);
  });

  it('maps every advertised locale to a Regional tag and falls back safely', () => {
    for (const { code } of LOCALES) expect(intlTag(code), code).toMatch(/^[a-z]{2}-[A-Z]{2}$/);
    expect(intlTag('xx')).toBe('en-IN');
  });

  it('renders a live preview for every locale', () => {
    for (const { code } of LOCALES) {
      const preview = formattingPreview(code);
      expect(preview, code).toContain('INR');
      expect(preview, code).toContain('2026');
    }
  });
});
