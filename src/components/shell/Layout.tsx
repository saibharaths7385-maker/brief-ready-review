import { useEffect, useState, type ReactNode } from 'react';
import {
  LayoutDashboard, ScanText, FileText, MessagesSquare, FolderKanban, MoreHorizontal, X
} from 'lucide-react';
import type { PageName, Project } from '../../types';
import Sidebar, { NAV_ITEMS } from './Sidebar';
import Topbar from './Topbar';
import CommandPalette from './CommandPalette';
import { useT } from '../../i18n';
import type { ThemeChoice } from '../../settings';

const MOBILE_PRIMARY: PageName[] = ['overview', 'analysis', 'brief', 'workspace'];

/**
 * Application shell: collapsible sidebar, breadcrumbs, command palette,
 * theme/language selectors, and responsive mobile navigation.
 */
export default function Layout({
  page, onNavigate, onNewProject, projects, activeId, onSwitchProject,
  theme, onTheme, locale, onLocale, collapsed, onToggleCollapsed, children
}: {
  page: PageName; onNavigate: (p: PageName) => void; onNewProject: () => void;
  projects: Project[]; activeId: string | null; onSwitchProject: (id: string) => void;
  theme: ThemeChoice; onTheme: (t: ThemeChoice) => void;
  locale: string; onLocale: (l: string) => void;
  collapsed: boolean; onToggleCollapsed: () => void;
  children: ReactNode;
}) {
  const t = useT();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const active = projects.find(p => p.id === activeId) ?? null;

  /* Ctrl/Cmd+K opens the palette anywhere. */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen(open => !open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toggleQuickTheme = () => {
    onTheme(theme === 'dark' || theme === 'midnight' ? 'light' : 'dark');
  };

  const rest = NAV_ITEMS.filter(item => !MOBILE_PRIMARY.includes(item.page));

  return (
    <div className="flex min-h-screen" style={{ background: 'var(--bg)' }}>
      <Sidebar
        page={page} onNavigate={onNavigate} onNewProject={onNewProject}
        projects={projects} activeId={activeId} onSwitchProject={onSwitchProject}
        collapsed={collapsed} onToggleCollapse={onToggleCollapsed}
        projectName={active?.name}
      />

      {/* Mobile drawer */}
      {mobileNavOpen && (
        <div className="no-print fixed inset-0 z-40 bg-black/40 md:hidden" onMouseDown={() => setMobileNavOpen(false)}>
          <div className="h-full w-70 p-3 fade-in" style={{ width: 'min(300px, 85vw)', background: 'var(--bg-elev)' }}
            onMouseDown={e => e.stopPropagation()} role="dialog" aria-label="Navigation">
            <div className="mb-3 flex items-center justify-between">
              <strong>BriefReady</strong>
              <button aria-label="Close navigation" onClick={() => setMobileNavOpen(false)}><X size={18} /></button>
            </div>
            <nav className="space-y-1">
              {NAV_ITEMS.map(({ page: target, labelKey, icon: Icon }) => (
                <button key={target} onClick={() => { onNavigate(target); setMobileNavOpen(false); }}
                  aria-current={page === target ? 'page' : undefined}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm"
                  style={page === target
                    ? { background: 'var(--brand-soft)', color: 'var(--brand)', fontWeight: 600 }
                    : { color: 'var(--fg-muted)' }}>
                  <Icon size={17} /> {t(labelKey)}
                </button>
              ))}
            </nav>
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          page={page} projectName={active?.name} onNewProject={onNewProject}
          onOpenPalette={() => setPaletteOpen(true)} theme={theme} onTheme={onTheme}
          locale={locale} onLocale={onLocale}
          onToggleMobileNav={() => setMobileNavOpen(true)}
        />
        <main className="mx-auto w-full max-w-[1560px] flex-1 px-4 py-6 pb-24 sm:px-6 md:pb-8">
          {children}
        </main>
      </div>

      {/* Mobile bottom navigation: primary items + More sheet */}
      <nav aria-label="Mobile navigation"
        className="no-print fixed inset-x-0 bottom-0 z-30 flex border-t md:hidden"
        style={{ background: 'var(--bg-elev)', borderColor: 'var(--line)' }}>
        {MOBILE_PRIMARY.map(target => {
          const item = NAV_ITEMS.find(n => n.page === target)!;
          const Icon = item.icon;
          const label = t(item.labelKey);
          return (
            <button key={target} onClick={() => onNavigate(target)} aria-current={page === target ? 'page' : undefined}
              aria-label={label}
              className="flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px]"
              style={page === target ? { color: 'var(--brand)', fontWeight: 700 } : { color: 'var(--fg-muted)' }}>
              <Icon size={19} />
              <span className="max-w-full truncate px-0.5">{label}</span>
            </button>
          );
        })}
        <button onClick={() => setMobileNavOpen(true)} aria-label={t('nav.more')}
          className="flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px]" style={{ color: 'var(--fg-muted)' }}>
          <MoreHorizontal size={19} />
          <span>{t('nav.more')}</span>
        </button>
      </nav>

      <CommandPalette
        open={paletteOpen} onClose={() => setPaletteOpen(false)}
        onNavigate={onNavigate} projects={projects} onSwitchProject={onSwitchProject}
        onNewProject={onNewProject} onToggleTheme={toggleQuickTheme}
      />
      {/* rest referenced to keep import used when tree-shaking edge cases */}
      <span className="hidden">{rest.length}</span>
    </div>
  );
}

