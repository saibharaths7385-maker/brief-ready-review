import { describe, expect, it } from 'vitest';
import { extractRequirements } from '../src/engine/extraction';
import { isEvidenceValid, isEvidenceSemanticSupport, makeEvidence } from '../src/engine/evidence';

describe('exact evidence verification', () => {
  it('makeEvidence rejects non-integer, inverted and out-of-range offsets', () => {
    expect(makeEvidence('hello', 1.5, 3)).toBeUndefined();
    expect(makeEvidence('hello', 4, 2)).toBeUndefined();
    expect(makeEvidence('hello', 0, 99)).toBeUndefined();
    expect(makeEvidence('   ', 0, 3)).toBeUndefined(); /* whitespace only */
    expect(makeEvidence('hello', 0, 5)).toBeDefined();
  });

  it('isEvidenceValid detects a quote that does not match the offsets', () => {
    const original = 'Client said build a site';
    expect(isEvidenceValid(original, { quote: 'build a site', start: 12, end: 24, sourceRef: 'x' })).toBe(true);
    expect(isEvidenceValid(original, { quote: 'invented', start: 12, end: 20, sourceRef: 'x' })).toBe(false);
    expect(isEvidenceValid(original, undefined)).toBe(false);
  });

  it('every extracted requirement carries a quote that reproduces from its offsets', () => {
    const text = 'Create a website. Budget is $5,000. Deadline is June 1. Use React. Do not use WordPress.';
    for (const req of extractRequirements(text)) {
      expect(req.evidence, `missing evidence for ${req.text}`).toBeDefined();
      expect(text.slice(req.evidence!.start, req.evidence!.end)).toBe(req.evidence!.quote);
      expect(isEvidenceValid(text, req.evidence)).toBe(true);
    }
  });
});

describe('semantic evidence verification (Fix I)', () => {
  const ev = (original: string) => ({ quote: original, start: 0, end: original.length, sourceRef: 'test' });

  it('a quotation containing a technology name does not prove it is required when negated', () => {
    const original = 'Do not use React.';
    expect(isEvidenceSemanticSupport(original, {
      text: 'React', category: 'technology', evidence: ev(original), conditional: false
    })).toBe(false);
  });

  it('a positive technology clause supports the technology requirement', () => {
    const original = 'Use React for the interface.';
    expect(isEvidenceSemanticSupport(original, {
      text: 'React', category: 'technology', evidence: ev(original), conditional: false
    })).toBe(true);
  });

  it('an exclusion is only evidence when the quotation is negated', () => {
    expect(isEvidenceSemanticSupport('Include online payments.', {
      text: 'online payments', category: 'constraints', evidence: ev('Include online payments.'), conditional: false
    })).toBe(false);
    expect(isEvidenceSemanticSupport('Do not include online payments.', {
      text: 'Do not include online payments.', category: 'constraints', evidence: ev('Do not include online payments.'), conditional: false
    })).toBe(true);
  });

  it('numerical qualifiers must appear in the quotation', () => {
    const original = 'Budget is $500.';
    expect(isEvidenceSemanticSupport(original, {
      text: '$5,000', category: 'budget', evidence: ev(original), conditional: false
    })).toBe(false);
    expect(isEvidenceSemanticSupport('Budget is $5,000.', {
      text: '$5,000', category: 'budget', evidence: ev('Budget is $5,000.'), conditional: false
    })).toBe(true);
  });

  it('a budget claim must quote its key phrase verbatim', () => {
    expect(isEvidenceSemanticSupport('The cost will be discussed.', {
      text: '$5,000', category: 'budget', evidence: ev('The cost will be discussed.'), conditional: false
    })).toBe(false);
  });

  it('conditional wording must be flagged as conditional', () => {
    const original = 'If possible, include a wishlist.';
    expect(isEvidenceSemanticSupport(original, {
      text: 'include a wishlist', category: 'features', evidence: ev(original), conditional: false
    })).toBe(false);
    expect(isEvidenceSemanticSupport(original, {
      text: 'include a wishlist', category: 'features', evidence: ev(original), conditional: true
    })).toBe(true);
  });

  it('exact offsets alone are insufficient for a negated positive claim', () => {
    const text = 'The client said not to build a blog section.';
    const req = extractRequirements(text).find(r => r.category === 'objective');
    if (req) {
      expect(isEvidenceValid(text, req.evidence)).toBe(true);
      expect(isEvidenceSemanticSupport(text, req)).toBe(false);
    } else {
      /* No objective extracted from a negated clause — equally acceptable. */
      expect(req).toBeUndefined();
    }
  });

  it('plain confirmed requirements pass both exact and semantic checks', () => {
    const text = 'Build a website for a local bakery.';
    const req = extractRequirements(text).find(r => r.category === 'objective')!;
    expect(req).toBeDefined();
    expect(isEvidenceValid(text, req.evidence)).toBe(true);
    expect(isEvidenceSemanticSupport(text, req)).toBe(true);
  });
});

