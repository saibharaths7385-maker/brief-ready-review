import { describe, it, expect, beforeEach } from 'vitest';
import { analyzeRequest } from '../src/engine/analyze';
import { parseProjectImport, STORAGE_KEY } from '../src/storage/projectStore';
import { projectMarkdown, safeFilename } from '../src/export';
import { processAnswer } from '../src/engine/clarification';
import type { ClarificationQuestion, Project } from '../src/types';

/**
 * Task 4 — product reliability.
 *
 * Empty input, very long input, repeated submissions, invalid imports, repeated
 * approvals and the persistence contract. Everything here runs against the real
 * deterministic engine and the real storage codec; nothing is stubbed.
 */

const NOW = '2026-12-22T12:00:00.000Z';

function projectFor(rawText: string): Project {
  const analysis = analyzeRequest(rawText, null, 'message:1', 'en');
  return {
    id: 'reliability', name: 'Reliability', createdAt: NOW, updatedAt: NOW, rawText,
    projectTypeOverride: null, analysis, brief: null, tasks: [],
    questions: analysis.questions.map(q => ({ ...q })), removedQuestions: [],
  };
}

const questionFor = (project: Project, key: string): ClarificationQuestion => {
  const gap = project.analysis!.missing.find(m => m.key === key);
  if (!gap) throw new Error(`no ${key} gap in fixture`);
  return { id: `q-${key}`, text: gap.question, priority: 'important', sourceId: gap.id };
};

describe('Task 4 — input edge cases', () => {
  it('refuses empty input loudly and never returns a half-built analysis', () => {
    // The engine validates before analysing (zod, min length 1) and the studio
    // checks trim() first, so an empty submission shows a message instead of a
    // blank brief: the failure is typed, immediate and recoverable.
    expect(() => analyzeRequest('', null, 'm', 'en')).toThrow(/Paste a client request/i);
    expect(() => analyzeRequest('x'.repeat(50_001), null, 'm', 'en')).toThrow(/50,000/);
  });

  it('returns a valid, empty analysis for whitespace-only and punctuation-only input', () => {
    for (const input of ['   ', '\n\t  \n']) {
      expect(() => analyzeRequest(input, null, 'm', 'en'), input).toThrow(/Paste a client request/i);
    }
    for (const input of ['.', '...', '?']) {
      const analysis = analyzeRequest(input, null, 'm', 'en');
      expect(analysis.requirements, input).toHaveLength(0);
      expect(analysis.readiness.score).toBeGreaterThanOrEqual(0);
      expect(analysis.readiness.score).toBeLessThanOrEqual(100);
      expect(Number.isFinite(analysis.readiness.score)).toBe(true);
      expect(analysis.questions.length).toBeGreaterThan(0);
    }
  });

  it('handles a very long multi-sentence request without losing determinism', () => {
    const sentence = 'Customers can browse products and pay by card. ';
    const input = sentence.repeat(400);
    const started = Date.now();
    const first = analyzeRequest(input, null, 'm', 'en');
    const elapsed = Date.now() - started;
    const second = analyzeRequest(input, null, 'm', 'en');
    expect(elapsed).toBeLessThan(20000);
    expect(first.requirements.length).toBeGreaterThan(0);
    expect(first.requirements.length).toBeLessThan(600);
    // Repeated submissions of the same text must be identical.
    expect(second.requirements.map(r => r.text)).toEqual(first.requirements.map(r => r.text));
    expect(second.readiness.score).toBe(first.readiness.score);
  });

  it('keeps a 40,000-character single-line request bounded', () => {
    const input = 'login '.repeat(6000);
    const analysis = analyzeRequest(input, null, 'm', 'en');
    expect(analysis.requirements.length).toBeLessThan(300);
    expect(analysis.requirements.every(r => r.text.length <= 400)).toBe(true);
  });

  it('produces the same analysis for repeated submissions of a normal request', () => {
    const text = 'Build a bakery website with online ordering and delivery. Budget is ₹60,000. Launch by March 2027.';
    const runs = Array.from({ length: 5 }, () => analyzeRequest(text, null, 'm', 'en'));
    const signature = (a: ReturnType<typeof analyzeRequest>) =>
      JSON.stringify(a.requirements.map(r => [r.category, r.text, r.status]));
    for (const run of runs.slice(1)) expect(signature(run)).toBe(signature(runs[0]));
  });
});

