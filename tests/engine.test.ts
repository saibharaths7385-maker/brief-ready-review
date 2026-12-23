import { describe, expect, it } from 'vitest';
import { analyzeRequest } from '../src/engine/analyze';
import { classifyProjectType } from '../src/engine/context';
import { findAmbiguities } from '../src/engine/ambiguity';
import { isEvidenceValid } from '../src/engine/evidence';
import { calculateReadiness } from '../src/engine/readiness';
import { extractRequirements } from '../src/engine/extraction';
import { generateQuestions } from '../src/engine/questions';
import { createBrief } from '../src/services/brief';
import { projectMarkdown } from '../src/export';
import { parseProjectImport, saveProjects, loadProjects, STORAGE_KEY } from '../src/storage/projectStore';
import type { Project } from '../src/types';

const contextCases: Array<[string, string]> = [
  ['Build an online store for books.', 'ecommerce-website'],
  ['Create a portfolio website for a photographer.', 'portfolio-website'],
  ['Build an iOS and Android mobile app.', 'mobile-app'],
  ['Create a SaaS subscription platform.', 'saas-platform'],
  ['Build a sales dashboard with charts.', 'dashboard'],
  ['Create an AI chatbot for customer support.', 'ai-application'],
  ['Design a company website.', 'business-website'],
  ['Create a graphic design and logo identity.', 'graphic-design'],
  ['Automate invoice processing between two systems.', 'automation-project'],
  ['Build a small utility in Python.', 'general-software']
];
describe('project classification: 10 independently specified cases', () => {
  it.each(contextCases)('%s -> %s', (text, expected) => expect(classifyProjectType(text)).toBe(expected));
});

const moneyCases = [
  'Budget $5,000', 'Budget is INR 50000', 'Budget: 2500 USD', 'The cost is €1,200',
  'I can spend 3,000 rupees', 'Price around £800', 'Budget 10000', 'It costs $1,299.99',
  'Maximum spend is ₹75000', 'Our project fee is 900 EUR'
];
describe('numeric budget extraction: 10 cases', () => {
  it.each(moneyCases)('recognizes a numeric budget in: %s', text => {
    expect(extractRequirements(text).some(r => r.category === 'budget')).toBe(true);
  });
});

const deadlineCases = [
  'Deadline is March 10', 'Deliver by 30 June', 'Finish within 2 weeks',
  'Launch on 2026-09-10', 'Deadline: 2026/10/01', 'Due Friday',
  'Complete in 3 months', 'Finish by 15/06/2026', 'Deadline is next Friday',
  'Launch by end of December'
];
describe('explicit deadline extraction: 10 cases', () => {
  it.each(deadlineCases)('recognizes a timeline in: %s', text => {
    expect(extractRequirements(text).some(r => r.category === 'timeline')).toBe(true);
  });
});

const evidenceCases: Array<[string, string]> = [
  ['Build a website for a local bakery.', 'objective'],
  ['The app must include a contact form.', 'features'],
  ['The deadline is June 1.', 'timeline'],
  ['Budget is $5,000.', 'budget'],
  ['Use React and TypeScript.', 'technology'],
  ['The target audience is teachers.', 'audience'],
  ['Do not include online payments.', 'constraints'],
  ['Deliver the editable Figma source files.', 'deliverables'],
  ['Acceptance criteria: every form validates.', 'acceptance'],
  ['Integrate the Stripe API.', 'integrations']
];
describe('requirement extraction and exact evidence: 10 cases', () => {
  it.each(evidenceCases)('extracts %s as %s with valid evidence', (text, category) => {
    const requirements = extractRequirements(text);
    const match = requirements.find(r => r.category === category);
    expect(match).toBeDefined();
    expect(isEvidenceValid(text, match?.evidence)).toBe(true);
    expect(match?.evidence?.quote).toBe(text.slice(match!.evidence!.start, match!.evidence!.end));
  });
});

const vagueCases = [
  'Use a modern design for the website.',
  'Finish the work quickly.',
  'Complete it as soon as possible.',
  'The app should be user-friendly.',
  'Keep the product affordable.',
  'Make the brand look professional.',
  'The service must be secure.',
  'The page should be fast.',
  'Build a scalable platform.',
  'Make a simple website.'
];
describe('contextual ambiguity detection: 10 cases', () => {
  it.each(vagueCases)('flags relevant vague language in: %s', text => expect(findAmbiguities(text).length).toBeGreaterThan(0));
});

