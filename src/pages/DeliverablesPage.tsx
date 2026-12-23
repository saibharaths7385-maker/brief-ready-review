import { useState } from 'react';
import { PackageCheck, CheckCircle2, Circle, Download, Printer, Sparkles } from 'lucide-react';
import type { Project } from '../types';
import { useT } from '../i18n';

/**
 * Deliverables — the working checklist derived from the analysis, grouped by
 * classification. Checkbox state lives on the project (autosaved).
 */
export default function DeliverablesPage({
  project, onPatch, onNotice, onStart
}: {
  project: Project | null;
  onPatch: (patch: Partial<Project>) => void;
  onNotice: (message: string) => void;
  onStart: () => void;
}) {
  const t = useT();
  const [filter, setFilter] = useState<'open' | 'all'>('open');

  if (!project?.analysis) {
    return (
      <div className="space-y-4">
        <h1>{t('nav.deliverables')}</h1>
        <div className="empty-state">
          <PackageCheck className="mx-auto mb-2" size={26} style={{ color: 'var(--brand)' }} />
          <p className="font-semibold" style={{ color: 'var(--fg)' }}>No analyzed project selected.</p>
          <p className="mt-1 text-sm">Analyze a client request first — the deliverables checklist is derived from confirmed requirements.</p>
          <button className="btn btn-primary mt-4" onClick={onStart}>{t('action.newAnalysis')}</button>
        </div>
      </div>
    );
  }

  const tasks = project.tasks;
  const visible = filter === 'open' ? tasks.filter(task => !task.done) : tasks;
  const doneCount = tasks.filter(task => task.done).length;

  const toggle = (id: string) => {
    onPatch({ tasks: tasks.map(task => task.id === id ? { ...task, done: !task.done } : task) });
  };

  const exportChecklist = () => {
    const lines = [
      `# Deliverables checklist — ${project.name}`,
      '',
      ...tasks.map(task => `- [${task.done ? 'x' : ' '}] ${task.title} (${task.classification}, ${task.priority}) — ${task.verificationCondition}`)
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${project.name.replace(/[^\w-]+/g, '-').toLowerCase()}-checklist.md`;
    anchor.click();
    URL.revokeObjectURL(url);
    onNotice('Checklist exported as Markdown.');
  };

  const groups = [
    { key: 'confirmed-deliverable', title: 'Client-named deliverables', tone: 'badge-ok' },
    { key: 'derived-requirement', title: 'Derived tracking items', tone: 'badge-brand' },
    { key: 'suggested', title: 'Suggestions & conditional work', tone: 'badge-warn' }
  ] as const;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>{project.name}</p>
          <h1>{t('nav.deliverables')}</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--fg-muted)' }}>
            {doneCount}/{tasks.length} done · derived from confirmed requirements, never expanded automatically.
          </p>
        </div>
        <div className="flex gap-2">
          <div className="flex gap-1 rounded-lg border p-1" style={{ borderColor: 'var(--line)' }} role="group" aria-label="Filter checklist">
            {([['open', 'Open'], ['all', 'All']] as const).map(([value, label]) => (
              <button key={value} onClick={() => setFilter(value)} aria-pressed={filter === value}
                className="chip border-0" style={filter === value ? { background: 'var(--brand-soft)', color: 'var(--brand)' } : undefined}>
                {label}
              </button>
            ))}
          </div>
          <button className="btn btn-ghost" onClick={exportChecklist}><Download size={15} /> {t('action.export')}</button>
          <button className="btn btn-ghost" onClick={() => window.print()}><Printer size={15} /> {t('action.print')}</button>
        </div>
      </div>

      {!tasks.length && (
        <div className="empty-state">
          <CheckCircle2 className="mx-auto mb-2" size={26} style={{ color: 'var(--ok)' }} />
          <p className="font-semibold" style={{ color: 'var(--fg)' }}>No checklist items yet.</p>
          <p className="mt-1 text-sm">Checklist items are created when you analyze a request with confirmed requirements.</p>
        </div>
      )}

      {groups.map(group => {
        const items = visible.filter(task => task.classification === group.key);
        if (!items.length) return null;
        return (
          <section key={group.key} className="card p-5">
            <div className="mb-3 flex items-center gap-2">
              <h2>{group.title}</h2>
              <span className={`badge ${group.tone}`}>{items.length}</span>
            </div>
            <ul className="space-y-2">
              {items.map(task => (
                <li key={task.id} className="flex items-start gap-3 rounded-lg border p-3" style={{ borderColor: 'var(--line)' }}>
                  <button onClick={() => toggle(task.id)} aria-pressed={task.done}
                    aria-label={task.done ? `Mark "${task.title}" as not done` : `Mark "${task.title}" as done`}
                    className="mt-0.5 shrink-0">
                    {task.done
                      ? <CheckCircle2 size={18} style={{ color: 'var(--ok)' }} />
                      : <Circle size={18} style={{ color: 'var(--fg-faint)' }} />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className={`text-sm font-medium ${task.done ? 'line-through' : ''}`}
                      style={{ color: task.done ? 'var(--fg-faint)' : 'var(--fg)' }}>
                      {task.title}
                    </p>
                    <p className="mt-0.5 text-xs" style={{ color: 'var(--fg-muted)' }}>{task.description}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5 text-[10px]">
                      <span className="badge badge-neutral">{task.priority}</span>
                      <span className="badge badge-neutral">{task.verificationCondition}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      {tasks.length > 0 && (
        <p className="flex items-center gap-1 text-xs" style={{ color: 'var(--fg-muted)' }}>
          <Sparkles size={13} /> Conditional and suggested items are never treated as contractual commitments.
        </p>
      )}
    </div>
  );
}

