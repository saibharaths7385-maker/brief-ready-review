import type { Project } from '../types';
import { ProjectListSchema, ProjectSchema } from './schema';
import { createSnapshot } from '../engine/scope';

export const STORAGE_KEY = 'briefready.projects.v1';
const CORRUPT_KEY = 'briefready.corrupt-backup.v1';

/**
 * Round 3 migration: default the new collections and give any pre-Round-3
 * project with an analysis a v1 baseline snapshot so history starts at the
 * accepted state it already had. Idempotent — projects that already have
 * snapshots pass through untouched.
 */
export function migrateProject(project: Project): Project {
  const hasCollections =
    project.snapshots !== undefined || project.comparisons !== undefined
    || project.conflicts !== undefined || project.answers !== undefined
    || project.proposals !== undefined || project.briefHistory !== undefined;
  const base = {
    comparisons: project.comparisons ?? [],
    conflicts: project.conflicts ?? [],
    answers: project.answers ?? [],
    proposals: project.proposals ?? [],
    briefHistory: project.briefHistory ?? [],
    snapshots: project.snapshots ?? [],
  };
  if (base.snapshots.length === 0 && project.analysis) {
    base.snapshots = [createSnapshot({
      projectId: project.id,
      version: 1,
      rawText: project.rawText,
      sourceRef: 'message:baseline',
      requirements: project.analysis.requirements,
      analysis: project.analysis,
      readinessScore: project.analysis.readiness.score,
      brief: project.brief,
      changeStatus: 'initial',
      label: 'Baseline',
      notes: 'Created when Round 3 history was enabled for this project.',
    })];
  }
  if (hasCollections && (project.snapshots?.length ?? 0) > 0) return project;
  return { ...project, ...base };
}

export function loadProjects(): Project[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = ProjectListSchema.safeParse(JSON.parse(raw));
    if (parsed.success) return (parsed.data as Project[]).map(migrateProject);
    localStorage.setItem(CORRUPT_KEY, raw);
    return [];
  } catch {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) localStorage.setItem(CORRUPT_KEY, raw);
    } catch { /* storage may be blocked */ }
    return [];
  }
}

export function saveProjects(projects: Project[]): { ok: boolean; error?: string } {
  try {
    const safe = ProjectListSchema.safeParse(projects);
    if (!safe.success) return { ok: false, error: 'Project data did not pass local validation.' };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(safe.data));
    return { ok: true };
  } catch {
    return { ok: false, error: 'Local storage is unavailable or full. Export a backup before continuing.' };
  }
}

export function parseProjectImport(text: string): Project[] {
  if (text.length > 10_000_000) throw new Error('Import is larger than the 10 MB safety limit.');
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { throw new Error('This file is not valid JSON.'); }
  const listCandidate = Array.isArray(parsed) ? parsed : (parsed as { projects?: unknown })?.projects;
  if (Array.isArray(listCandidate)) {
    const result = ProjectListSchema.safeParse(listCandidate);
    if (!result.success) throw new Error('The file does not match the BriefReady project format.');
    return (result.data as Project[]).map(migrateProject);
  }
  /* A single exported project (brief editor → Download JSON) is accepted too. */
  const single = ProjectSchema.safeParse(parsed);
  if (single.success) return [migrateProject(single.data as Project)];
  throw new Error('The file does not match the BriefReady project format.');
}
