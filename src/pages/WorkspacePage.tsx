import { useMemo, useState } from 'react';
import { Copy, FileText, FolderPlus, Pencil, Search, Trash2 } from 'lucide-react';
import type { Project } from '../types';

export default function WorkspacePage({
  projects, onNew, onOpen, onRename, onDuplicate, onDelete
}: {
  projects: Project[]; onNew: () => void; onOpen: (p: Project) => void;
  onRename: (p: Project) => void; onDuplicate: (p: Project) => void; onDelete: (p: Project) => void;
}) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<'recent'|'oldest'|'name'>('recent');
  const shown = useMemo(() => projects.filter(p => `${p.name} ${p.rawText}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : sort === 'oldest'
      ? a.updatedAt.localeCompare(b.updatedAt) : b.updatedAt.localeCompare(a.updatedAt)), [projects, query, sort]);

  return <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm text-muted dark:text-slate-400">Your local project library</p><h1 className="text-3xl font-bold">Workspace</h1></div>
      <button onClick={onNew} className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 font-semibold text-white"><FolderPlus size={17}/> Create project</button>
    </div>
    <div className="flex flex-col gap-3 sm:flex-row">
      <label className="relative flex-1"><Search size={17} className="absolute left-3 top-3 text-muted"/><input aria-label="Search saved projects" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search projects or source messages" className="w-full rounded-xl border border-line bg-white py-2.5 pl-10 pr-3 dark:border-slate-600"/></label>
      <select aria-label="Sort projects" value={sort} onChange={e => setSort(e.target.value as typeof sort)} className="rounded-xl border border-line bg-white px-3 dark:border-slate-600"><option value="recent">Recently edited</option><option value="oldest">Oldest edited</option><option value="name">Name A–Z</option></select>
    </div>
    {!shown.length ? <div className="surface rounded-2xl border border-dashed border-line bg-white p-10 text-center dark:border-slate-700 dark:bg-[#172230]">
      <FileText className="mx-auto mb-3 text-muted" size={30}/><h2 className="font-semibold">{projects.length ? 'No matching projects' : 'Your workspace is ready'}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted dark:text-slate-300">{projects.length ? 'Try a different search term.' : 'Create a project to preserve a client message, analyze it, and edit the resulting brief.'}</p>
      {!projects.length && <button onClick={onNew} className="mt-4 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white">Create your first project</button>}
    </div> : <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {shown.map(p => <article key={p.id} className="surface rounded-2xl border border-line bg-white p-5 shadow-card dark:border-slate-700 dark:bg-[#172230]">
        <div className="flex items-start justify-between gap-3"><button onClick={() => onOpen(p)} className="min-w-0 text-left"><h2 className="truncate text-lg font-semibold">{p.name}</h2><p className="mt-1 line-clamp-2 text-sm text-muted dark:text-slate-300">{p.rawText || 'No original message yet.'}</p></button>
          <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs dark:bg-slate-700">{p.analysis ? `${p.analysis.readiness.score}% ready` : 'Not analyzed'}</span></div>
        <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-xs text-muted dark:border-slate-700 dark:text-slate-400"><span>Edited {new Date(p.updatedAt).toLocaleString()}</span><button onClick={() => onOpen(p)} className="font-semibold text-brand dark:text-blue-300">Open project →</button></div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button onClick={() => onRename(p)} className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-1.5 text-xs dark:border-slate-600"><Pencil size={13}/> Rename</button>
          <button onClick={() => onDuplicate(p)} className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-1.5 text-xs dark:border-slate-600"><Copy size={13}/> Duplicate</button>
          <button onClick={() => onDelete(p)} className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-1.5 text-xs text-red-700 dark:border-slate-600 dark:text-red-300"><Trash2 size={13}/> Delete</button>
        </div>
      </article>)}
    </div>}
  </div>;
}

