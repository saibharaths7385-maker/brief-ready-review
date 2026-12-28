import type { Requirement, RequirementCategory } from '../../types';
import { contentHash } from './normalize';

/* ═══════════ Statement-level evidence.
 *  The extraction layer keeps one requirement per category (R2 behaviour),
 *  but a request can state two contradictory figures in different places.
 *  This module slices the original message into signal-bearing statements so
 *  the conflict engine can compare them with exact offsets into the source.
 *  Statements without a signal (plain narrative) are never invented. ═══════════ */

const MONTH_RE = /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t)?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}\b/iu;
const TECH_RE = /\b(?:react|vue|angular|svelte|next\.?js|shopify|wordpress|woocommerce|magento|wix|webflow|flutter|swift|kotlin|python|node(?:\.js)?|rails|php|laravel|stripe|paypal|razorpay|graphql|mysql|postgres|mongodb)\b/iu;
const NEGATION_RE = new RegExp(
  String.raw`\b(?:must not|shall not|cannot|can not|do not|does not|never|without|exclude[ds]?|removed?|deleting|no longer|is not|are not|not be|not use|not include|not support|not allow)\b`
  + '|नहीं|हटा|बिना|रहित'
  + '|ಇಲ್ಲ|ತೆಗೆದು|ರದ್ದು|ಸೇರಿಸಬಾರದ|ಮಾಡಬಾರದ|ಬಾರದು|ಬೇಡ|ಹೊರತು'
  + '|नाही|नको|वगळून|शिवाय|वगळा|తొలగించ|కాదు|వద్దు|లేదు|మినహా|తప్ప'
  + '|இல்லை|வேண்டாம்|தவிர|நீக்க|അല്ല|വേണ്ട|ഇല്ല|ഒഴികെ|ഒഴിവാക്ക',
  'iu',
);
/* Anchor words that make a negation carry scope meaning (an excluded payment
   is a real scope statement; a story that is not funny is not). */
const ANCHOR_RE = /\b(?:budget|cost|price|payment|page|feature|include|support|delivery|deadline|login|search)\b|भुगतान|बजट|पेज|शामिल|कीमत|सुविधा|पावति|ಪಾವತಿ|ಬಜೆಟ್|ಪುಟ|ಸೇರಿಸ|ವೈಶಿಷ್ಟ್ಯ|देयक|पेमेंट|पृष्ठ|बजेट|चेल्लिंपु|పేమెంట్|బడ్జెట్|పేజీ|పనం|பேமெண்ட்|பட்ஜெட்|பக்கம்|பணம்|പേയ്‌മെന്റ്|ബജറ്റ്|പേജ്|പണം/iu;
const FIGURE_RE = /(?:₹|[$€£]|\b(?:inr|usd|eur)\b)|\d/;
const PAGES_RE = /\b\d+\s*pages?\b|\bpages?\b[^.]{0,20}\d+/iu;
const DEADLINE_RE = /\b(?:deadline|due|deliver(?:y)? by|launch(?:ing)? by|complete by|by)\b/iu;
const WEEKDAY_WINDOW_RE = /\b\d+\s*(?:weeks?|days?|months?|hours?)\b/iu;
const CURRENCY_FIGURE_RE = /(?:₹|[$€£]|\b(?:inr|usd|eur)\b)[\s\S]{0,12}\d|\d[\s\S]{0,12}(?:rupees|dollars|euros|\bcrore\b|\blakh\b)/iu;

/** A clause is a candidate statement only when it carries a real signal. */
export function hasStatementSignal(text: string): boolean {
  return CURRENCY_FIGURE_RE.test(text)
    || MONTH_RE.test(text)
    || PAGES_RE.test(text)
    || (WEEKDAY_WINDOW_RE.test(text) && DEADLINE_RE.test(text))
    || FIGURE_RE.test(text) && NEGATION_RE.test(text)
    || TECH_RE.test(text) && NEGATION_RE.test(text)
    || NEGATION_RE.test(text) && ANCHOR_RE.test(text)
    || TECH_RE.test(text) && /\b(?:use|using|must|should|support|built? with|instead)\b/iu.test(text);
}

