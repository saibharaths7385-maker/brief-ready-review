import { describe, expect, it } from 'vitest';
import { analyzeRequest } from '../src/engine/analyze';
import { extractRequirements } from '../src/engine/extraction';
import { hasConditionalLanguage, hasOptionalLanguage } from '../src/engine/classification';

describe('requirement classification separation (Fix G)', () => {
  it('confirmed mandatory requirements are confirmed, non-optional, non-conditional', () => {
    const reqs = extractRequirements('Build a website. The site must include a contact form.');
    const feature = reqs.find(r => r.category === 'features');
    expect(feature).toBeDefined();
    expect(feature!.status).toBe('confirmed');
    expect(feature!.optional).toBe(false);
    expect(feature!.conditional).toBe(false);
    expect(feature!.source).toBe('client');
  });

  it('optional requirements carry the optional flag', () => {
    const item = extractRequirements('If possible, include a wishlist.').find(r => r.category === 'features');
    expect(item?.optional).toBe(true);
    expect(item?.conditional).toBe(true);
  });

  it('conditional requirements carry the conditional flag', () => {
    const reqs = extractRequirements('If the user is logged in, show saved items.');
    expect(reqs.some(r => r.conditional)).toBe(true);
    expect(reqs.some(r => r.category === 'functional')).toBe(true);
  });

  it('unclear requirements are status=unclear, never confirmed', () => {
    const reqs = extractRequirements('Use a modern design for the website.');
    const design = reqs.find(r => r.category === 'design');
    expect(design).toBeDefined();
    expect(design!.status).toBe('unclear');
  });

  it('vague quality words in a quality requirement stay unclear', () => {
    const reqs = extractRequirements('Build a fast website.');
    const quality = reqs.find(r => r.category === 'nonfunctional');
    expect(quality).toBeDefined();
    expect(quality!.status).toBe('unclear');
  });

  it('exclusions are constraints, never features or technologies', () => {
    const reqs = extractRequirements('Do not include online payments.');
    expect(reqs.some(r => r.category === 'constraints')).toBe(true);
    expect(reqs.some(r => r.category === 'features')).toBe(false);
    expect(reqs.some(r => r.category === 'technology')).toBe(false);
  });

  it('missing information lives in analysis.missing, not in requirements', () => {
    const analysis = analyzeRequest('Build a website.');
    expect(analysis.missing.length).toBeGreaterThan(0);
    expect(analysis.missing.every(m => m.label && m.question && m.importance)).toBe(true);
    expect(analysis.requirements.every(r => r.text && r.category && r.status)).toBe(true);
  });

  it('suggested improvements live in analysis.suggestions and are labelled', () => {
    const analysis = analyzeRequest('Build a website.');
    expect(analysis.suggestions.length).toBeGreaterThan(0);
    expect(analysis.suggestions.every(s => s.startsWith('Suggestion'))).toBe(true);
  });

  it('optional language detector accepts standard phrasings', () => {
    expect(hasOptionalLanguage('This is optional.')).toBe(true);
    expect(hasOptionalLanguage('nice-to-have feature')).toBe(true);
    expect(hasOptionalLanguage('Build the website.')).toBe(false);
  });

  it('conditional language detector accepts standard phrasings', () => {
    expect(hasConditionalLanguage('Only if the client approves.')).toBe(true);
    expect(hasConditionalLanguage('Once payments clear.')).toBe(true);
    expect(hasConditionalLanguage('Build the website.')).toBe(false);
  });

  it('a mixed message keeps every class distinct in one analysis', () => {
    const analysis = analyzeRequest(
      'Build a website. If possible, include a wishlist. Use a modern design. Do not use WordPress. Budget is $2,000.'
    );
    expect(analysis.requirements.some(r => r.status === 'confirmed' && !r.optional && !r.conditional)).toBe(true);
    expect(analysis.requirements.some(r => r.optional)).toBe(true);
    expect(analysis.requirements.some(r => r.status === 'unclear')).toBe(true);
    expect(analysis.requirements.some(r => r.category === 'constraints')).toBe(true);
    expect(analysis.missing.some(m => m.key === 'timeline')).toBe(true);
    expect(analysis.suggestions.length).toBeGreaterThan(0);
  });
});

