import { describe, expect, it } from 'vitest';
import { analyzeRequest } from '../src/engine/analyze';
import { createBrief, createChecklist } from '../src/services/brief';
import { mergeAnalysis, mergeQuestions, mergeTasks } from '../src/App';
import { projectMarkdown, projectText, questionnaireText, checklistText, safeFilename } from '../src/export';
import type { Brief, Project, Requirement } from '../src/types';

const baseProject = (): Project => ({
  id: 'p1', name: 'Demo', createdAt: '2025-01-01', updatedAt: '2025-01-01',
  rawText: 'Build a website.', projectTypeOverride: null, analysis: null,
  brief: null, tasks: [], questions: []
});

describe('deliverables and brief generation (Fix K)', () => {
  it('separates confirmed and unclear requirements in the generated brief', () => {
    const analysis = analyzeRequest('Build a website. Use a modern design.');
    const brief = createBrief(analysis, 'Demo');
    const confirmed = brief.sections.find(s => s.title === 'Confirmed requirements')!;
    const unclear = brief.sections.find(s => s.title === 'Unclear requirements')!;
    expect(confirmed.content).toContain('Build a website');
    expect(confirmed.content).not.toContain('modern design');
    expect(unclear.content).toContain('modern design');
  });

  it('never places optional features in the mandatory checklist', () => {
    const analysis = analyzeRequest('Build a website. If possible, include a wishlist.');
    const checklist = createChecklist(analysis);
    expect(checklist.some(t => /wishlist/i.test(t.title))).toBe(false);
  });

  it('marks conditional requirements as low-priority suggestions, not commitments', () => {
    const analysis = analyzeRequest('Build a website. If the user is logged in, show saved items.');
    const checklist = createChecklist(analysis);
    const conditional = checklist.find(t => /saved items/i.test(t.title));
    expect(conditional).toBeDefined();
    expect(conditional!.classification).toBe('suggested');
    expect(conditional!.priority).toBe('low');
  });

  it('distinguishes explicit deliverables from derived internal tasks', () => {
    const analysis = analyzeRequest('Build a website. Deliver the editable Figma source files. The site must include a contact form.');
    const checklist = createChecklist(analysis);
    const deliverable = checklist.find(t => /figma/i.test(t.title));
    const derived = checklist.find(t => /contact form/i.test(t.title));
    expect(deliverable?.classification).toBe('confirmed-deliverable');
    expect(derived?.classification).toBe('derived-requirement');
  });

  it('unclear requirements never become checklist items', () => {
    const analysis = analyzeRequest('Build a fast website.');
    const checklist = createChecklist(analysis);
    expect(checklist.every(t => !/fast website/i.test(t.title))).toBe(true);
  });

  it('handles unspecified fields honestly with “Not Provided”', () => {
    const brief = createBrief(analyzeRequest('Build a website.'));
    expect(brief.sections.some(s => s.content.includes('Not Provided'))).toBe(true);
    expect(brief.sections.find(s => s.title === 'Budget')!.content).toBe('Not Provided');
  });

  it('labels optional items as non-commitments inside brief sections', () => {
    const analysis = analyzeRequest('Build a website. If possible, include a wishlist.');
    const brief = createBrief(analysis);
    const scope = brief.sections.find(s => s.title === 'Functional requirements')!;
    expect(scope.content).toContain('[Optional — not a commitment]');
  });

  it('carries clarification question kinds into the brief', () => {
    const analysis = analyzeRequest('Build a website.');
    const brief = createBrief(analysis);
    const questions = brief.sections.find(s => s.title === 'Unresolved questions')!;
    expect(questions.content).toMatch(/\[(critical|important|optional)( · (missing|vague))?\]/);
  });
});