function statementCategory(text: string): RequirementCategory {
  if (CURRENCY_FIGURE_RE.test(text) || /\b(?:budget|cost|price|affordable)\b/iu.test(text)) return 'budget';
  if (MONTH_RE.test(text) || (DEADLINE_RE.test(text) && FIGURE_RE.test(text)) || WEEKDAY_WINDOW_RE.test(text)) return 'timeline';
  if (PAGES_RE.test(text)) return 'pages';
  if (TECH_RE.test(text)) return 'technology';
  if (NEGATION_RE.test(text)) return 'constraints';
  return 'features';
}

interface Segment { text: string; start: number }

const SEPARATORS: RegExp[] = [
  /* Latin stops plus the Devanagari/Kannada danda (।) used in hi/kn text. */
  /[.!?;\u0964]\s*/g,
  /\s+(?:but|however|yet|and|or|while|whereas)\s+/gi,
  /* Commas, but never inside a figure like ₹20,000 or 1,000. */
  /(?<!\d)\s*,\s*(?!\d)/g,
];

function splitBy(segment: Segment, re: RegExp): Segment[] | null {
  re.lastIndex = 0;
  const parts: Segment[] = [];
  let cursor = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(segment.text)) !== null) {
    const before = segment.text.slice(cursor, m.index);
    if (before.trim()) parts.push({ text: before, start: segment.start + cursor });
    cursor = m.index + m[0].length;
    if (m.index === re.lastIndex) re.lastIndex += 1; // zero-width safety
  }
  const tail = segment.text.slice(cursor);
  if (tail.trim()) parts.push({ text: tail, start: segment.start + cursor });
  return parts.length >= 2 ? parts : null;
}

/**
 * Slice the message into statements. A segment is split further only when
 * EVERY resulting part carries its own signal — narrative stays intact and
 * is then dropped for lacking a signal (no fabricated statements).
 */
export function splitStatements(rawText: string): Segment[] {
  /* 1. Sentence boundaries split unconditionally; narrative sentences
   *    without a signal are dropped right away. */
  let queue: Segment[] = [];
  const sentences = splitBy({ text: rawText, start: 0 }, SEPARATORS[0]) ?? [{ text: rawText, start: 0 }];
  for (const segment of sentences) {
    if (hasStatementSignal(segment.text)) queue.push(segment);
  }

  /* 2. Conjunctions and commas split a signal-bearing sentence further, but
   *    only when every resulting part carries its own signal — a figure or
   *    date is never torn apart. */
  for (const sep of SEPARATORS.slice(1)) {
    const next: Segment[] = [];
    for (const segment of queue) {
      const parts = splitBy(segment, sep);
      if (parts && parts.every((p) => hasStatementSignal(p.text))) {
        next.push(...parts);
      } else {
        next.push(segment);
      }
    }
    queue = next;
  }

  const keep: Segment[] = [];
  for (const segment of queue) {
    /* Trim surrounding whitespace and trailing sentence punctuation; offsets
     * stay exact because only the tail shrinks. */
    const text = segment.text.trim().replace(/[.!?;]+\s*$/, '').trim();
    if (!text || !hasStatementSignal(text)) continue;
    const leading = segment.text.length - segment.text.trimStart().length;
    keep.push({ text, start: segment.start + leading });
  }
  return keep;
}

function normalizeForCover(text: string): string {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

/**
 * Build pseudo-requirements from the raw message. A statement is skipped
 * when an extracted requirement already represents it (containment), so a
 * conflict is reported exactly once — either requirement↔requirement or
 * statement↔requirement, never both.
 */
export function statementRequirements(
  sourceText: string,
  extracted: Requirement[],
): Requirement[] {
  if (!sourceText.trim()) return [];
  const covered = extracted.map((r) => normalizeForCover(r.text)).filter(Boolean);
  const out: Requirement[] = [];
  const seen = new Set<string>();
  for (const segment of splitStatements(sourceText)) {
    const norm = normalizeForCover(segment.text);
    if (!norm || seen.has(norm)) continue;
    if (covered.some((c) => norm.includes(c) || c.includes(norm))) continue;
    seen.add(norm);
    out.push({
      id: `stmt-${contentHash(`${norm}|${segment.start}`)}`,
      text: segment.text,
      category: statementCategory(segment.text),
      status: 'confirmed',
      explanation: 'Stated directly in the request text.',
      optional: false,
      conditional: false,
      source: 'client',
      evidence: {
        quote: segment.text,
        start: segment.start,
        end: segment.start + segment.text.length,
        sourceRef: 'request',
      },
    });
  }
  return out;
}
