import { useState } from 'react';
import { GripVertical, Eye, FileText } from 'lucide-react';

/** Minimal Markdown renderer for section previews (headings, lists, bold, quotes). */
function renderMarkdown(text: string): string {
  const esc = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const lines = esc.split('\n');
  let html = '';
  let inList = false;
  for (const raw of lines) {
    const line = raw.trimEnd();
    const inline = (value: string) => value
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/“([^”]+)”/g, '<em>“$1”</em>');
    if (/^#{1,3}\s+/.test(line)) {
      if (inList) { html += '</ul>'; inList = false; }
      html += `<h4 style="margin:.6rem 0 .3rem;font-weight:700">${inline(line.replace(/^#{1,3}\s+/, ''))}</h4>`;
    } else if (/^[-*]\s+/.test(line)) {
      if (!inList) { html += '<ul style="margin:.2rem 0 .4rem 1.1rem;list-style:disc">'; inList = true; }
      html += `<li style="margin:.15rem 0">${inline(line.replace(/^[-*]\s+/, ''))}</li>`;
    } else if (/^\d+\.\s+/.test(line)) {
      if (!inList) { html += '<ol style="margin:.2rem 0 .4rem 1.1rem">'; inList = true; }
      html += `<li style="margin:.15rem 0">${inline(line)}</li>`;
    } else {
      if (inList) { html += '</ul>'; inList = false; }
      if (line.trim()) html += `<p style="margin:.3rem 0">${inline(line)}</p>`;
    }
  }
  if (inList) html += '</ul>';
  return html || '<p style="color:var(--fg-faint)">(empty)</p>';
}
import { ArrowDown, ArrowUp, Copy, Download, Plus, Printer, Trash2 } from 'lucide-react';
import type { Brief, BriefSection, ClarificationQuestion, ChecklistItem, Project } from '../types';
import { checklistText, copyText, downloadProjectJson, downloadText, projectMarkdown, projectText, questionnaireText, safeFilename } from '../export';
import { makeId } from '../utils/id';

