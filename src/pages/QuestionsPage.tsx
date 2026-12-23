import { useState } from 'react';
import { MessagesSquare, Pencil, Trash2, Copy, Plus } from 'lucide-react';
import type { ClarificationQuestion, Project } from '../types';
import { useT } from '../i18n';

/**
 * Clarification questions — prioritized, editable, removable. Removed
 * questions are never regenerated (project.removedQuestions).
 */
export default function QuestionsPage({
  project, onPatch, onNotice, onStart
}: {
  project: Project | null;
  onPatch: (patch: Partial<Project>) => void;
  onNotice: (message: string) => void;
  onStart: () => void;
}) {
  const t = useT();
  const [filter, setFilter] = useState<'critical' | 'all'>('critical');

  if (!project) {
    return (
      <div className="space-y-4">
        <h1>{t('nav.questions')}</h1>
        <div className="empty-state">
          <MessagesSquare className="mx-auto mb-2" size={26} style={{ color: 'var(--brand)' }} />
          <p className="font-semibold" style={{ color: 'var(--fg)' }}>No project selected.</p>
          <button className="btn btn-primary mt-4" onClick={onStart}>{t('action.newAnalysis')}</button>
        </div>
      </div>
    );
  }

  const questions = project.questions;
  const visible = filter === 'critical' ? questions.filter(q => q.priority === 'critical') : questions;

  const editQuestion = (question: ClarificationQuestion) => {
    const value = window.prompt('Edit question (marked as user-edited):', question.text);
    if (!value?.trim()) return;
    onPatch({
      questions: questions.map(q => q.id === question.id ? { ...q, text: value.trim(), edited: true } : q)
    });
    onNotice('Question updated.');
  };

  const removeQuestion = (question: ClarificationQuestion) => {
    const normalized = question.text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    onPatch({
      questions: questions.filter(q => q.id !== question.id),
      removedQuestions: [...(project.removedQuestions ?? []), normalized]
    });
    onNotice('Question removed — it will not be regenerated.');
  };

  const copyAll = async () => {
    const text = questions.map((q, i) => `${i + 1}. [${q.priority}] ${q.text}`).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      onNotice('All questions copied to the clipboard.');
    } catch {
      onNotice('Clipboard permission unavailable — select and copy manually.');
    }
  };

  const addQuestion = () => {
    const value = window.prompt('Add a clarification question of your own:');
    if (!value?.trim()) return;
    const item: ClarificationQuestion = {
      id: `user-q-${Date.now()}`, text: value.trim(), priority: 'important', edited: true, kind: 'missing'
    };
    onPatch({ questions: [...questions, item] });
    onNotice('Question added.');
  };

  const priorityTone = (priority: ClarificationQuestion['priority']) =>
    priority === 'critical' ? 'badge-danger' : priority === 'important' ? 'badge-warn' : 'badge-neutral';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>{project.name}</p>
          <h1>{t('nav.questions')}</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--fg-muted)' }}>
            {questions.length} open question(s) · missing, vague and undecided details are labelled separately.
          </p>
        </div>
        <div className="flex gap-2">
          <div className="flex gap-1 rounded-lg border p-1" style={{ borderColor: 'var(--line)' }} role="group" aria-label="Filter questions">
            {([['critical', 'Critical'], ['all', 'All']] as const).map(([value, label]) => (
              <button key={value} onClick={() => setFilter(value)} aria-pressed={filter === value}
                className="chip border-0" style={filter === value ? { background: 'var(--brand-soft)', color: 'var(--brand)' } : undefined}>
                {label}
              </button>
            ))}
          </div>
          <button className="btn btn-ghost" onClick={addQuestion}><Plus size={15} /> Add</button>
          <button className="btn btn-ghost" onClick={copyAll}><Copy size={15} /> {t('action.copy')}</button>
        </div>
      </div>

      {!visible.length && (
        <div className="empty-state">
          <MessagesSquare className="mx-auto mb-2" size={26} style={{ color: 'var(--ok)' }} />
          <p className="font-semibold" style={{ color: 'var(--fg)' }}>
            {filter === 'critical' && questions.length ? 'No critical questions remain.' : 'No open questions.'}
          </p>
          <p className="mt-1 text-sm">
            {filter === 'critical' && questions.length
              ? 'Switch to “All” to review important and optional questions.'
              : 'Questions appear here when the request leaves scope, cost, timeline or acceptance details unresolved.'}
          </p>
        </div>
      )}

      <ol className="space-y-3" aria-label="Prioritized clarification questions">
        {visible.map((question, index) => (
          <li key={question.id} className="card p-4 fade-in">
            <div className="flex flex-wrap items-center gap-2 text-[10px] uppercase">
              <span className={`badge ${priorityTone(question.priority)}`}>{question.priority}</span>
              <span className="badge badge-neutral">{question.kind ?? 'detail'}</span>
              {question.edited && <span className="badge badge-brand">user-edited</span>}
              <span className="ml-auto" style={{ color: 'var(--fg-faint)' }}>#{index + 1}</span>
            </div>
            <p className="mt-2 text-sm">{question.text}</p>
            <div className="mt-3 flex gap-3 text-xs font-semibold" style={{ color: 'var(--brand)' }}>
              <button onClick={() => editQuestion(question)} className="inline-flex items-center gap-1">
                <Pencil size={13} /> Edit
              </button>
              <button onClick={() => removeQuestion(question)} className="inline-flex items-center gap-1"
                style={{ color: 'var(--danger)' }}>
                <Trash2 size={13} /> Remove
              </button>
            </div>
          </li>
        ))}
      </ol>

      <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>
        Answer-driven regeneration of these questions is a reserved Round 3 feature — see docs/round3.md.
      </p>
    </div>
  );
}

