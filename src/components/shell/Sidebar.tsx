import {
  LayoutDashboard, ScanText, FileText, PackageCheck, MessagesSquare,
  ShieldAlert, FolderKanban, Settings as SettingsIcon, Plus, ChevronLeft,
  ShieldCheck, ChevronDown, GitCompareArrows, GitBranch
} from 'lucide-react';
import type { PageName, Project } from '../../types';
import { useT } from '../../i18n';

export const NAV_ITEMS: Array<{ page: PageName; labelKey: string; icon: typeof LayoutDashboard }> = [
  { page: 'overview', labelKey: 'nav.overview', icon: LayoutDashboard },
  { page: 'analysis', labelKey: 'nav.analysis', icon: ScanText },
  { page: 'brief', labelKey: 'nav.brief', icon: FileText },
  { page: 'deliverables', labelKey: 'nav.deliverables', icon: PackageCheck },
  { page: 'questions', labelKey: 'nav.questions', icon: MessagesSquare },
  { page: 'risks', labelKey: 'nav.risks', icon: ShieldAlert },
  { page: 'conflicts', labelKey: 'nav.conflicts', icon: GitCompareArrows },
  { page: 'scope', labelKey: 'nav.scope', icon: GitBranch },
  { page: 'workspace', labelKey: 'nav.projects', icon: FolderKanban },
  { page: 'settings', labelKey: 'nav.settings', icon: SettingsIcon }
];

export default function Sidebar({
  page, onNavigate, onNewProject, projects, activeId, onSwitchProject,
  collapsed, onToggleCollapse, projectName
}: {
  page: PageName; onNavigate: (p: PageName) => void; onNewProject: () => void;
  projects: Project[]; activeId: string | null; onSwitchProject: (id: string) => void;
  collapsed: boolean; onToggleCollapse: () => void; projectName?: string;
}) {
  const t = useT();
  const active = projects.find(p => p.id === activeId) ?? null;

  return (
    <aside
      className={`no-print sticky top-0 z-30 hidden h-screen shrink-0 flex-col border-r border-line bg-elev transition-[width] duration-200 md:flex ${collapsed ? 'w-[68px]' : 'w-[var(--sidebar-w)]'}`}
      style={{ background: 'var(--bg-elev)' }}
      aria-label="Sidebar"
    >
      <div className={`flex items-center gap-2 px-3 pt-4 pb-2 ${collapsed ? 'justify-center' : 'justify-between'}`}>
        <button className="flex min-w-0 items-center gap-2.5" onClick={() => onNavigate('overview')} aria-label="BriefReady overview">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-white" style={{ background: 'var(--brand)' }}>
            <ShieldCheck size={18} />
          </span>
          {!collapsed && (
            <span className="min-w-0 text-left">
              <strong className="block truncate text-[15px] leading-tight">BriefReady</strong>
              <span className="block truncate text-[10px]" style={{ color: 'var(--fg-muted)' }}>{t('app.tagline')}</span>
            </span>
          )}
        </button>
        {!collapsed && (
          <button onClick={onToggleCollapse} aria-label={t('action.collapse')}
            className="rounded-lg p-1.5 hover:bg-black/5 dark:hover:bg-white/10" style={{ color: 'var(--fg-muted)' }}>
            <ChevronLeft size={16} />
          </button>
        )}
      </div>

      {collapsed && (
        <button onClick={onToggleCollapse} aria-label={t('action.expand')}
          className="mx-auto mb-1 rounded-lg p-1.5 hover:bg-black/5 dark:hover:bg-white/10" style={{ color: 'var(--fg-muted)' }}>
          <ChevronLeft size={16} className="rotate-180" />
        </button>
      )}

      <div className={`px-3 pb-2 ${collapsed ? 'hidden' : ''}`}>
        <button onClick={onNewProject} className="btn btn-primary w-full">
          <Plus size={16} /> {t('action.newAnalysis')}
        </button>
      </div>

      {/* Project switcher */}
      {!collapsed && (
        <div className="px-3 pb-2">
          <label className="sr-only" htmlFor="project-switcher">Switch project</label>
          <div className="relative">
            <select
              id="project-switcher"
              className="select appearance-none pr-8 text-xs"
              value={activeId ?? ''}
              onChange={e => e.target.value && onSwitchProject(e.target.value)}
            >
              <option value="">{projects.length ? 'No project selected' : 'No saved projects'}</option>
              {projects.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name}{p.analysis ? ' · analyzed' : ''}
                </option>
              ))}
            </select>
            <ChevronDown size={13} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--fg-muted)' }} />
          </div>
          {projectName && <p className="mt-1 truncate px-1 text-[10px]" style={{ color: 'var(--fg-faint)' }}>Active: {projectName}</p>}
        </div>
      )}

      <nav aria-label="Main navigation" className={`mt-1 space-y-0.5 ${collapsed ? 'px-2' : 'px-3'}`}>
        {NAV_ITEMS.map(({ page: target, labelKey, icon: Icon }) => {
          const label = t(labelKey);
          return (
            <button
              key={target}
              onClick={() => onNavigate(target)}
              aria-current={page === target ? 'page' : undefined}
              title={collapsed ? label : undefined}
              className={`flex w-full items-center gap-2.5 rounded-lg text-sm ${
                collapsed ? 'justify-center px-2 py-2.5' : 'px-3 py-2'
              } ${
                page === target ? 'font-semibold' : 'font-medium'
              }`}
              style={page === target
                ? { background: 'var(--brand-soft)', color: 'var(--brand)' }
                : { color: 'var(--fg-muted)' }}
            >
              <Icon size={17} className="shrink-0" />
              {!collapsed && <span className="truncate">{label}</span>}
            </button>
          );
        })}
      </nav>

      <div className={`mt-auto p-3 ${collapsed ? 'hidden' : ''}`}>
        <div className="rounded-lg p-3 text-[11px] leading-5" style={{ background: 'var(--bg-sunken)', color: 'var(--fg-muted)' }}>
          <ShieldCheck size={14} className="mb-1" style={{ color: 'var(--ok)' }} />
          {t('privacy.note')}
        </div>
      </div>
    </aside>
  );
}