export default function BriefEditorPage({
  project, onPatch, onNotice
}: { project: Project; onPatch: (patch: Partial<Project>) => void; onNotice: (message: string) => void }) {
  const brief = project.brief;
  const [busy, setBusy] = useState(false);
  const [previewing, setPreviewing] = useState<Record<string, boolean>>({});
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  if (!brief) return <div className="surface rounded-2xl border border-line bg-white p-8 dark:border-slate-700 dark:bg-[#172230]"><h1 className="text-2xl font-bold">Brief editor</h1><p className="mt-2 text-muted dark:text-slate-300">Analyze a client request first to generate an editable brief.</p></div>;

  const updateBrief = (next: Brief) => onPatch({ brief: { ...next, userEdited: true } });
  const updateSection = (id: string, patch: Partial<BriefSection>) => updateBrief({ ...brief, sections: brief.sections.map(s => s.id === id ? { ...s, ...patch } : s) });
  const moveSection = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= brief.sections.length) return;
    const sections = [...brief.sections];
    [sections[index], sections[target]] = [sections[target], sections[index]];
    updateBrief({ ...brief, sections });
  };
  const addSection = () => updateBrief({ ...brief, sections: [...brief.sections, { id: makeId('section'), title: 'New section', content: 'To Be Confirmed' }] });
  const removeSection = (id: string) => updateBrief({ ...brief, sections: brief.sections.filter(s => s.id !== id) });
  const copy = async (text: string) => onNotice(await copyText(text) ? 'Copied to clipboard.' : 'Copy failed. Select and copy the text manually.');
  const addTask = () => {
    const title = window.prompt('Checklist item title');
    if (!title?.trim()) return;
    const task: ChecklistItem = { id: makeId('task'), title: title.trim(), description: 'Added by the user; confirm with the client before treating this as a contractual deliverable.', classification: 'suggested', priority: 'medium', verificationCondition: 'To Be Confirmed', done: false };
    onPatch({ tasks: [...project.tasks, task] });
  };
  const updateTask = (id: string, patch: Partial<ChecklistItem>) => onPatch({ tasks: project.tasks.map(t => t.id === id ? { ...t, ...patch } : t) });
  const updateQuestion = (id: string, patch: Partial<ClarificationQuestion>) => onPatch({ questions: project.questions.map(q => q.id === id ? { ...q, ...patch, edited: true } : q) });
  const exportFile = async (kind: string) => {
    setBusy(true);
    try {
      const name = safeFilename(brief.title);
      if (kind === 'copy') onNotice(await copyText(projectMarkdown(project)) ? 'Complete edited brief copied.' : 'Copy failed.');
      else if (kind === 'markdown') { downloadText(`${name}.md`, projectMarkdown(project), 'text/markdown;charset=utf-8'); onNotice('Markdown downloaded.'); }
      else if (kind === 'text') { downloadText(`${name}.txt`, projectText(project)); onNotice('Text brief downloaded.'); }
      else if (kind === 'json') { downloadProjectJson(project); onNotice('Structured project JSON downloaded.'); }
      else if (kind === 'questions') { downloadText(`${name}-questions.txt`, questionnaireText(project)); onNotice('Clarification questionnaire downloaded.'); }
      else if (kind === 'checklist') { downloadText(`${name}-checklist.txt`, checklistText(project)); onNotice('Checklist downloaded.'); }
      else if (kind === 'print') window.print();
    } finally { setBusy(false); }
  };

  return <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm text-muted dark:text-slate-400">Edits save locally{brief.userEdited ? '' : ' · generated from analysis'}</p><div className="flex items-center gap-2"><h1 className="text-3xl font-bold">Brief editor</h1>{brief.userEdited && <span className="badge badge-brand">user-authored edits</span>}</div></div>
      <div className="no-print flex flex-wrap gap-2">
        <button disabled={busy} onClick={() => void exportFile('copy')} className="inline-flex items-center gap-2 rounded-lg border border-line bg-white px-3 py-2 text-sm font-semibold dark:border-slate-600 dark:bg-[#172230]"><Copy size={15}/> Copy brief</button>
        <button disabled={busy} onClick={() => void exportFile('markdown')} className="inline-flex items-center gap-2 rounded-lg bg-brand px-3 py-2 text-sm font-semibold text-white"><Download size={15}/> Export</button>
        <button onClick={() => void exportFile('print')} className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm dark:border-slate-600"><Printer size={15}/> Print / PDF</button>
      </div>
    </div>

    <section className="surface rounded-2xl border border-line bg-white p-5 shadow-card dark:border-slate-700 dark:bg-[#172230]">
      <label className="block text-xs font-semibold uppercase tracking-wide text-muted dark:text-slate-400" htmlFor="brief-title">Project title</label>
      <input id="brief-title" value={brief.title} onChange={e => updateBrief({ ...brief, title: e.target.value })} className="mt-2 w-full rounded-lg border border-line px-3 py-2 text-xl font-bold dark:border-slate-600"/>
      <label className="mt-4 block text-xs font-semibold uppercase tracking-wide text-muted dark:text-slate-400" htmlFor="brief-overview">Overview</label>
      <textarea id="brief-overview" rows={3} value={brief.overview} onChange={e => updateBrief({ ...brief, overview: e.target.value })} className="mt-2 w-full rounded-lg border border-line p-3 text-sm leading-6 dark:border-slate-600"/>
    </section>

    <nav aria-label="Section navigation" className="no-print flex flex-wrap gap-1.5 rounded-xl border border-line p-2 dark:border-slate-700">
      <span className="px-1.5 py-1 text-[10px] font-bold uppercase" style={{color:'var(--fg-faint)'}}>Jump to</span>
      {brief.sections.map(section => (
        <a key={section.id} href={`#section-${section.id}`} className="chip">{section.title}</a>
      ))}
    </nav>

    <section className="surface rounded-2xl border border-line bg-white p-5 shadow-card dark:border-slate-700 dark:bg-[#172230]">
      <div className="flex items-center justify-between"><div><h2 className="text-xl font-semibold">Structured brief sections</h2><p className="text-xs text-muted dark:text-slate-400">Edit, reorder, add, or remove sections. Unspecified content remains explicit.</p></div><button onClick={addSection} className="no-print inline-flex items-center gap-1 rounded-lg border border-line px-3 py-2 text-xs font-semibold dark:border-slate-600"><Plus size={14}/> Add section</button></div>
      <div className="mt-4 space-y-4">{brief.sections.map((section, index) => <article key={section.id} id={`section-${section.id}`}
        draggable
        onDragStart={() => setDragIndex(index)}
        onDragOver={e => { e.preventDefault(); if (dragIndex !== null && dragIndex !== index) {
          const sections = [...brief.sections];
          const [moved] = sections.splice(dragIndex, 1);
          sections.splice(index, 0, moved);
          setDragIndex(index);
          updateBrief({ ...brief, sections });
        } }}
        onDragEnd={() => setDragIndex(null)}
        className={`rounded-xl border p-4 transition-shadow ${dragIndex === index ? 'ring-2' : ''} dark:border-slate-700`}
        style={dragIndex === index ? { borderColor: 'var(--brand)', boxShadow: 'var(--shadow-card)' } : { borderColor: 'var(--line)' }}>
        <div className="flex flex-wrap items-center gap-2">
          <span aria-hidden="true" className="no-print cursor-grab" title="Drag to reorder"><GripVertical size={15} style={{color:'var(--fg-faint)'}}/></span>
          <input aria-label="Section title" value={section.title} onChange={e => updateSection(section.id, { title: e.target.value })} className="min-w-0 flex-1 rounded-md border border-line px-2 py-1.5 font-semibold dark:border-slate-600"/>
          <div className="no-print flex gap-1"><button aria-label={`Move ${section.title} up`} onClick={() => moveSection(index, -1)} disabled={index === 0} className="rounded border border-line p-1.5 disabled:opacity-40 dark:border-slate-600"><ArrowUp size={14}/></button><button aria-label={`Move ${section.title} down`} onClick={() => moveSection(index, 1)} disabled={index === brief.sections.length - 1} className="rounded border border-line p-1.5 disabled:opacity-40 dark:border-slate-600"><ArrowDown size={14}/></button><button aria-label={`${previewing[section.id] ? 'Edit' : 'Preview'} ${section.title}`} onClick={() => setPreviewing(p => ({ ...p, [section.id]: !p[section.id] }))} className="rounded border border-line p-1.5 dark:border-slate-600">{previewing[section.id] ? <FileText size={14}/> : <Eye size={14}/>}</button><button aria-label={`Copy ${section.title}`} onClick={() => void copy(section.content)} className="rounded border border-line p-1.5 dark:border-slate-600"><Copy size={14}/></button><button aria-label={`Remove ${section.title}`} onClick={() => removeSection(section.id)} className="rounded border border-line p-1.5 text-red-700 dark:border-slate-600 dark:text-red-300"><Trash2 size={14}/></button></div>
        </div>
        {previewing[section.id]
          ? <div className="mt-2 rounded-lg border border-line p-3 text-sm leading-6 dark:border-slate-600" style={{background:'var(--bg-sunken)'}} dangerouslySetInnerHTML={{ __html: renderMarkdown(section.content) }} />
          : <textarea aria-label={`${section.title} content`} rows={Math.min(10, Math.max(3, section.content.split('\n').length + 1))} value={section.content} onChange={e => updateSection(section.id, { content: e.target.value })} className="mt-2 w-full resize-y rounded-lg border border-line p-3 text-sm leading-6 dark:border-slate-600"/>}
        <p className="mt-1.5 text-[10px]" style={{color:'var(--fg-faint)'}}>Client-confirmed content carries source quotations (“…”); anything you type here is user-authored until confirmed with the client.</p>
      </article>)}</div>
    </section>

    <section className="surface rounded-2xl border border-line bg-white p-5 shadow-card dark:border-slate-700 dark:bg-[#172230]">
      <div className="flex items-center justify-between"><div><h2 className="text-xl font-semibold">Deliverables checklist</h2><p className="text-xs text-muted dark:text-slate-400">Explicit deliverables are distinguished from internal tasks derived from requirements and user suggestions.</p></div><button onClick={addTask} className="no-print inline-flex items-center gap-1 rounded-lg border border-line px-3 py-2 text-xs font-semibold dark:border-slate-600"><Plus size={14}/> Add item</button></div>
      <div className="mt-4 space-y-2">{project.tasks.map(task => <div key={task.id} className="flex gap-3 rounded-xl border border-line p-3 dark:border-slate-700">
        <input type="checkbox" checked={task.done} onChange={e => updateTask(task.id, { done: e.target.checked })} aria-label={`Mark ${task.title} complete`} className="mt-1 h-4 w-4 accent-brand"/>
        <div className="min-w-0 flex-1"><input aria-label="Checklist title" value={task.title} onChange={e => updateTask(task.id, { title: e.target.value })} className={`w-full rounded border border-transparent bg-transparent px-1 py-1 font-medium ${task.done ? 'line-through opacity-60' : ''}`}/>
          <p className="mt-1 text-xs text-muted dark:text-slate-400">{task.classification.replaceAll('-', ' ')} · {task.priority} priority</p>
          <textarea aria-label="Checklist description" rows={2} value={task.description} onChange={e => updateTask(task.id, { description: e.target.value })} className="mt-2 w-full rounded-lg border border-line p-2 text-xs dark:border-slate-600"/>
          <label className="mt-2 block text-xs text-muted dark:text-slate-400">Verification condition</label><input value={task.verificationCondition} onChange={e => updateTask(task.id, { verificationCondition: e.target.value })} className="mt-1 w-full rounded-lg border border-line px-2 py-1.5 text-xs dark:border-slate-600"/>
        </div><button aria-label={`Delete ${task.title}`} onClick={() => onPatch({ tasks: project.tasks.filter(t => t.id !== task.id) })} className="h-fit rounded border border-line p-2 text-red-700 dark:border-slate-600 dark:text-red-300"><Trash2 size={14}/></button>
      </div>)}
      {!project.tasks.length && <p className="rounded-lg bg-slate-50 p-4 text-sm text-muted dark:bg-[#111b28]">No confirmed feature or deliverable tasks were extracted. Add internal tasks as needed; they are not client-approved commitments.</p>}</div>
    </section>

    <section className="grid gap-5 lg:grid-cols-2">
      <div className="surface rounded-2xl border border-line bg-white p-5 shadow-card dark:border-slate-700 dark:bg-[#172230]">
        <div className="flex items-center justify-between"><h2 className="text-xl font-semibold">Clarification questions</h2><button onClick={() => void exportFile('questions')} className="no-print text-xs font-semibold text-brand dark:text-blue-300">Export questions</button></div>
        <p className="mt-1 text-xs text-muted dark:text-slate-400">Questions can be edited or removed. No automatic brief regeneration from client answers is implemented in this round.</p>
        <div className="mt-3 space-y-3">{project.questions.map(q => <div key={q.id} className="rounded-xl border border-line p-3 dark:border-slate-700"><div className="flex items-center justify-between"><span className="text-[10px] uppercase text-muted dark:text-slate-400">{q.priority}{q.kind ? ` · ${q.kind}` : ''}{q.edited ? ' · edited' : ''}</span><button aria-label="Remove question" onClick={() => { const key = q.text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); onPatch({ questions: project.questions.filter(x => x.id !== q.id), removedQuestions: [...(project.removedQuestions ?? []), key] }); onNotice('Question removed. It will not be regenerated by future analyses.'); }} className="text-xs text-red-700 dark:text-red-300">Remove</button></div><textarea aria-label="Clarification question" rows={2} value={q.text} onChange={e => updateQuestion(q.id, { text: e.target.value })} className="mt-2 w-full rounded-lg border border-line p-2 text-sm dark:border-slate-600"/></div>)}
          {!project.questions.length && <p className="text-sm text-muted dark:text-slate-400">No unresolved questions detected.</p>}</div>
        <button onClick={() => void copy(questionnaireText(project))} className="no-print mt-3 rounded-lg border border-line px-3 py-2 text-xs font-semibold dark:border-slate-600">Copy questionnaire</button>
      </div>
      <div className="surface rounded-2xl border border-line bg-white p-5 shadow-card dark:border-slate-700 dark:bg-[#172230]">
        <h2 className="text-xl font-semibold">Risk assessments</h2><p className="mt-1 text-xs text-muted dark:text-slate-400">Potential risks—not confirmed outcomes.</p>
        <div className="mt-3 space-y-3">{project.analysis?.risks.map(r => <div key={r.id} className="rounded-xl bg-slate-50 p-3 dark:bg-[#111b28]"><div className="flex justify-between gap-2"><strong className="text-sm">{r.title}</strong><span className="text-xs uppercase">{r.severity}</span></div><p className="mt-1 text-xs">{r.explanation}</p><p className="mt-2 text-xs font-medium">Mitigation: {r.mitigation}</p></div>)}</div>
      </div>
    </section>
    {/* ── Final step: take the report with you ─────────────────── */}
    <section className="no-print rounded-2xl border p-5 text-center" style={{borderColor:'var(--brand)', background:'var(--brand-soft)'}}>
      <h2 style={{color:'var(--fg)'}}>Download your report</h2>
      <p className="mt-1 text-sm" style={{color:'var(--fg-muted)'}}>Your brief is ready — export it in the format you need, or print to PDF.</p>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <button disabled={busy} onClick={() => void exportFile('markdown')} className="btn btn-primary"><Download size={15}/> Download brief (.md)</button>
        <button disabled={busy} onClick={() => void exportFile('json')} className="btn btn-ghost">Download JSON</button>
        <button disabled={busy} onClick={() => void exportFile('text')} className="btn btn-ghost">Download TXT</button>
        <button disabled={busy} onClick={() => void exportFile('checklist')} className="btn btn-ghost">Checklist</button>
        <button disabled={busy} onClick={() => void exportFile('questions')} className="btn btn-ghost">Questionnaire</button>
        <button onClick={() => void exportFile('print')} className="btn btn-quiet">Print / save as PDF</button>
      </div>
    </section>
  </div>;
}

