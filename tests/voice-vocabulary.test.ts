/**
 * §3 — technical vocabulary and the reviewer's dictionary.
 * Suggestions only: nothing is rewritten without an explicit choice.
 */
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_VOCABULARY, applySuggestions, parseCustomVocabulary, suggestVocabulary,
} from '../src/voice/vocabulary';

describe('technical vocabulary', () => {
  it('finds likely mis-recognitions and points at the exact characters', () => {
    const transcript = 'We need the super base database, a rest api and next js on the front end.';
    const suggestions = suggestVocabulary(transcript);
    const terms = suggestions.map((s) => s.term);
    expect(terms).toContain('Supabase');
    expect(terms).toContain('REST API');
    expect(terms).toContain('Next.js');
    for (const suggestion of suggestions) {
      expect(transcript.slice(suggestion.start, suggestion.end)).toBe(suggestion.spoken);
    }
  });

  it('suggests nothing when the word is already correct', () => {
    expect(suggestVocabulary('We use Supabase and Next.js.')).toHaveLength(0);
  });

  it('applies only the accepted suggestions, keeping the rest untouched', () => {
    const transcript = 'We need super base and cooper netties.';
    const suggestions = suggestVocabulary(transcript);
    const onlySupabase = suggestions.filter((s) => s.term === 'Supabase');
    const result = applySuggestions(transcript, onlySupabase);
    expect(result).toContain('Supabase');
    expect(result).toContain('cooper netties');
  });

  it('keeps offsets valid when several suggestions are applied together', () => {
    const transcript = 'super base plus cooper netties plus node js';
    const result = applySuggestions(transcript, suggestVocabulary(transcript));
    expect(result).toBe('Supabase plus Kubernetes plus Node.js');
  });

  it('honours a reviewer dictionary that overrides a built-in term', () => {
    const suggestions = suggestVocabulary('Please add the cr m module.', parseCustomVocabulary('CRM = cr m'));
    expect(suggestions.map((s) => s.term)).toContain('CRM');
    expect(applySuggestions('Please add the cr m module.', suggestions)).toContain('CRM');
  });

  it('parses a pasted dictionary with comments and multiple variants', () => {
    const terms = parseCustomVocabulary(`
      # client jargon
      KYC = k y c, kay why see
      escrow release = escrow realise
    `);
    expect(terms).toHaveLength(2);
    expect(terms[0]?.term).toBe('KYC');
    expect(terms[0]?.variants).toEqual(['k y c', 'kay why see']);
    expect(terms[1]?.variants).toEqual(['escrow realise']);
  });

  it('covers the default technology list without duplicates', () => {
    expect(DEFAULT_VOCABULARY.length).toBeGreaterThan(10);
    const terms = DEFAULT_VOCABULARY.map((term) => term.term.toLowerCase());
    expect(new Set(terms).size).toBe(terms.length);
  });
});
