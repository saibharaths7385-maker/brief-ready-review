import type { ReactNode } from 'react';
import { Home, FolderKanban, ScanText, FileText, Settings, Plus, ShieldCheck } from 'lucide-react';
import type { PageName } from '../types';

const NAV: Array<{ page: PageName; label: string; icon: typeof Home }> = [
  { page: 'home', label: 'Home', icon: Home },
  { page: 'workspace', label: 'Workspace', icon: FolderKanban },
  { page: 'analysis', label: 'Analysis studio', icon: ScanText },
  { page: 'brief', label: 'Brief editor', icon: FileText },
  { page: 'settings', label: 'Settings & help', icon: Settings }
];

export default function Layout({
  page, onNavigate, onNewProject, projectName, children
}: {
  page: PageName; onNavigate: (p: PageName) => void; onNewProject: () => void;
  projectName?: string; children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-canvas text-ink dark:bg-[#101722] dark:text-slate-100">
      <aside className="no-print fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-line bg-white px-4 py-5 dark:border-slate-700 dark:bg-[#131d2a] md:flex">
        <button className="mb-8 flex items-center gap-3 px-2 text-left" onClick={() => onNavigate('home')} aria-label="BriefReady home">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand text-white"><ShieldCheck size={21} /></span>
          <span><strong className="block text-lg tracking-tight">BriefReady</strong><span className="text-xs text-muted dark:text-slate-400">Clear scope. Better starts.</span></span>
        </button>
        <button onClick={onNewProject} className="mb-6 flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 font-semibold text-white hover:bg-brand-dark">
          <Plus size={17} /> New analysis
        </button>
        <nav aria-label="Main navigation" className="space-y-1">
          {NAV.map(({ page: target, label, icon: Icon }) => (
            <button key={target} onClick={() => onNavigate(target)} aria-current={page === target ? 'page' : undefined}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm ${page === target ? 'bg-blue-50 font-semibold text-brand dark:bg-slate-800 dark:text-blue-300' : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'}`}>
              <Icon size={18} /> {label}
            </button>
          ))}
        </nav>
        <div className="mt-auto rounded-xl bg-slate-50 p-3 text-xs leading-5 text-muted dark:bg-slate-800 dark:text-slate-300">
          <ShieldCheck size={16} className="mb-1 text-emerald-700" />
          Your client messages stay in this browser. BriefReady does not send them to a server.
        </div>
      </aside>

      <div className="md:pl-64">
        <header className="no-print sticky top-0 z-10 flex h-16 items-center justify-between border-b border-line bg-white/95 px-4 backdrop-blur dark:border-slate-700 dark:bg-[#131d2a]/95 sm:px-7">
          <div className="min-w-0">
            <div className="text-xs text-muted dark:text-slate-400">BRIEFREADY WORKSPACE</div>
            <div className="truncate text-sm font-semibold">{projectName || 'From unclear requests to clear project briefs'}</div>
          </div>
          <button onClick={onNewProject} className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm font-semibold hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-800">
            <Plus size={16} /><span className="hidden sm:inline">New project</span>
          </button>
        </header>
        <main className="mx-auto max-w-[1500px] px-4 py-6 pb-24 sm:px-7 md:pb-8">{children}</main>
      </div>

      <nav aria-label="Mobile navigation" className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-white px-1 py-1 dark:border-slate-700 dark:bg-[#131d2a] md:hidden">
        {NAV.map(({ page: target, label, icon: Icon }) => (
          <button key={target} onClick={() => onNavigate(target)} aria-label={label} aria-current={page === target ? 'page' : undefined}
            className={`flex flex-col items-center gap-1 rounded-md py-2 text-[10px] ${page === target ? 'font-semibold text-brand dark:text-blue-300' : 'text-slate-500 dark:text-slate-400'}`}>
            <Icon size={19} /><span>{label === 'Analysis studio' ? 'Analyze' : label === 'Settings & help' ? 'Settings' : label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
