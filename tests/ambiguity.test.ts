import { describe, expect, it } from 'vitest';
import { findAmbiguities } from '../src/engine/ambiguity';
import { analyzeRequest } from '../src/engine/analyze';

describe('contextual ambiguity detection (Fix C)', () => {
  it('flags “affordable” in “Keep the product affordable.”', () => {
    const found = findAmbiguities('Keep the product affordable.');
    expect(found.some(a => a.phrase.toLowerCase() === 'affordable')).toBe(true);
  });

  it('flags affordable in a budget context', () => {
    expect(findAmbiguities('Make the project affordable.')).toHaveLength(1);
  });

  it('flags the classic vague vocabulary in relevant contexts', () => {
    const cases = [
      'Use a modern design for the website.',
      'Finish the work quickly.',
      'Complete it as soon as possible.',
      'The app should be user-friendly.',
      'The service must be secure.',
      'The page should be fast.',
      'Build a scalable platform.',
      'Make a simple website.'
    ];
    for (const text of cases) {
      expect(findAmbiguities(text).length, `expected ambiguity in: ${text}`).toBeGreaterThan(0);
    }
  });

  it('records offsets that match the flagged phrase exactly', () => {
    const text = 'Use a modern design for the website.';
    const [first] = findAmbiguities(text);
    expect(text.slice(first.start, first.end)).toBe(first.phrase);
  });

  it('returns ambiguities sorted by position', () => {
    const found = findAmbiguities('The design is modern, very modern.');
    expect(found.length).toBe(2);
    expect(found[0].start).toBeLessThan(found[1].start);
  });
});

describe('false-positive avoidance', () => {
  it('does not flag “simple” outside a scope-relevant context', () => {
    expect(findAmbiguities('The report is simple to read.')).toHaveLength(0);
  });

  it('does not flag “fast” outside a performance context', () => {
    expect(findAmbiguities('The team works fast on tasks.')).toHaveLength(0);
  });

  it('does not flag “modern” when it is part of another word', () => {
    expect(findAmbiguities('He modernized the old database.')).toHaveLength(0);
  });

  it('does not flag “breakfast” as a performance claim', () => {
    expect(findAmbiguities('Breakfast was simple and quick.')).toHaveLength(0);
  });

  it('does not flag “secure” outside a data/app context', () => {
    expect(findAmbiguities('We need to secure the deal quickly.')).toHaveLength(0);
  });

  it('flags “fast” when a performance context is present', () => {
    expect(findAmbiguities('The website should be fast.')).toHaveLength(1);
  });
});

describe('ambiguity contributes to analysis questions without duplication', () => {
  it('adds a clarification question per unique vague phrase', () => {
    const analysis = analyzeRequest('Make the website affordable and modern.');
    const vagueQuestions = analysis.questions.filter(q => q.kind === 'vague');
    expect(vagueQuestions.length).toBeGreaterThan(0);
  });

  it('keeps question texts unique after normalization', () => {
    const analysis = analyzeRequest('Make the website affordable. Keep it affordable.');
    const keys = analysis.questions.map(q => q.text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim());
    expect(new Set(keys).size).toBe(keys.length);
  });
});