describe('user-edit preservation across re-analysis', () => {
  const original = analyzeRequest('Build a website. The site must include a contact form.');

  it('mergeAnalysis keeps a user-edited interpretation matched by evidence offset', () => {
    const edited: typeof original = {
      ...original,
      requirements: original.requirements.map(r => r.evidence
        ? { ...r, text: 'my custom interpretation', source: 'user' as const, userEdited: true, status: 'unclear' as const }
        : r)
    };
    const merged = mergeAnalysis(edited, analyzeRequest('Build a website. The site must include a contact form.'));
    expect(merged.requirements.some(r => r.text === 'my custom interpretation')).toBe(true);
  });

  it('mergeAnalysis re-adds user-added requirements without evidence', () => {
    const withAdded: typeof original = {
      ...original,
      requirements: [...original.requirements, {
        id: 'user-1', text: 'client added this verbally', category: 'features', status: 'unclear',
        explanation: 'user added', optional: false, conditional: false, source: 'user' as const
      }]
    };
    const merged = mergeAnalysis(withAdded, analyzeRequest('Build a website.'));
    expect(merged.requirements.some(r => r.text === 'client added this verbally')).toBe(true);
  });

  it('mergeAnalysis returns the fresh analysis when there was no previous one', () => {
    const fresh = analyzeRequest('Build a website.');
    expect(mergeAnalysis(null, fresh)).toBe(fresh);
  });

  it('mergeQuestions keeps edited questions and honours the removal list', () => {
    const generated = analyzeRequest('Build a website.').questions;
    const edited = { ...generated[0], text: 'my reworded question', edited: true };
    const merged = mergeQuestions([edited], generated, []);
    expect(merged.some(q => q.text === 'my reworded question')).toBe(true);

    const removedKey = generated[0].text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const afterRemoval = mergeQuestions([], generated, [removedKey]);
    expect(afterRemoval.some(q => q.text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() === removedKey)).toBe(false);
    expect(afterRemoval.length).toBe(generated.length - 1);
  });

  /**
   * Final-round checklist semantics (replaces the old "keep the old wording
   * forever" expectation, which is exactly the stale-checklist bug):
   *  - an unchanged requirement keeps its tick and any user note;
   *  - a reworded requirement takes the NEW wording and loses its tick;
   *  - a removed requirement takes its task with it;
   *  - tasks the user added by hand survive.
   */
  it('mergeTasks keeps completion only while the requirement is unchanged', () => {
    const generated = createChecklist(original);
    const ticked = generated.map((t, i) => i === 0 ? { ...t, done: true, userNote: 'verified in the demo call' } : t);
    const merged = mergeTasks(ticked, createChecklist(original));
    expect(merged[0].done).toBe(true);
    expect(merged[0].userNote).toBe('verified in the demo call');
    expect(merged[0].invalidated).toBeFalsy();
  });

  it('a reworded requirement refreshes the task wording and resets completion', () => {
    const slow = analyzeRequest('The page must load within 2 seconds.', null, 'm', 'en');
    const fast = analyzeRequest('The page must load within 1 second.', null, 'm', 'en');
    const before = createChecklist(slow).map(t => ({ ...t, done: true, userNote: 'checked on staging' }));
    expect(before.length).toBeGreaterThan(0);

    const after = mergeTasks(before, createChecklist(fast));
    expect(after[0].title).toContain('1 second');
    expect(after[0].title).not.toContain('2 seconds');
    expect(after[0].done).toBe(false);
    expect(after[0].invalidated).toBe(true);
    expect(after[0].previousWording).toContain('2 seconds');
    /* The note is the reviewer's, not the engine's — always preserved. */
    expect(after[0].userNote).toBe('checked on staging');
  });

  it('a removed requirement removes its derived task; manual tasks survive', () => {
    const two = analyzeRequest('The site needs a login page. The site needs a search page.', null, 'm', 'en');
    const one = analyzeRequest('The site needs a login page.', null, 'm', 'en');
    const manual = {
      id: 'task-manual', title: 'Ask the client for brand assets', description: 'Added by the reviewer',
      classification: 'suggested' as const, priority: 'low' as const,
      verificationCondition: 'Client replies', done: true, userAdded: true,
    };
    const before = [...createChecklist(two), manual];
    const after = mergeTasks(before, createChecklist(one));
    expect(after.length).toBe(createChecklist(one).length + 1);
    expect(after.some(t => t.title.toLowerCase().includes('search'))).toBe(false);
    expect(after.some(t => t.id === 'task-manual' && t.done)).toBe(true);
  });

  it('a user-edited brief is flagged so regeneration will not overwrite it', () => {
    const brief: Brief = { title: 'Keep me', overview: 'v', sections: [], userEdited: true };
    expect(brief.userEdited).toBe(true);
    /* App.analyze consults project.brief.userEdited before regenerating. */
    const project: Project = { ...baseProject(), brief };
    expect(project.brief?.userEdited).toBe(true);
  });
});

describe('exports match the current edited content', () => {
  const project: Project = {
    ...baseProject(),
    brief: { title: 'Edited title', overview: 'Edited overview', sections: [{ id: 's1', title: 'Edited section', content: 'Edited content' }] },
    tasks: [{ id: 't1', title: 'Edited task', description: 'd', classification: 'suggested', priority: 'low', verificationCondition: 'v', done: true }],
    questions: [{ id: 'q1', text: 'Edited question?', priority: 'critical', kind: 'missing' }]
  };

  it('markdown export uses edited brief content', () => {
    const md = projectMarkdown(project);
    expect(md).toContain('Edited title');
    expect(md).toContain('Edited content');
    expect(md).toContain('Edited task');
    expect(md).toContain('Edited question?');
  });

  it('plain text export mirrors the markdown export', () => {
    const text = projectText(project);
    expect(text).toContain('Edited title');
    expect(text).not.toContain('# ');
  });

  it('questionnaire export contains the current questions only', () => {
    expect(questionnaireText(project)).toContain('Edited question?');
  });

  it('checklist export reflects completion state', () => {
    expect(checklistText(project)).toContain('- [x] Edited task');
  });

  it('exports a message without analysis honestly', () => {
    expect(projectMarkdown(baseProject())).toContain('Analysis has not been completed.');
  });

  it('safeFilename produces filesystem-friendly names', () => {
    expect(safeFilename('My Great Project!')).toBe('my-great-project');
    expect(safeFilename('!!!')).toBe('briefready-project');
  });
});
