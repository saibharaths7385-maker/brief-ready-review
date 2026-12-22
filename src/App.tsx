import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import type { Analysis, PageName, Project, ProjectType } from './types';
import { makeId } from './utils/id';
import { loadProjects, saveProjects } from './storage/projectStore';
import { analyzeRequest } from './engine/analyze';
import { createBrief, createChecklist } from './services/brief';
import Layout from './components/Layout';
import HomePage from './pages/HomePage';
import WorkspacePage from './pages/WorkspacePage';
import AnalysisStudioPage from './pages/AnalysisStudioPage';
import BriefEditorPage from './pages/BriefEditorPage';
import SettingsPage from './pages/SettingsPage';

function newProject(rawText = ''): Project {
  const now = new Date().toISOString();
  return {
    id: makeId('project'),
    name: rawText.trim().split(/\s+/).slice(0, 6).join(' ') || 'Untitled project',
    createdAt: now, updatedAt: now, rawText, projectTypeOverride: null,
    analysis: null, brief: null, tasks: [], questions: []
  };
}
export function mergeTasks(oldTasks: Project['tasks'], generated: Project['tasks']): Project['tasks'] {
  const oldByRequirement = new Map(oldTasks.filter(t => t.sourceRequirementId).map(t => [t.sourceRequirementId!, t]));
  return generated.map(task => {
    const old = task.sourceRequirementId ? oldByRequirement.get(task.sourceRequirementId) : undefined;
    return old ? { ...task, done: old.done, title: old.title, description: old.description, verificationCondition: old.verificationCondition } : task;
  });
}
export function normalizeQuestion(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}
/** Preserves user-edited and user-added requirements across re-analysis. */
export function mergeAnalysis(previous: Project['analysis'], next: NonNullable<Project['analysis']>): NonNullable<Project['analysis']> {
  if (!previous) return next;
  const editedByStart = new Map(
    previous.requirements.filter(r => r.source === 'user' && r.evidence).map(r => [r.evidence!.start, r])
  );
  const requirements = next.requirements.map(r => {
    const edited = r.evidence ? editedByStart.get(r.evidence.start) : undefined;
    return edited ? { ...edited, category: r.category } : r;
  });
  const userAdded = previous.requirements.filter(r =>
    r.source === 'user' && !r.evidence && !next.requirements.some(n => n.id === r.id)
  );
  return { ...next, requirements: [...requirements, ...userAdded] };
}
/** Keeps user-edited questions, honours removals, and drops duplicates. */
export function mergeQuestions(previous: Project['questions'], generated: Project['questions'], removed: string[]): Project['questions'] {
  const removedKeys = new Set(removed);
  const seen = new Set<string>();
  const result: Project['questions'] = [];
  for (const question of [...generated, ...previous.filter(q => q.edited)]) {
    const key = normalizeQuestion(question.text);
    if (!key || seen.has(key) || removedKeys.has(key)) continue;
    seen.add(key);
    result.push(question);
  }
  return result;
}