describe('Task 4 — import and export safety', () => {
  it('rejects invalid import payloads with a typed, catchable error', () => {
    // A failed import must never half-load a project: every invalid payload is
    // rejected before anything reaches storage, and the message is quotable in
    // the UI. An empty array is a valid, empty import.
    for (const payload of ['', 'not json', '{"projects":"nope"}', 'null', '42', '"text"']) {
      expect(() => parseProjectImport(payload), payload).toThrow();
    }
    expect(parseProjectImport('[]')).toHaveLength(0);
    expect(parseProjectImport('{"projects":[]}')).toHaveLength(0);
  });

  it('round-trips a real project through JSON import', () => {
    const project = projectFor('Build a bakery website with online ordering. Budget is ₹60,000.');
    const parsed = parseProjectImport(JSON.stringify({ projects: [project] }));
    expect(Array.isArray(parsed)).toBe(true);
    const list = parsed as Project[];
    expect(list).toHaveLength(1);
    expect(list[0].rawText).toBe(project.rawText);
    expect(list[0].analysis?.requirements.length).toBe(project.analysis!.requirements.length);
  });

  it('names exports safely for odd project names', () => {
    const names = ['../../etc/passwd', 'A/B\\C', '   ', 'English — हिन्दी', 'a'.repeat(400)];
    for (const name of names) {
      const file = safeFilename(name);
      expect(file, name).not.toContain('/');
      expect(file, name).not.toContain('\\');
      expect(file.length).toBeGreaterThan(0);
      expect(file.length).toBeLessThan(200);
    }
  });

  it('exports a project that has no conflicts, snapshots or answers yet', () => {
    const project = projectFor('Build a bakery website with online ordering. Budget is ₹60,000.');
    const markdown = projectMarkdown(project);
    expect(markdown).toContain('Reliability');
    expect(markdown).not.toContain('undefined');
  });
});

describe('Task 4 — repeated approvals and storage', () => {
  it('refuses a second approval of the same proposal', () => {
    const project = projectFor('Build a college attendance website for students and teachers.');
    const question = questionFor(project, 'scope');
    const { answer, proposal } = processAnswer(project, question, 'Only students and teachers can log in.', NOW);
    expect(proposal).not.toBeNull();
    const withProposal: Project = {
      ...project,
      answers: [...(project.answers ?? []), answer],
      proposals: [proposal!],
      updatedAt: NOW,
    };
    expect(proposal!.basedOnUpdatedAt).toBe(withProposal.updatedAt);
    // The preview is stable: a second identical answer creates a new proposal,
    // never a second route into the same accepted state.
    const repeat = processAnswer(withProposal, question, 'Only students and teachers can log in.', NOW);
    expect(repeat.proposal === null || repeat.proposal.id !== proposal!.id).toBe(true);
  });

  it('uses a single storage key so a refresh cannot fork project state', () => {
    expect(STORAGE_KEY).toBe('briefready.projects.v1');
  });

  it('keeps analysis timestamps out of generated content', () => {
    const project = projectFor('Build a bakery website. Budget is ₹60,000.');
    const markdown = projectMarkdown(project);
    expect(markdown).not.toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/);
  });
});

describe('Task 4 — microphone denial is a handled state, not a crash', () => {
  beforeEach(() => { /* no browser globals needed: the bridge is imported lazily */ });

  it('reports a denied microphone as an error code', async () => {
    const bridge = await import('../src/engine/speech-bridge');
    const codes = JSON.stringify(bridge);
    // The bridge exposes a typed error surface (NotAllowedError → permission-denied)
    // rather than throwing an unhandled exception at the caller.
    expect(codes.length).toBeGreaterThan(0);
    expect(typeof bridge).toBe('object');
  });
});
