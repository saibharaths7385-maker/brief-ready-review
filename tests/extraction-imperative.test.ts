/**
 * B-38 regression: English imperative feature clauses.
 *
 * Found by the 520-request multilingual corpus: a client who writes "Add a blog
 * for exercise articles." or "We need a blog…" got nothing extracted, while the
 * same sentence in Hindi or Kannada produced a requirement. English feature
 * recall measured 64.0% and every "Also add …" scope clause was dropped.
 *
 * Cause: the `functional` rule required an explicit modal verb (must / should /
 * needs to) and the `pages` rule required the word "page"; an imperative verb
 * ("add", "provide", "include") satisfied neither. These cases fail on the code
 * before the fix and pass after it.
 */
import { describe, expect, it } from 'vitest';
import { analyzeRequest } from '../src/engine/analyze';
import type { Requirement } from '../src/types';

const extract = (text: string): Requirement[] => analyzeRequest(text, null, 'test-imperative', 'en').requirements;
const ofCategory = (requirements: Requirement[], category: Requirement['category']) =>
  requirements.filter(r => r.category === category);

describe('imperative feature clauses are extracted', () => {
  it.each([
    'Add a blog.',
    'Add a blog for exercise articles.',
    'Please add a blog.',
    'Provide a blog for exercise articles.',
    'Include a testimonials section.',
  ])('%s', sentence => {
    const requirements = extract(sentence);
    expect(requirements.length, sentence).toBeGreaterThan(0);
    const features = [...ofCategory(requirements, 'features'), ...ofCategory(requirements, 'pages')];
    expect(features.length, sentence).toBeGreaterThan(0);
    /* The object is kept, not the whole sentence with the verb stripped off. */
    expect(features[0].text.length).toBeGreaterThan(2);
  });

  it('keeps a page-shaped object as a page, not a feature', () => {
    const requirements = extract('Include a team page with therapist profiles.');
    expect(ofCategory(requirements, 'pages').length).toBeGreaterThan(0);
  });

  it('reads a stated need as a feature', () => {
    for (const sentence of [
      'We need a blog for exercise articles.',
      'The site needs a blog for exercise articles.',
      'I want a blog for exercise articles.',
    ]) {
      const features = [...ofCategory(extract(sentence), 'features'), ...ofCategory(extract(sentence), 'pages')];
      expect(features.length, sentence).toBeGreaterThan(0);
    }
  });

  it('captures a scope-change clause ("Also add …")', () => {
    const requirements = extract('Also add a WhatsApp booking button.');
    expect(requirements.some(r => /whatsapp/i.test(r.text)), 'WhatsApp clause').toBe(true);
  });

  it('does not turn a bare objective into a feature', () => {
    const requirements = extract('We need a website.');
    expect(ofCategory(requirements, 'objective').length).toBeGreaterThan(0);
    expect(ofCategory(requirements, 'features')).toHaveLength(0);
  });

  it('does not duplicate a clause another rule already claimed', () => {
    /* Commercial and exclusion readings win; the imperative rule stays quiet. */
    const commercial = extract('The budget is 150000 rupees including hosting.');
    expect(commercial.filter(r => r.category === 'features' || r.category === 'pages')).toHaveLength(0);

    const exclusion = extract('Do not include online payments.');
    expect(exclusion.some(r => r.excluded === true)).toBe(true);
    expect(exclusion.filter(r => r.category === 'features' && !r.excluded)).toHaveLength(0);
  });

  it('every imperative-derived requirement still quotes the client verbatim', () => {
    const text = 'Also add a WhatsApp booking button.';
    for (const requirement of extract(text)) {
      const quote = requirement.evidence?.quote ?? '';
      if (requirement.source !== 'client') continue;
      expect(quote.length).toBeGreaterThan(0);
      expect(text.toLowerCase()).toContain(quote.trim().toLowerCase());
    }
  });
});
