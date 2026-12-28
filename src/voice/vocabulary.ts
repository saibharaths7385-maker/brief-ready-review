/**
 * Technical vocabulary and the reviewer's custom dictionary — §3.
 *
 * Recognisers mangle product-specific words: "supabase" arrives as "super base",
 * "Next.js" as "next J S", "Kubernetes" as "cooper netties". This module keeps a
 * dictionary of terms the client actually uses, finds likely mis-recognitions in
 * a transcript, and offers them as *suggestions*.
 *
 * Nothing here rewrites the transcript on its own. A suggestion carries the
 * exact characters it would replace and the replacement, so the reviewer can
 * accept it deliberately — the same rule the number interpreter follows.
 */

export interface VocabularyTerm {
  /** Canonical spelling. */
  term: string;
  /** Alternative spellings a recogniser is likely to produce. */
  variants?: string[];
  /** Optional category, e.g. 'technology', 'client-jargon'. */
  category?: string;
}

export interface VocabularySuggestion {
  /** Exact text in the transcript that would be replaced. */
  spoken: string;
  start: number;
  end: number;
  /** Canonical spelling to insert if the reviewer accepts. */
  replacement: string;
  term: string;
  confidence: number;
  reason: string;
}

/** Built-in terms that appear in real client requests for this product's users. */
export const DEFAULT_VOCABULARY: VocabularyTerm[] = [
  { term: 'React', variants: ['react js', 'reactjs', 'react.js'], category: 'technology' },
  { term: 'Next.js', variants: ['next js', 'nextjs', 'next.js'], category: 'technology' },
  { term: 'TypeScript', variants: ['type script', 'typescript'], category: 'technology' },
  { term: 'Node.js', variants: ['node js', 'nodejs'], category: 'technology' },
  { term: 'PostgreSQL', variants: ['postgres', 'postgre sql', 'post gress'], category: 'technology' },
  { term: 'Supabase', variants: ['super base', 'supa base', 'superbase'], category: 'technology' },
  { term: 'Kubernetes', variants: ['cooper netties', 'kubernets', 'kube rnetis'], category: 'technology' },
  { term: 'GraphQL', variants: ['graph ql', 'graphql'], category: 'technology' },
  { term: 'REST API', variants: ['rest api', 'rest a p i'], category: 'technology' },
  { term: 'webhook', variants: ['web hook', 'web-hook'], category: 'technology' },
  { term: 'single sign-on', variants: ['single sign on', 'sso'], category: 'technology' },
  { term: 'two-factor authentication', variants: ['2fa', 'two factor authentication'], category: 'technology' },
  { term: 'minimum viable product', variants: ['mvp'], category: 'process' },
  { term: 'acceptance criteria', variants: ['acceptance criteria'], category: 'process' },
  { term: 'service level agreement', variants: ['sla'], category: 'process' },
];

function normalise(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/**
 * Find likely mis-recognitions. `vocabulary` is merged with the built-in list;
 * a reviewer's own terms win on conflict.
 */
export function suggestVocabulary(
  transcript: string,
  vocabulary: VocabularyTerm[] = DEFAULT_VOCABULARY,
): VocabularySuggestion[] {
  const merged = new Map<string, VocabularyTerm>();
  for (const term of [...DEFAULT_VOCABULARY, ...vocabulary]) {
    merged.set(normalise(term.term), term);
  }
  const suggestions: VocabularySuggestion[] = [];
  const seen = new Set<string>();

  for (const term of merged.values()) {
    const forms = [term.term, ...(term.variants ?? [])];
    for (const form of forms) {
      /* Already correct in the transcript? Nothing to suggest. */
      const exact = new RegExp(`\\b${escapeRegExp(form)}\\b`, 'i');
      const exactMatch = exact.exec(transcript);
      if (exactMatch && exactMatch[0] === term.term) continue;
      const pattern = new RegExp(`\\b${escapeRegExp(form).replace(/\s+/g, '\\s+')}\\b`, 'gi');
      for (const match of transcript.matchAll(pattern)) {
        if (match[0] === term.term) continue;
        const start = match.index ?? 0;
        const key = `${start}:${term.term}`;
        if (seen.has(key)) continue;
        seen.add(key);
        suggestions.push({
          spoken: match[0],
          start,
          end: start + match[0].length,
          replacement: term.term,
          term: term.term,
          confidence: match[0].toLowerCase() === normalise(term.term) ? 0.9 : 0.75,
          reason: `"${match[0]}" looks like a recogniser spelling of ${term.term}.`,
        });
      }
    }
  }
  return suggestions.sort((a, b) => a.start - b.start || b.confidence - a.confidence);
}

/** Apply accepted suggestions, from the end so offsets stay valid. */
export function applySuggestions(
  transcript: string,
  suggestions: VocabularySuggestion[],
): string {
  let result = transcript;
  for (const suggestion of [...suggestions].sort((a, b) => b.start - a.start)) {
    result = `${result.slice(0, suggestion.start)}${suggestion.replacement}${result.slice(suggestion.end)}`;
  }
  return result;
}

/** Parse a reviewer's dictionary pasted as "term = variant, variant" lines. */
export function parseCustomVocabulary(source: string): VocabularyTerm[] {
  const terms: VocabularyTerm[] = [];
  for (const line of source.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const [termPart, variantPart] = trimmed.split('=');
    const term = (termPart ?? '').trim();
    if (!term) continue;
    const variants = (variantPart ?? '')
      .split(',')
      .map((variant) => variant.trim())
      .filter(Boolean);
    terms.push({ term, ...(variants.length ? { variants } : {}), category: 'custom' });
  }
  return terms;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
