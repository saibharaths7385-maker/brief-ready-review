/**
 * Locale-aware display formatting — numbers, currency, dates.
 *
 * Deliberate constraints, because this is where multilingual products usually
 * become dishonest:
 *
 *   • DISPLAY ONLY. Nothing here feeds the analysis engine. Evidence offsets,
 *     verbatim quotes and detected amounts stay in the digits the client typed;
 *     a formatted string must never be written back into a requirement or a
 *     quotation, or the quote would no longer match the source text.
 *   • LATIN DIGITS ALWAYS (`numberingSystem: 'latn'`). Reviewers compare the
 *     brief against the client's message character by character; switching to
 *     native digits in the UI makes that comparison fail.
 *   • CURRENCY IS ALWAYS SHOWN WITH ITS CODE. BriefReady never guesses a
 *     currency: callers pass what the client said, and the code is printed next
 *     to the amount so an assumed currency can never pass as a fact.
 *   • GROUPING IS THE LOCALE'S, NOT THE MACHINE'S — but "Indian locale ⇒ lakh
 *     grouping" is NOT true, and this module does not pretend it is. Measured
 *     against this runtime's ICU data: en/hi/ta/te/bn/gu group by lakh
 *     (12,34,567); kn, ar and (for currency) ml/mr fall back to thousands
 *     (1,234,567). `groupingStyle()` reports what the environment actually does
 *     so the UI can state it and the tests can pin it, instead of a comment
 *     asserting a nicer story.
 */

export type Direction = 'ltr' | 'rtl';

/** BCP-47 tags used for `Intl`. Indian English uses lakh/crore grouping. */
const INTL_TAG: Record<string, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  kn: 'kn-IN',
  ta: 'ta-IN',
  te: 'te-IN',
  ml: 'ml-IN',
  mr: 'mr-IN',
  bn: 'bn-IN',
  gu: 'gu-IN',
  ar: 'ar-AE',
  es: 'es-ES',
  fr: 'fr-FR',
  de: 'de-DE',
};

export function intlTag(locale: string): string {
  return INTL_TAG[locale] ?? 'en-IN';
}

export type GroupingStyle = 'lakh' | 'thousands' | 'european';

/**
 * Probes the actual `Intl` data for this locale rather than assuming.
 * `lakh` → 12,34,567 · `thousands` → 1,234,567 · `european` → 1.234.567
 */
export function groupingStyle(locale: string): GroupingStyle {
  const probe = safe(() => new Intl.NumberFormat(intlTag(locale), {
    numberingSystem: 'latn',
    useGrouping: true,
  }).format(1234567), '1,234,567');
  if (probe.startsWith('12,34')) return 'lakh';
  /* European grouping is a dot (de/es) or a narrow/no-break space (fr). */
  if (/^1[.\u202F\u00A0]234/.test(probe)) return 'european';
  return 'thousands';
}

export function directionOf(locale: string): Direction {
  return locale === 'ar' ? 'rtl' : 'ltr';
}

function safe<T>(build: () => T, fallback: T): T {
  try {
    return build();
  } catch {
    return fallback;
  }
}

/** `1234567` → `12,34,567` (en-IN) or `1.234.567` (de-DE). */
export function formatNumber(locale: string, value: number, maximumFractionDigits = 2): string {
  if (!Number.isFinite(value)) return '—';
  return safe(
    () => new Intl.NumberFormat(intlTag(locale), {
      numberingSystem: 'latn',
      maximumFractionDigits,
    }).format(value),
    String(value),
  );
}

/** Whole-number counts — no decimals, ever. */
export function formatCount(locale: string, value: number): string {
  return formatNumber(locale, value, 0);
}

/** `0.7312` → `73%`. */
export function formatPercent(locale: string, ratio: number, fractionDigits = 0): string {
  if (!Number.isFinite(ratio)) return '—';
  return safe(
    () => new Intl.NumberFormat(intlTag(locale), {
      style: 'percent',
      numberingSystem: 'latn',
      maximumFractionDigits: fractionDigits,
    }).format(ratio),
    `${Math.round(ratio * 100)}%`,
  );
}

/**
 * Currency with the ISO code always visible, e.g. `₹1,20,000 INR`.
 * `currency` is whatever the client stated — never inferred by this module.
 */
export function formatCurrency(locale: string, amount: number, currency: string): string {
  const code = (currency || '').toUpperCase();
  if (!Number.isFinite(amount) || !code) return '—';
  const formatted = safe(
    () => new Intl.NumberFormat(intlTag(locale), {
      style: 'currency',
      currency: code,
      numberingSystem: 'latn',
      maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
    }).format(amount),
    `${amount} ${code}`,
  );
  /* Some locales omit the code for their home currency; print it regardless so
     the currency is never implied. */
  return formatted.includes(code) ? formatted : `${formatted} ${code}`;
}

/** Medium date, e.g. `22 Dec 2026` / `22 déc. 2026`. */
export function formatDate(locale: string, value: Date | string | number): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return safe(
    () => new Intl.DateTimeFormat(intlTag(locale), {
      dateStyle: 'medium',
      numberingSystem: 'latn',
    }).format(date),
    date.toISOString().slice(0, 10),
  );
}

/** Medium date + short time. */
export function formatDateTime(locale: string, value: Date | string | number): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return safe(
    () => new Intl.DateTimeFormat(intlTag(locale), {
      dateStyle: 'medium',
      timeStyle: 'short',
      numberingSystem: 'latn',
    }).format(date),
    date.toISOString(),
  );
}

/** Absolute date for machine-readable exports — never localized. */
export function isoDate(value: Date | string | number): string {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString();
}

/** One-line preview used by the Settings page to prove formatting is live. */
export function formattingPreview(locale: string): string {
  const sample = 1234567;
  return [
    formatNumber(locale, sample),
    formatCurrency(locale, 125000, 'INR'),
    formatDate(locale, new Date(Date.UTC(2026, 11, 22))),
  ].join(' · ');
}
