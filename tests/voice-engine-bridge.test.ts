/**
 * The voice reading must reach the requirement engine.
 *
 * Reported defect: the panel read the specification sentence correctly while the
 * analysis of the same words produced no budget, a feature called "ಬೇಕು", and
 * "payment gateway" as something the client wanted. The panel was right and the
 * brief was wrong, which is the worst possible split.
 *
 * These tests go through `analyzeRequest` — the same function the studio calls —
 * with `fromSpeech: true`, which is what the studio passes when the message came
 * from a reviewed dictation.
 */
import { describe, expect, it } from 'vitest';
import { analyzeRequest } from '../src/engine/analyze';
import { requirementDisposition } from '../src/engine/classification';
import { processAnswer } from '../src/engine/clarification';
import { compareSnapshots, createSnapshot } from '../src/engine/scope';
import { applyAcceptedChange } from '../src/engine/scope/apply';
import type { Requirement } from '../src/types';

const SPEC = 'I need an attendance website, budget twenty thousand hai, Kannada support ಬೇಕು, but payment gateway nahi chahiye.';

function spoken(text: string) {
  return analyzeRequest(text, null, 'message:p1', 'en', { fromSpeech: true });
}

/**
 * Find a requirement by wording, ignoring the objective and any statement that
 * quotes the whole request — those contain every word and would match anything.
 */
const find = (requirements: Requirement[], needle: string) =>
  requirements.find(requirement =>
    requirement.category !== 'objective'
    && requirement.text.toLowerCase().includes(needle.toLowerCase())
    && requirement.text.length < 90);

describe('the specification sentence, read as speech', () => {
  const analysis = spoken(SPEC);

  it('records the project', () => {
    expect(analysis.projectType).toBe('business-website');
    expect(analysis.requirements.some(requirement => /attendance/i.test(requirement.text))).toBe(true);
  });

  it('records the budget the client said out loud', () => {
    const budget = find(analysis.requirements, 'twenty thousand');
    expect(budget).toBeDefined();
    expect(budget!.category).toBe('budget');
    expect(budget!.interpretedAmount).toEqual({ amount: 20000, currency: 'INR', assumed: true, display: '₹20,000' });
    expect(budget!.text).toContain('twenty thousand');
  });

  it('does not report the budget as missing once it has been spoken', () => {
    expect(analysis.missing.map(item => item.key)).not.toContain('budget');
  });

  it('records Kannada support as a wanted feature, in the client’s words', () => {
    const feature = find(analysis.requirements, 'kannada support');
    expect(feature).toBeDefined();
    expect(feature!.category).toBe('features');
    expect(feature!.excluded).toBeFalsy();
    expect(requirementDisposition(feature!)).toBe('mandatory');
  });

  it('marks the payment gateway as excluded, never as something wanted', () => {
    const gateway = find(analysis.requirements, 'payment gateway');
    expect(gateway).toBeDefined();
    expect(gateway!.excluded).toBe(true);
    expect(gateway!.category).toBe('constraints');
    expect(requirementDisposition(gateway!)).toBe('excluded');
    /* No other requirement may mention it as a feature. */
    const asWanted = analysis.requirements.filter(requirement =>
      /payment gateway/i.test(requirement.text) && !requirement.excluded);
    expect(asWanted).toEqual([]);
  });

  it('drops the isolated language marker and the whole-sentence duplicates', () => {
    expect(analysis.requirements.some(requirement => requirement.text.trim() === 'ಬೇಕು')).toBe(false);
    const wholeRequest = analysis.requirements.filter(requirement =>
      requirement.category !== 'objective'
      && requirement.text.replace(/\s+/g, ' ') === SPEC.replace(/\.$/, ''));
    expect(wholeRequest).toEqual([]);
  });

  it('quotes every requirement from the transcript, character for character', () => {
    for (const requirement of analysis.requirements) {
      const evidence = requirement.evidence;
      expect(evidence).toBeDefined();
      expect(SPEC.slice(evidence!.start, evidence!.end)).toBe(evidence!.quote);
    }
  });

  it('keeps the transcript itself out of the analysis — nothing is rewritten', () => {
    const budget = find(analysis.requirements, 'twenty thousand')!;
    expect(budget.evidence!.quote).toContain('twenty thousand');
    expect(budget.text).not.toContain('₹');
  });
});

