import type { Evidence, Requirement } from '../../types';
import { isNonNegatingLimit } from '../classification';

export function makeEvidence(
  original: string,
  start: number,
  end: number,
  sourceRef = 'original-client-message'
): Evidence | undefined {
  if (!Number.isInteger(start) || !Number.isInteger(end)) return undefined;
  if (start < 0 || end <= start || end > original.length) return undefined;
  const quote = original.slice(start, end);
  if (!quote.trim()) return undefined;
  return { quote, start, end, sourceRef };
}

/** Exact-substring validation: offsets and quote must reproduce one another. */
export function isEvidenceValid(original: string, evidence?: Evidence): boolean {
  if (!evidence) return false;
  if (evidence.start < 0 || evidence.end > original.length || evidence.end <= evidence.start) return false;
  return original.slice(evidence.start, evidence.end) === evidence.quote;
}

const NEGATION_RE = /\b(?:not|never|no|without|excluding|exclude|no need for|must not|do not|don't|cannot|can't|instead of|rather than|rather)\b/i;
const LEADING_CONDITION_RE = /^\s*(?:if|when|unless|only if|in case)\b/i;
const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'should', 'must', 'include', 'includes',
  'use', 'uses', 'from', 'have', 'has', 'need', 'needs', 'want', 'will', 'your', 'project',
  'client', 'original', 'source', 'clause', 'required', 'requirements', 'deliver'
]);

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** True when a negation word appears shortly before one of the claim's own content words. */
function negationTargets(quote: string, text: string): boolean {
  const words = new Set<string>();
  for (const match of text.matchAll(/\b(?:[A-Za-z]+\.)+[A-Za-z]+\b|\b[A-Za-z]{3,}\b/g)) {
    const word = match[0].toLowerCase();
    if (!STOP_WORDS.has(word)) words.add(word);
  }
  for (const word of words) {
    const pattern = new RegExp(`${NEGATION_SOURCE}[^.!?;]{0,80}\\b${escapeRegExp(word)}\\b`, 'i');
    if (pattern.test(quote)) return true;
  }
  return false;
}

const NEGATION_SOURCE = String.raw`\b(?:not|never|without|exclude|excluding|don't|do not|must not|instead of|rather than)\b`;

type SemanticInput = Pick<Requirement, 'text' | 'category' | 'evidence' | 'conditional'>;

/**
 * Fix I — semantic support in addition to the exact quotation.
 *
 * A quotation is only evidence for a requirement when:
 *  1. offsets reproduce the quotation exactly (isEvidenceValid);
 *  2. exclusions are backed by negated wording, and positive requirements are not;
 *  3. every number / currency amount in the claim appears in the quotation;
 *  4. technology, budget and timeline claims quote their key phrase verbatim;
 *  5. a conditional quotation is not presented as an unconditional commitment.
 */
export function isEvidenceSemanticSupport(original: string, requirement: SemanticInput): boolean {
  if (!isEvidenceValid(original, requirement.evidence)) return false;
  const quote = requirement.evidence!.quote;
  const text = requirement.text;

  /* Exclusions must rest on negated wording. */
  if (requirement.category === 'constraints') return NEGATION_RE.test(quote);

  /* Positive claims must not rest on negated wording. */
  if (NEGATION_RE.test(quote) && !isNonNegatingLimit(quote) && negationTargets(quote, text)) return false;

  /* Numerical qualifiers must survive into the quotation. */
  const numbers = text.match(/\d[\d,]*(?:\.\d+)?/g) ?? [];
  if (numbers.some(number => !quote.includes(number))) return false;

  /* Key phrases for technology / budget / timeline must be quoted verbatim. */
  if (requirement.category === 'technology' || requirement.category === 'budget' || requirement.category === 'timeline') {
    if (!quote.toLowerCase().includes(text.toLowerCase())) return false;
  }

  /* Conditional wording must be flagged as conditional. */
  if (!requirement.conditional && LEADING_CONDITION_RE.test(quote)) return false;

  return true;
}
