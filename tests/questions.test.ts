import { describe, expect, it } from 'vitest';
import { generateQuestions } from '../src/engine/questions';
import { findMissingInformation } from '../src/engine/missing';
import { analyzeRequest } from '../src/engine/analyze';
import type { Ambiguity, MissingItem, Requirement } from '../src/types';

function mkMissing(key: string, question: string, importance: MissingItem['importance'] = 'important'): MissingItem {
  return { id: 'm-' + key, key, label: key, status: 'missing', importance, explanation: 'e', question };
}
function mkAmb(id: string, question: string): Ambiguity {
  return { id, phrase: 'modern', start: 0, end: 6, explanation: 'e', consequence: 'c', question };
}
function mkReq(category: Requirement['category'], text: string): Requirement {
  return { id: 'r-' + text, text, category, status: 'confirmed', explanation: 'e', optional: false, conditional: false, source: 'client' };
}

describe('clarification intelligence (Fix J)', () => {
  it('separates missing details from vague details via kind', () => {
    const questions = generateQuestions(
      [mkMissing('budget', 'What budget range applies?')],
      [mkAmb('a1', 'Which visual references define “modern”?')],
      []
    );
    expect(questions.find(q => q.text.includes('budget'))?.kind).toBe('missing');
    expect(questions.find(q => q.text.includes('visual references'))?.kind).toBe('vague');
  });

  it('removes semantically redundant questions (one question per topic)', () => {
    const questions = generateQuestions(
      [mkMissing('timeline', 'What date or delivery window should be targeted?', 'critical')],
      [mkAmb('a1', 'What calendar date should be used as the deadline?')],
      []
    );
    const timelineQuestions = questions.filter(q => /date|deadline|delivery window/i.test(q.text));
    expect(timelineQuestions).toHaveLength(1);
    expect(timelineQuestions[0].kind).toBe('missing');
  });

  it('does not ask questions the client already answered', () => {
    const questions = generateQuestions(
      [mkMissing('budget', 'What budget range applies?')],
      [],
      [mkReq('budget', '$5,000')]
    );
    expect(questions.some(q => /budget/i.test(q.text))).toBe(false);
  });

  it('does not ask a vague question when the client already confirmed the topic', () => {
    const questions = generateQuestions(
      [],
      [mkAmb('a1', 'What budget range or maximum price is acceptable?')],
      [mkReq('budget', '$5,000')]
    );
    expect(questions).toHaveLength(0);
  });

  it('keeps the vague question when the topic is still unanswered', () => {
    const questions = generateQuestions(
      [],
      [mkAmb('a1', 'What budget range or maximum price is acceptable?')],
      [mkReq('objective', 'Build a website')]
    );
    expect(questions).toHaveLength(1);
    expect(questions[0].kind).toBe('vague');
  });

  it('prioritizes scope, cost and timeline questions first', () => {
    const questions = generateQuestions(
      [
        mkMissing('design', 'Are there visual references to follow?', 'optional'),
        mkMissing('timeline', 'What date should be targeted?', 'critical'),
        mkMissing('budget', 'What budget range applies?', 'important')
      ],
      [],
      []
    );
    expect(questions[0].text).toMatch(/date|budget/i); /* timeline or budget before design */
    expect(questions[questions.length - 1].text).toMatch(/visual references/i);
    expect(questions[0].priority).toBe('critical');
  });

  it('produces context-specific questions from project templates', () => {
    const missing = findMissingInformation('Build a booking app for customers.', 'mobile-app', []);
    expect(missing.some(m => m.key === 'platform')).toBe(true);
    const questions = generateQuestions(missing, [], []);
    expect(questions.some(q => /ios|android|operating systems/i.test(q.text))).toBe(true);
  });

  it('produces different context questions for a different project type', () => {
    const missing = findMissingInformation('Create a dashboard for the team.', 'dashboard', []);
    expect(missing.some(m => m.key === 'data-source')).toBe(true);
  });

  it('generates unique normalized question texts through analyzeRequest', () => {
    const analysis = analyzeRequest('Build a website quickly and make it affordable.');
    const keys = analysis.questions.map(q => q.text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim());
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('prioritizes the missing-detail question for a critical timeline gap as critical', () => {
    const missing = findMissingInformation('Build a website.', 'business-website', []);
    const questions = generateQuestions(missing, [], []);
    const timeline = questions.find(q => /date or delivery window/i.test(q.text));
    expect(timeline?.priority).toBe('critical');
    expect(timeline?.kind).toBe('missing');
  });
});

