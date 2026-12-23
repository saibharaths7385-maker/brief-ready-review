import type { Project } from '../types';
import { ProjectListSchema } from './schema';

export const STORAGE_KEY = 'briefready.projects.v1';
const CORRUPT_KEY = 'briefready.corrupt-backup.v1';

export function loadProjects(): Project[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = ProjectListSchema.safeParse(JSON.parse(raw));
    if (parsed.success) return parsed.data as Project[];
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
  const candidate = Array.isArray(parsed) ? parsed : (parsed as { projects?: unknown })?.projects;
  const result = ProjectListSchema.safeParse(candidate);
  if (!result.success) throw new Error('The file does not match the BriefReady project format.');
  return result.data as Project[];
}