describe('negation, optionality, conditions, and edge cases', () => {
  it('preserves a negated request as a constraint, not a positive feature', () => {
    const reqs = extractRequirements('Do not include online payments.');
    expect(reqs.some(r => r.category === 'constraints')).toBe(true);
    expect(reqs.some(r => r.category === 'features' && /payments/i.test(r.text))).toBe(false);
  });
  it('marks an explicitly optional request', () => {
    const item = extractRequirements('If possible, include a wishlist.').find(r => r.category === 'features');
    expect(item?.optional).toBe(true);
    expect(item?.conditional).toBe(true);
  });
  it('marks a conditional requirement', () => {
    expect(extractRequirements('If the user is logged in, show saved items.').some(r => r.conditional)).toBe(true);
  });
  it('rejects empty input', () => expect(() => analyzeRequest('   ')).toThrow(/request/i));
  it('rejects overlong input', () => expect(() => analyzeRequest('x'.repeat(50001))).toThrow(/50,000/));
  it('supports Unicode in evidence offsets', () => {
    const text = 'Build a café website for 東京 visitors.';
    const req = extractRequirements(text).find(r => r.category === 'objective');
    expect(isEvidenceValid(text, req?.evidence)).toBe(true);
  });
  it('handles a long but supported message', () => {
    const text = ('Build a website with a contact form. ').repeat(1000);
    expect(() => analyzeRequest(text)).not.toThrow();
  });
  it('reports a vague budget mention as insufficient rather than inventing a number', () => {
    const analysis = analyzeRequest('The project should be affordable.');
    expect(analysis.requirements.some(r => r.category === 'budget' && r.status === 'confirmed')).toBe(false);
    expect(analysis.missing.some(m => m.key === 'budget')).toBe(true);
  });
  it('generates questions from actual missing fields and avoids exact duplicates', () => {
    const analysis = analyzeRequest('Build a website quickly.');
    const texts = analysis.questions.map(q => q.text.toLowerCase());
    expect(new Set(texts).size).toBe(texts.length);
    expect(analysis.questions.some(q => /date|delivery window/i.test(q.text))).toBe(true);
  });
  it('readiness has documented criteria totaling 100 possible points', () => {
    const result = calculateReadiness([], [], []);
    expect(result.criteria.reduce((sum, item) => sum + item.possible, 0)).toBe(100);
    expect(result.score).toBe(0);
    expect(result.disclaimer).toMatch(/not a probability/i);
  });
  it('readiness is capped between zero and 100', () => {
    const result = analyzeRequest('Build a website. Budget $5,000. Deadline by June 1. Acceptance criteria: all forms work.');
    expect(result.readiness.score).toBeGreaterThanOrEqual(0);
    expect(result.readiness.score).toBeLessThanOrEqual(100);
  });
  it('creates a brief with explicit unspecified values', () => {
    const brief = createBrief(analyzeRequest('Build a website.'));
    expect(brief.sections.some(s => s.content.includes('Not Provided') || s.content.includes('To Be Confirmed'))).toBe(true);
  });
});

describe('exports and local persistence', () => {
  const project: Project = {
    id: 'p1', name: 'Demo', createdAt: '2025-01-01', updatedAt: '2025-01-01',
    rawText: 'Build a website.', projectTypeOverride: null, analysis: null,
    brief: { title: 'Edited title', overview: 'Edited overview', sections: [{ id: 's1', title: 'Edited section', content: 'Edited content' }] },
    tasks: [], questions: []
  };
  it('exports the edited brief content, not a stale generated copy', () => {
    const md = projectMarkdown(project);
    expect(md).toContain('Edited title');
    expect(md).toContain('Edited content');
  });
  it('rejects malformed JSON imports', () => expect(() => parseProjectImport('{broken')).toThrow(/valid JSON/i));
  it('rejects a structurally invalid import', () => expect(() => parseProjectImport('{"projects":[{"x":1}]}')).toThrow(/format/i));
  it('round-trips validated local projects', () => {
    localStorage.removeItem(STORAGE_KEY);
    expect(saveProjects([project]).ok).toBe(true);
    expect(loadProjects()[0]?.brief?.title).toBe('Edited title');
  });
  it('creates a valid evidence quotation only when offsets match', () => {
    expect(isEvidenceValid('Client said build a site', { quote: 'build a site', start: 12, end: 24, sourceRef: 'x' })).toBe(true);
    expect(isEvidenceValid('Client said build a site', { quote: 'invented', start: 12, end: 20, sourceRef: 'x' })).toBe(false);
  });
});

