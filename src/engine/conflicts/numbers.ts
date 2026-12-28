/**
 * Locale-aware figures — the numeric backbone of conflict detection.
 *
 * A budget written `₹20,000` (English), `₹২০,০০০` (Bengali), `₹૨૦,૦૦૦`
 * (Gujarati), `₹٢٠٬٠٠٠` (Arabic-Indic), `20.000 €` (Spanish/German) or
 * `20 000 €` (French) is ONE stated amount. Before this module the parser only
 * understood ASCII digits with comma grouping, so:
 *   - native-digit budgets produced no figure at all → no conflict was ever
 *     detected between them;
 *   - `20.000 €` parsed as 20 (dot read as a decimal point);
 *   - `20 000 €` parsed as two figures, 20 and 0.
 *
 * Matching runs on a same-length ASCII-digit copy of the text (native digit
 * shapes mapped 1:1), so every offset handed back still points at the ORIGINAL
 * characters — evidence is never rewritten.
 */
import { asciiDigits } from '../multilingual/rules';

const GROUP_SPACE = '[\\u0020\\u00A0\\u202F\\u2009]';

/**
 * Three shapes, in priority order:
 *   1. space-grouped thousands        20 000 · 20 000,50
 *   2. dot/comma-grouped thousands    20.000 · 20,000 · 20.000,50 · 1,234.56
 *   3. plain or decimal figure        20000 · 2.5 · 20,50
 */
const FIGURE_RE = new RegExp(
  `\\d{1,3}(?:${GROUP_SPACE}\\d{3})+(?:[.,]\\d{1,2})?` +
  /* Indian lakh/crore grouping: 1,23,456 · 12,34,56,789 */
  `|\\d{1,2}(?:[.,\\u066C]\\d{2})+[.,\\u066C]\\d{3}(?:[.,]\\d{1,2})?` +
  `|\\d{1,3}(?:[.,\\u066C]\\d{3})+(?:[.,]\\d{1,2})?` +
  `|\\d+(?:[.,\\u066B]\\d{1,3})?`,
  'g',
);

export interface ParsedFigure {
  /** The figure exactly as written (original characters, spaces included). */
  raw: string;
  /** Numeric value, separators interpreted by convention. */
  value: number;
  start: number;
  end: number;
}

/**
 * Interpret one figure.
 *
 * - Both separators present: the LAST one is the decimal mark
 *   (`20.000,50` = 20000.5, `1,234.56` = 1234.56).
 * - One separator present: a trailing group of exactly three digits means
 *   thousands (`20.000` = 20000, `20,000` = 20000, `1,234,567`), anything else
 *   is a decimal fraction (`2.5`, `20,50`, `10.00`).
 */
export function figureValue(raw: string): number {
  const cleaned = raw
    .replace(new RegExp(`(?:${GROUP_SPACE})`, 'g'), '')
    /* Arabic numerals use U+066C as the group separator and U+066B as the
       decimal mark; folding them keeps the rules below in one place. */
    .replace(/\u066C/g, ',')
    .replace(/\u066B/g, '.');
  const hasDot = cleaned.includes('.');
  const hasComma = cleaned.includes(',');
  if (!hasDot && !hasComma) return Number(cleaned);

  if (hasDot && hasComma) {
    const decimalAt = Math.max(cleaned.lastIndexOf('.'), cleaned.lastIndexOf(','));
    const integer = cleaned.slice(0, decimalAt).replace(/[.,]/g, '');
    const fraction = cleaned.slice(decimalAt + 1);
    return Number(`${integer}.${fraction}`);
  }

  const separator = hasDot ? '.' : ',';
  const parts = cleaned.split(separator);
  const thousands = parts.slice(1).every((part) => part.length === 3);
  /* 1,23,456 — Indian grouping: two-digit groups, then a final three. */
  const indian = parts.length > 2
    && parts.slice(1, -1).every((part) => part.length === 2)
    && parts[parts.length - 1].length === 3;
  if (indian) return Number(parts.join(''));
  if (thousands && (parts.length > 2 || parts[0].length <= 3)) return Number(parts.join(''));
  return Number(parts.join('.'));
}

/** Every figure in the text, with offsets into the ORIGINAL string. */
export function parseFigures(text: string): ParsedFigure[] {
  if (!text) return [];
  const normalized = asciiDigits(text);
  const out: ParsedFigure[] = [];
  let match: RegExpExecArray | null;
  FIGURE_RE.lastIndex = 0;
  while ((match = FIGURE_RE.exec(normalized)) !== null) {
    if (match.index === FIGURE_RE.lastIndex) FIGURE_RE.lastIndex += 1;
    const value = figureValue(match[0]);
    if (!Number.isFinite(value)) continue;
    out.push({ raw: text.slice(match.index, match.index + match[0].length), value, start: match.index, end: match.index + match[0].length });
  }
  return out;
}

/**
 * A same-length copy of the text with native digits mapped to ASCII — used by
 * every pattern that needs `\d` but must keep the original offsets.
 */
export { asciiDigits };
