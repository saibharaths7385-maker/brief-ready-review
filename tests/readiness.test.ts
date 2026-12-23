import { describe, expect, it } from 'vitest';
import { calculateReadiness } from '../src/engine/readiness';
import { analyzeRequest } from '../src/engine/analyze';
import type { Ambiguity, MissingItem, Requirement } from '../src/types';

function mkReq(partial: Partial<Requirement> & { text: string; category: Requirement['category'] }): Requirement {
  return {
    id: partial.id ?? 'r-' + Math.random().toString(36).slice(2),
    status: 'confirmed', explanation: 'test', optional: false, conditional: false,
    source: 'client', ...partial
  };
}
function mkMissing(importance: MissingItem['importance'], key = 'x'): MissingItem {
  return { id: 'm-' + key + Math.random(), key, label: key, status: 'missing', importance, explanation: 'e', question: 'q?' };
}
function mkAmb(id: string): Ambiguity {
  return { id, phrase: 'modern', start: 0, end: 6, explanation: 'e', consequence: 'c', question: 'q?' };
}

const fullBase: Requirement[] = [
  mkReq({ text: 'Build a website', category: 'objective' }),
  mkReq({ text: 'Do not add a blog', category: 'constraints' }),
  mkReq({ text: 'contact form', category: 'features' }),
  mkReq({ text: 'search', category: 'features' }),
  mkReq({ text: 'reviews', category: 'features' }),
  mkReq({ text: '$5,000', category: 'budget' }),
  mkReq({ text: 'June 1', category: 'timeline' }),
  mkReq({ text: 'forms validate', category: 'acceptance' }),
  mkReq({ text: 'teachers', category: 'audience' })
];

describe('readiness scoring rules (Fix H)', () => {
  it('empty input scores 0, not 10', () => {
    const result = calculateReadiness([], [], []);
    expect(result.score).toBe(0);
  });

  it('criteria still total exactly 100 possible points', () => {
    const result = calculateReadiness([], [], []);
    expect(result.criteria.reduce((sum, c) => sum + c.possible, 0)).toBe(100);
    expect(result.disclaimer).toMatch(/not a probability/i);
  });

  it('the ambiguity criterion earns nothing when no requirements exist', () => {
    const result = calculateReadiness([], [], []);
    const ambiguity = result.criteria.find(c => c.name === 'Ambiguity')!;
    expect(ambiguity.earned).toBe(0);
    expect(ambiguity.possible).toBe(10);
  });

  it('a complete message with no gaps scores 100', () => {
    const result = calculateReadiness(fullBase, [], []);
    expect(result.score).toBe(100);
  });

  it('optional requirements do not increase completeness', () => {
    const withOptional = calculateReadiness(
      [mkReq({ text: 'Build a website', category: 'objective', optional: true })], [], []);
    const withoutOptional = calculateReadiness(
      [mkReq({ text: 'Build a website', category: 'objective', optional: false })], [], []);
    expect(withOptional.score).toBeLessThan(withoutOptional.score);
    expect(withoutOptional.score - withOptional.score).toBe(15);
    expect(withOptional.criteria.find(c => c.name === 'Objective clarity')!.earned).toBe(0);
  });

  it('an optional budget never earns the budget criterion', () => {
    const result = calculateReadiness(
      [mkReq({ text: '$1,000', category: 'budget', optional: true })], [], []);
    expect(result.criteria.find(c => c.name === 'Budget availability')!.earned).toBe(0);
  });

  it('acceptance criteria earn their full 15 points when confirmed', () => {
    const result = calculateReadiness([mkReq({ text: 'all forms validate', category: 'acceptance' })], [], []);
    expect(result.criteria.find(c => c.name === 'Acceptance criteria')!.earned).toBe(15);
  });

  it('each unresolved critical information gap costs 3 points, capped at 15', () => {
    const oneGap = calculateReadiness(fullBase, [], [mkMissing('critical', 'a')]);
    const twoGaps = calculateReadiness(fullBase, [], [mkMissing('critical', 'a'), mkMissing('critical', 'b')]);
    const manyGaps = calculateReadiness(fullBase, [], Array.from({ length: 10 }, (_, i) => mkMissing('critical', String(i))));
    expect(oneGap.score).toBe(97);
    expect(twoGaps.score).toBe(94);
    expect(manyGaps.score).toBe(85); /* 100 − 15 cap */
    expect(oneGap.deductions.some(d => /critical information gap/i.test(d))).toBe(true);
  });

  it('non-critical missing items do not cost points', () => {
    const result = calculateReadiness(fullBase, [], [mkMissing('optional', 'a'), mkMissing('important', 'b')]);
    expect(result.score).toBe(100);
  });

  it('each unclear client requirement costs 2 points, capped at 10', () => {
    const one = calculateReadiness([...fullBase, mkReq({ text: 'modern design', category: 'design', status: 'unclear' })], [], []);
    const many = calculateReadiness(
      [...fullBase, ...Array.from({ length: 8 }, (_, i) => mkReq({ text: 'vague ' + i, category: 'design', status: 'unclear' }))], [], []);
    expect(one.score).toBe(98);
    expect(many.score).toBe(90); /* 100 − 10 cap */
  });

  it('vague phrases reduce the ambiguity criterion by 2 each', () => {
    const three = calculateReadiness(fullBase, [mkAmb('1'), mkAmb('2'), mkAmb('3')], []);
    const ambiguity = three.criteria.find(c => c.name === 'Ambiguity')!;
    expect(ambiguity.earned).toBe(4);
    expect(three.score).toBe(94);
  });

  it('the score is clamped between 0 and 100', () => {
    const negative = calculateReadiness([], [], Array.from({ length: 20 }, (_, i) => mkMissing('critical', String(i))));
    expect(negative.score).toBe(0);
    const analysis = analyzeRequest('Build a website. Budget $5,000. Deadline by June 1. Acceptance criteria: all forms work.');
    expect(analysis.readiness.score).toBeGreaterThanOrEqual(0);
    expect(analysis.readiness.score).toBeLessThanOrEqual(100);
  });

  it('deductions explain every point not earned', () => {
    const result = calculateReadiness([mkReq({ text: 'Build a website', category: 'objective' })], [], []);
    /* earned 15 + ambiguity 10 = 25 → 75 points missing across named criteria */
    const explained = result.deductions.reduce((sum, d) => sum + (Number.parseInt(d, 10) || 0), 0);
    expect(explained).toBe(75);
  });
});