describe('spoken budgets and exclusions in other languages', () => {
  it('reads a romanised Hindi budget and exclusion', () => {
    const analysis = spoken('Mujhe ek website chahiye, budget bees hazaar, login nahi chahiye.');
    const budget = find(analysis.requirements, 'bees hazaar');
    expect(budget?.interpretedAmount?.amount).toBe(20000);
    const login = find(analysis.requirements, 'login');
    expect(login?.excluded).toBe(true);
  });

  it('reads a Kannada exclusion in romanised form', () => {
    const analysis = spoken('Namma oru website beku, budget twenty thousand, payment gateway beda.');
    expect(find(analysis.requirements, 'payment gateway')?.excluded).toBe(true);
    expect(find(analysis.requirements, 'twenty thousand')?.interpretedAmount?.amount).toBe(20000);
  });

  it('marks a stated condition as a condition, not as a commitment', () => {
    const analysis = spoken('We need a booking website, and include a chat feature if the budget allows.');
    const chat = find(analysis.requirements, 'chat');
    expect(chat).toBeDefined();
    expect(chat!.conditional).toBe(true);
    expect(chat!.condition).toMatch(/budget allows/i);
    expect(requirementDisposition(chat!)).toBe('conditional');
  });
});

describe('typed requests keep the behaviour they had', () => {
  it('does not apply the speech bridge to typed text', () => {
    const typed = analyzeRequest(SPEC, null, 'message:p1', 'en');
    const observed = analyzeRequest(SPEC, null, 'message:p1', 'en', { fromSpeech: true });
    /* The typed path is unchanged: whatever it produced before, it produces now. */
    expect(typed.requirements.some(requirement => requirement.interpretedAmount)).toBe(false);
    expect(observed.requirements.some(requirement => requirement.interpretedAmount)).toBe(true);
  });

  it('tidies an ordinary English request without changing its meaning', () => {
    const text = 'We need a five page website with a contact form, budget £8,000, delivery by 15 March 2027.';
    const typed = analyzeRequest(text, null, 'message:p1', 'en');
    const spokenVersion = analyzeRequest(text, null, 'message:p1', 'en', { fromSpeech: true });
    const summary = (analysis: ReturnType<typeof analyzeRequest>) =>
      analysis.requirements
        .filter(requirement => requirement.category !== 'objective')
        .map(requirement => `${requirement.category}:${requirement.text}`)
        .sort();
    /* Everything the typed path found is still there, and the spoken path drops
       the two number fragments the budget clause used to produce as "features"
       ("budget £8", "000"). Nothing is added. */
    for (const item of summary(spokenVersion)) expect(summary(typed)).toContain(item);
    expect(summary(typed).length).toBeGreaterThan(summary(spokenVersion).length);
    expect(summary(spokenVersion).some(item => item.startsWith('features:000'))).toBe(false);
    /* A dictated sentence has no punctuation to end the objective clause, so the
       whole request used to become the objective. Speaking it now names the thing
       to build, quoted from the same words. */
    const typedObjective = typed.requirements.find(requirement => requirement.category === 'objective')!;
    const spokenObjective = spokenVersion.requirements.find(requirement => requirement.category === 'objective')!;
    expect(typedObjective.text.length).toBeGreaterThan(60);
    expect(spokenObjective.text).toBe('five page website with contact form');
    expect(text.slice(spokenObjective.evidence!.start, spokenObjective.evidence!.end))
      .toBe(spokenObjective.evidence!.quote);
    expect(typed.missing.map(item => item.key)).not.toContain('budget');
  });
});

