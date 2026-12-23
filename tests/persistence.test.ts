import { beforeEach, describe, expect, it } from 'vitest';
import { parseProjectImport, saveProjects, loadProjects, STORAGE_KEY } from '../src/storage/projectStore';
import type { Project } from '../src/types';

const project = (overrides: Partial<Project> = {}): Project => ({
  id: 'p1', name: 'Demo', createdAt: '2025-01-01', updatedAt: '2025-01-01',
  rawText: 'Build a website.', projectTypeOverride: null, analysis: null,
  brief: { title: 'T', overview: 'O', sections: [], userEdited: true },
  tasks: [], questions: [{ id: 'q1', text: 'Q?', priority: 'critical', kind: 'missing' }],
  removedQuestions: ['old question'],
  ...overrides
});

describe('malformed and structurally invalid imports', () => {
  it('rejects malformed JSON with a clear message', () => {
    expect(() => parseProjectImport('{broken')).toThrow(/valid JSON/i);
  });

  it('rejects a structurally invalid import', () => {
    expect(() => parseProjectImport('{"projects":[{"x":1}]}')).toThrow(/format/i);
  });

  it('rejects JSON that is not a project list', () => {
    expect(() => parseProjectImport('"just a string"')).toThrow(/format/i);
    expect(() => parseProjectImport('{"random": true}')).toThrow(/format/i);
  });

  it('rejects imports beyond the 10 MB safety limit', () => {
    expect(() => parseProjectImport('x'.repeat(10_000_001))).toThrow(/10 MB/);
  });

  it('accepts both a bare array and a { projects: [...] } envelope', () => {
    const single = JSON.stringify([project()]);
    expect(parseProjectImport(single)).toHaveLength(1);
    const enveloped = JSON.stringify({ projects: [project()] });
    expect(parseProjectImport(enveloped)).toHaveLength(1);
  });

  it('rejects an overlong project list', () => {
    const many = JSON.stringify(Array.from({ length: 201 }, (_, i) => project({ id: 'p' + i })));
    expect(() => parseProjectImport(many)).toThrow(/format/i);
  });
});

describe('data persistence round-trip', () => {
  beforeEach(() => localStorage.removeItem(STORAGE_KEY));

  it('round-trips validated local projects including new fields', () => {
    expect(saveProjects([project()]).ok).toBe(true);
    const loaded = loadProjects();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].brief?.userEdited).toBe(true);
    expect(loaded[0].questions[0].kind).toBe('missing');
    expect(loaded[0].removedQuestions).toEqual(['old question']);
  });

  it('saves and reloads an analyzed project with evidence offsets intact', () => {
    const analyzed: Project = {
      ...project(),
      analysis: {
        projectType: 'business-website', confidence: 0.9,
        requirements: [{
          id: 'r1', text: 'Build a website', category: 'objective', status: 'confirmed',
          evidence: { quote: 'Build a website.', start: 0, end: 16, sourceRef: 'p1' },
          explanation: 'e', optional: false, conditional: false, source: 'client'
        }],
        ambiguities: [], missing: [], questions: [], risks: [],
        readiness: { score: 30, criteria: [], deductions: [], disclaimer: 'not a probability of project success' },
        suggestions: []
      }
    };
    expect(saveProjects([analyzed]).ok).toBe(true);
    const loaded = loadProjects()[0];
    expect(loaded.analysis?.requirements[0].evidence).toEqual({ quote: 'Build a website.', start: 0, end: 16, sourceRef: 'p1' });
  });

  it('rejects project data that fails validation instead of corrupting storage', () => {
    const bad = { ...project(), id: 12345 };
    const result = saveProjects([bad as unknown as Project]);
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/validation/i);
    expect(loadProjects()).toHaveLength(0);
  });

  it('moves corrupt stored data to a backup key and returns an empty list', () => {
    localStorage.setItem(STORAGE_KEY, '{definitely not json');
    expect(loadProjects()).toEqual([]);
    expect(localStorage.getItem('briefready.corrupt-backup.v1')).toBe('{definitely not json');
  });

  it('moves schema-invalid stored data to a backup key', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([{ nope: true }]));
    expect(loadProjects()).toEqual([]);
    expect(localStorage.getItem('briefready.corrupt-backup.v1')).toBe(JSON.stringify([{ nope: true }]));
  });

  it('returns an empty list when nothing is stored', () => {
    expect(loadProjects()).toEqual([]);
  });

  it('stores no more than 200 projects', () => {
    const many = Array.from({ length: 201 }, (_, i) => project({ id: 'p' + i }));
    expect(saveProjects(many).ok).toBe(false);
    const twenty = Array.from({ length: 20 }, (_, i) => project({ id: 'p' + i }));
    expect(saveProjects(twenty).ok).toBe(true);
    expect(loadProjects()).toHaveLength(20);
  });
});