export default function App() {
  const [projects, setProjects] = useState<Project[]>(() => loadProjects());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [page, setPage] = useState<PageName>('home');
  const [theme, setTheme] = useState<'light'|'dark'>(() => localStorage.getItem('briefready.theme') === 'dark' ? 'dark' : 'light');
  const [notice, setNotice] = useState('');
  const active = useMemo(() => projects.find(p => p.id === activeId) ?? null, [projects, activeId]);

  useEffect(() => {
    const result = saveProjects(projects);
    if (!result.ok && projects.length) setNotice(result.error ?? 'Could not save local projects.');
  }, [projects]);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('briefready.theme', theme);
  }, [theme]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const patchProject = (id: string, patch: Partial<Project>) => {
    setProjects(previous => previous.map(p => p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p));
  };
  const createAndOpen = (raw = '') => {
    const project = newProject(raw);
    setProjects(previous => [project, ...previous]);
    setActiveId(project.id);
    setPage('analysis');
  };
  const navigate = (target: PageName) => {
    if ((target === 'analysis' || target === 'brief') && !active) {
      const project = newProject();
      setProjects(previous => [project, ...previous]);
      setActiveId(project.id);
    }
    setPage(target);
  };
  const analyze = (project: Project, text: string, override: ProjectType | null) => {
    try {
      const raw = analyzeRequest(text, override, project.id);
      const result = mergeAnalysis(project.analysis, raw);
      /* Fix K: a user-edited brief is never overwritten by regeneration. */
      const brief = project.brief?.userEdited ? project.brief : createBrief(result, project.name || 'Project Brief');
      const tasks = mergeTasks(project.tasks, createChecklist(result));
      const questions = mergeQuestions(project.questions, result.questions, project.removedQuestions ?? []);
      patchProject(project.id, {
        rawText: text, projectTypeOverride: override, analysis: result, brief, tasks,
        questions
      });
      setNotice('Analysis complete. Review evidence and unanswered questions before sharing the brief.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Analysis failed.');
    }
  };
  const duplicate = (project: Project) => {
    const copy: Project = { ...project, id: makeId('project'), name: `${project.name} copy`, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    setProjects(previous => [copy, ...previous]);
    setNotice('Project duplicated locally.');
  };
  const rename = (project: Project) => {
    const name = window.prompt('Project name', project.name);
    if (name?.trim()) patchProject(project.id, { name: name.trim() });
  };
  const remove = (project: Project) => {
    if (!window.confirm(`Delete “${project.name}” from this browser? This cannot be undone unless you exported a backup.`)) return;
    setProjects(previous => previous.filter(p => p.id !== project.id));
    if (activeId === project.id) { setActiveId(null); setPage('workspace'); }
    setNotice('Project deleted from this browser.');
  };
  const importProjects = (incoming: Project[]) => {
    setProjects(previous => {
      const existing = new Map(previous.map(p => [p.id, p]));
      for (const item of incoming) existing.set(item.id, item);
      return [...existing.values()];
    });
  };
  const clearProjects = () => {
    if (!window.confirm('Delete every BriefReady project from this browser? Export a backup first if needed.')) return;
    setProjects([]);
    setActiveId(null);
    setPage('home');
    setNotice('All local project data deleted.');
  };

  return <div className={theme === 'dark' ? 'dark' : ''}>
    <Layout page={page} onNavigate={navigate} onNewProject={() => createAndOpen()} projectName={active?.name}>
      {notice && <div role="status" className="no-print mb-4 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900 dark:border-slate-600 dark:bg-slate-800 dark:text-blue-100">{notice}</div>}
      <motion.div key={page + (active?.id ?? '')} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.16 }}>
        {page === 'home' && <HomePage onStart={createAndOpen}/>}
        {page === 'workspace' && <WorkspacePage projects={projects} onNew={() => createAndOpen()} onOpen={p => { setActiveId(p.id); setPage(p.analysis ? 'brief' : 'analysis'); }} onRename={rename} onDuplicate={duplicate} onDelete={remove}/>}
        {page === 'analysis' && active && <AnalysisStudioPage project={active} onRawChange={text => patchProject(active.id, { rawText: text })} onAnalyze={(text, override) => analyze(active, text, override)} onTypeOverride={type => patchProject(active.id, { projectTypeOverride: type })} onUpdateAnalysis={(analysis: Analysis) => patchProject(active.id, { analysis })} onNotice={setNotice}/>}
        {page === 'brief' && active && <BriefEditorPage project={active} onPatch={patch => patchProject(active.id, patch)} onNotice={setNotice}/>}
        {page === 'settings' && <SettingsPage theme={theme} onTheme={setTheme} projects={projects} onImport={importProjects} onClear={clearProjects} onNotice={setNotice}/>}
      </motion.div>
    </Layout>
  </div>;
}