describe('a dictated clarification answer goes through the same reading', () => {
  function project() {
    const analysis = analyzeRequest('We need an attendance website.', null, 'msg', 'en');
    return {
      id: 'p1', name: 'Attendance', rawText: 'We need an attendance website.', sourceRef: 'msg',
      createdAt: '2026-12-22T00:00:00.000Z', updatedAt: '2026-12-22T00:00:00.000Z',
      analysis, questions: analysis.questions, answers: [], proposals: [], snapshots: [], comparisons: [],
      conflicts: [], checklist: [], brief: null,
    } as unknown as Parameters<typeof processAnswer>[0];
  }

  const answer = 'Budget twenty thousand hai, login nahi chahiye.';

  it('accepts a spoken figure as a figure, not as a vague answer', () => {
    const proj = project();
    const question = proj.questions.find(item => /budget/i.test(item.text)) ?? proj.questions[0]!;
    const result = processAnswer(proj, question, answer, '2026-12-22T00:00:00.000Z', true);
    expect(result.answer.validation.issues).toEqual([]);
    expect(result.answer.status).toBe('proposed');
  });

  it('carries the interpretation and the exclusion into the proposal', () => {
    const proj = project();
    const question = proj.questions.find(item => /budget/i.test(item.text)) ?? proj.questions[0]!;
    const result = processAnswer(proj, question, answer, '2026-12-22T00:00:00.000Z', true);
    const added = result.proposal!.addRequirements;
    const budget = added.find(requirement => requirement.category === 'budget');
    const login = added.find(requirement => /login/i.test(requirement.text));
    expect(budget?.interpretedAmount?.amount).toBe(20000);
    expect(login?.excluded).toBe(true);
    /* And the summary a reviewer reads says so in words. */
    const summary = result.proposal!.summary.join(' ');
    expect(summary).toContain('₹20,000');
    expect(summary).toContain('Records “login” as excluded');
  });

  it('does not manufacture a contradiction between a statement and its own exclusion', () => {
    const proj = project();
    const question = proj.questions.find(item => /budget/i.test(item.text)) ?? proj.questions[0]!;
    const result = processAnswer(proj, question, answer, '2026-12-22T00:00:00.000Z', true);
    expect(result.conflicts).toEqual([]);
  });
});

describe('a spoken scope revision reaches the comparison', () => {
  it('adds the newly spoken budget and records the newly excluded feature', () => {
    const first = analyzeRequest('We need an attendance website with Kannada support.', null, 'msg', 'en');
    const before = createSnapshot({
      projectId: 'p1', version: 1, rawText: 'We need an attendance website with Kannada support.',
      sourceRef: 'msg', requirements: first.requirements, analysis: first,
      readinessScore: first.readiness.score, brief: null,
    });
    const revisedText = 'We need an attendance website with Kannada support, budget thirty thousand hai, but chat feature nahi chahiye.';
    const second = analyzeRequest(revisedText, null, 'msg', 'en', { fromSpeech: true });
    const after = createSnapshot({
      projectId: 'p1', version: 2, rawText: revisedText, sourceRef: 'msg',
      requirements: second.requirements, analysis: second,
      readinessScore: second.readiness.score, brief: null,
    });

    const comparison = compareSnapshots(before, after, { projectId: 'p1', mode: 'follow-up' });
    const added = comparison.changes.filter(change => change.kind === 'added');
    const budget = added.find(change => /thirty thousand/i.test(change.after?.text ?? ''));
    const chat = added.find(change => /chat feature/i.test(change.after?.text ?? ''));
    expect(budget).toBeDefined();
    expect(budget!.after!.interpretedAmount?.amount).toBe(30000);
    expect(chat).toBeDefined();
    expect(chat!.after!.excluded).toBe(true);
    /* Kannada support was already there and must not be re-added. */
    expect(added.some(change => /kannada support/i.test(change.after?.text ?? ''))).toBe(false);

    /* Accepting both changes keeps what they mean, not just their words. */
    const withBudget = applyAcceptedChange(second, { ...budget!, review: 'accepted' });
    const budgetRequirement = withBudget.requirements.find(item => /thirty thousand/i.test(item.text));
    expect(budgetRequirement?.interpretedAmount?.amount).toBe(30000);
    const withChat = applyAcceptedChange(second, { ...chat!, review: 'accepted' });
    const chatRequirement = withChat.requirements.find(item => /chat feature/i.test(item.text));
    expect(chatRequirement?.excluded).toBe(true);
  });
});

describe('a dictated request in a language the interpreter does not read', () => {
  it('keeps every requirement the extractor produced', () => {
    const text = 'Necesito un sitio web de asistencia con un presupuesto de veinte mil rupias.';
    const typed = analyzeRequest(text, null, 'msg', 'en');
    const spokenVersion = analyzeRequest(text, null, 'msg', 'en', { fromSpeech: true });
    const summary = (analysis: ReturnType<typeof analyzeRequest>) =>
      analysis.requirements.map(requirement => `${requirement.category}:${requirement.text}`).sort();
    expect(summary(spokenVersion)).toEqual(summary(typed));
    /* Nothing is tidied away on a reading that understood nothing: the extractor's
       own requirement survives as it was, even though it quotes the whole
       sentence. */
    expect(spokenVersion.requirements).toHaveLength(typed.requirements.length);
    expect(spokenVersion.requirements.some(requirement => /asistencia/i.test(requirement.text))).toBe(true);
  });
});
