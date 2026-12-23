import { describe, expect, it } from 'vitest';
import { analyzeRequest } from '../src/engine/analyze';
import { extractRequirements } from '../src/engine/extraction';
import { isEvidenceValid } from '../src/engine/evidence';

describe('deadline extraction (Fix B): six required forms', () => {
  const cases: Array<[string, string]> = [
    ['Deadline: 2026/10/01', '2026/10/01'],
    ['Deadline is March 10', 'March 10'],
    ['Deliver by 30 June 2027', '30 June 2027'],
    ['Within two weeks', 'two weeks'],
    ['Due Friday', 'Friday'],
    ['Before next month', 'next month']
  ];
  it.each(cases)('extracts a timeline containing %s from %s', (text, expectedFragment) => {
    const req = extractRequirements(text).find(r => r.category === 'timeline');
    expect(req, `no timeline extracted from: ${text}`).toBeDefined();
    expect(req!.text).toContain(expectedFragment);
    expect(isEvidenceValid(text, req!.evidence)).toBe(true);
  });

  it('preserves relative deadlines without inventing a calendar date', () => {
    const req = extractRequirements('Finish within two weeks.').find(r => r.category === 'timeline');
    expect(req).toBeDefined();
    expect(req!.text.toLowerCase()).toContain('within two weeks');
    /* No fabricated year or resolved date may appear. */
    expect(req!.text).not.toMatch(/\b20\d{2}\b/);
    expect(req!.text).not.toMatch(/\b(?:Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\b/);
  });

  it('extracts month-day-year deadlines including the year', () => {
    const req = extractRequirements('Launch on 2026-09-10').find(r => r.category === 'timeline');
    expect(req?.text).toContain('2026-09-10');
  });

  it('extracts “end of month” style deadlines', () => {
    const req = extractRequirements('Launch by end of December').find(r => r.category === 'timeline');
    expect(req?.text.toLowerCase()).toContain('end of december');
  });
});

describe('financial extraction (Fix E)', () => {
  it('preserves a complete budget range', () => {
    const req = extractRequirements('Budget is $5,000 to $10,000').find(r => r.category === 'budget');
    expect(req).toBeDefined();
    expect(req!.text).toContain('$5,000');
    expect(req!.text).toContain('$10,000');
    expect(req!.text).toContain('to');
  });

  it('preserves a maximum limit with its qualifier', () => {
    const req = extractRequirements('The budget is up to $75,000').find(r => r.category === 'budget');
    expect(req).toBeDefined();
    expect(req!.text.toLowerCase()).toContain('up to $75,000');
  });

  it('preserves a minimum limit', () => {
    const req = extractRequirements('Minimum budget of $2,000').find(r => r.category === 'budget');
    expect(req).toBeDefined();
    expect(req!.text).toContain('2,000');
  });

  it('preserves approximate amounts with the approximation word', () => {
    const req = extractRequirements('Price around £800').find(r => r.category === 'budget');
    expect(req).toBeDefined();
    expect(req!.text.toLowerCase()).toContain('around £800');
  });

  it('preserves recurring project costs', () => {
    const req = extractRequirements('The project fee is $2,000 per month').find(r => r.category === 'budget');
    expect(req).toBeDefined();
    expect(req!.text.toLowerCase()).toContain('$2,000 per month');
  });

  it('extracts payment terms as commercial requirements', () => {
    const req = extractRequirements('Payment terms: 50% upfront').find(r => r.category === 'budget');
    expect(req).toBeDefined();
    expect(req!.text.toLowerCase()).toContain('50% upfront');
  });

  it('preserves decimal amounts exactly', () => {
    const req = extractRequirements('It costs $1,299.99').find(r => r.category === 'budget');
    expect(req?.text).toContain('1,299.99');
  });

  it('does NOT convert product pricing into a project development budget', () => {
    const reqs = extractRequirements('The product costs $99 per month.');
    expect(reqs.some(r => r.category === 'budget')).toBe(false);
  });

  it('keeps product pricing out of the readiness budget criterion', () => {
    const analysis = analyzeRequest('The product costs $99 per month. Build a website.');
    expect(analysis.requirements.some(r => r.category === 'budget')).toBe(false);
    expect(analysis.missing.some(m => m.key === 'budget')).toBe(true);
  });

  it('still records a plain strong-cue budget without a currency symbol', () => {
    const req = extractRequirements('Budget 10000').find(r => r.category === 'budget');
    expect(req?.text).toBe('10000');
  });

  it('extracts alphanumeric currency amounts', () => {
    const req = extractRequirements('Budget is INR 50000').find(r => r.category === 'budget');
    expect(req?.text.toUpperCase()).toContain('INR 50000');
  });
});

describe('technology identification and segmentation (Fix F)', () => {
  it('does not split Next.js or Node.js across clauses', () => {
    const reqs = extractRequirements('Use Next.js and Node.js for the backend.');
    const tech = reqs.filter(r => r.category === 'technology').map(r => r.text);
    expect(tech).toContain('Next.js');
    expect(tech).toContain('Node.js');
  });

  it('keeps decimal amounts inside one clause with its evidence', () => {
    const req = extractRequirements('The budget is $1,299.99 in total.').find(r => r.category === 'budget');
    expect(req).toBeDefined();
    expect(req!.evidence!.quote).toContain('1,299.99');
    expect(req!.evidence!.quote.startsWith('The budget is')).toBe(true);
  });

  it('does not split version numbers', () => {
    const req = extractRequirements('Build version 2.1.4 of the tool.').find(r => r.category === 'objective');
    expect(req).toBeDefined();
    expect(req!.evidence!.quote).toContain('2.1.4');
  });

  it('still terminates sentences at real boundaries', () => {
    const reqs = extractRequirements('Build a website. Budget is $500.');
    expect(reqs.some(r => r.category === 'objective' && r.evidence!.quote === 'Build a website.')).toBe(true);
    expect(reqs.some(r => r.category === 'budget' && r.evidence!.quote.includes('Budget is $500.'))).toBe(true);
  });

  it('extracts React Native as one technology', () => {
    const tech = extractRequirements('Build the app with React Native.').filter(r => r.category === 'technology').map(r => r.text);
    expect(tech).toContain('React Native');
  });
});

describe('negation intelligence (Fix D)', () => {
  const text = 'Do not use React or Stripe. Use Vue instead.';
  const reqs = extractRequirements(text);

  it('records the rejected clause as an exclusion constraint', () => {
    const constraint = reqs.find(r => r.category === 'constraints');
    expect(constraint).toBeDefined();
    expect(constraint!.text).toContain('React');
    expect(constraint!.text).toContain('Stripe');
  });

  it('lists each rejected technology individually as an exclusion', () => {
    const exclusions = reqs.filter(r => r.category === 'constraints').map(r => r.text);
    expect(exclusions.some(t => /React/.test(t) && /excluded/i.test(t))).toBe(true);
    expect(exclusions.some(t => /Stripe/.test(t) && /excluded/i.test(t))).toBe(true);
  });

  it('never records React or Stripe as approved technologies', () => {
    const tech = reqs.filter(r => r.category === 'technology');
    expect(tech.some(r => /^react$/i.test(r.text))).toBe(false);
    expect(tech.some(r => /^stripe$/i.test(r.text))).toBe(false);
  });

  it('still records the approved technology from the positive clause', () => {
    const tech = reqs.filter(r => r.category === 'technology').map(r => r.text);
    expect(tech).toContain('Vue');
  });

  it('keeps positive technology requirements when nothing is rejected', () => {
    const positive = extractRequirements('Use React and Stripe for payments.');
    expect(positive.filter(r => r.category === 'technology').map(r => r.text).sort()).toEqual(['React', 'Stripe']);
    expect(positive.some(r => r.category === 'constraints')).toBe(false);
  });

  it('does not turn a negated request into a positive feature', () => {
    const r = extractRequirements('Do not include online payments.');
    expect(r.some(x => x.category === 'constraints')).toBe(true);
    expect(r.some(x => x.category === 'features')).toBe(false);
  });
});

describe('multiple requirements and irrelevant information', () => {
  it('extracts objective, budget and timeline from three separate sentences', () => {
    const reqs = extractRequirements('Create a website. Budget is $3,000. Deadline is June 1.');
    expect(reqs.some(r => r.category === 'objective')).toBe(true);
    expect(reqs.some(r => r.category === 'budget')).toBe(true);
    expect(reqs.some(r => r.category === 'timeline')).toBe(true);
  });

  it('extracts no requirements from purely irrelevant information', () => {
    expect(extractRequirements('The office has 12 chairs and opens at 9 AM.')).toHaveLength(0);
  });

  it('extracts no requirements from an empty string', () => {
    expect(extractRequirements('')).toHaveLength(0);
    expect(extractRequirements('   \n  ')).toHaveLength(0);
  });
});

describe('unicode and length boundaries', () => {
  it('keeps evidence offsets valid around accented and CJK characters', () => {
    const text = 'Build a café site for our Tokyo 東京 store.';
    const req = extractRequirements(text).find(r => r.category === 'objective');
    expect(req).toBeDefined();
    expect(isEvidenceValid(text, req!.evidence)).toBe(true);
    expect(req!.evidence!.quote).toBe(text.slice(req!.evidence!.start, req!.evidence!.end));
  });

  it('accepts a request just under the 50,000-character limit', () => {
    const text = 'Build a website. '.repeat(2900); /* ~49,300 chars */
    expect(text.length).toBeLessThan(50000);
    expect(() => analyzeRequest(text)).not.toThrow();
  });

  it('rejects a request over the 50,000-character limit', () => {
    expect(() => analyzeRequest('x'.repeat(50001))).toThrow(/50,000/);
  });

  it('rejects empty or whitespace-only input with a helpful message', () => {
    expect(() => analyzeRequest('   ')).toThrow(/paste a client request/i);
  });
});


describe('judge-adjudicated edge cases', () => {
  it('splits a mixed positive/negative technology clause: "Use Vue, not React"', () => {
    const reqs = extractRequirements('Use Vue, not React.');
    const tech = reqs.filter(r => r.category === 'technology');
    expect(tech.map(t => t.text.toLowerCase())).toContain('vue');
    expect(tech.map(t => t.text.toLowerCase())).not.toContain('react');
    const exclusions = reqs.filter(r => r.category === 'constraints').map(r => r.text);
    expect(exclusions.some(t => /react/i.test(t))).toBe(true);
    expect(exclusions.some(t => /vue/i.test(t))).toBe(false);
    const vue = tech.find(t => t.text.toLowerCase() === 'vue');
    expect(vue!.status).toBe('confirmed');
  });

  it("does not confirm a merely considered technology: \"We considered React but haven't decided\"", () => {
    const reqs = extractRequirements("We considered React but haven't decided.");
    const tech = reqs.filter(r => r.category === 'technology');
    expect(tech.filter(t => t.status === 'confirmed')).toHaveLength(0);
    for (const t of tech) expect(t.status).toBe('unclear');
    expect(reqs.filter(r => r.category === 'constraints')).toHaveLength(0);
  });

  it('still extracts the objective from a positive clause before an exclusion: "Create a website, no login required"', () => {
    const reqs = extractRequirements('Create a website, no login required.');
    const objective = reqs.find(r => r.category === 'objective');
    expect(objective).toBeDefined();
    expect(objective!.text).toContain('Create a website');
    expect(objective!.status).toBe('confirmed');
    const constraint = reqs.find(r => r.category === 'constraints');
    expect(constraint).toBeDefined();
    expect(constraint!.text).toContain('login');
  });
});

