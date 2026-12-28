import { useState, useRef, useEffect } from 'react';
import {
  Search, SunMoon, Globe, Plus, Menu, Check, ChevronRight, Palette
} from 'lucide-react';
import type { PageName, Project } from '../../types';
import { useT, LOCALES, localeInfo } from '../../i18n';
import { coverageDisclosure, interfaceBadge } from '../../i18n/coverage';
import type { ThemeChoice } from '../../settings';

const THEME_ORDER: ThemeChoice[] = ['light', 'dark', 'midnight', 'warm', 'contrast', 'system'];

export default function Topbar({
  page, projectName, onNewProject, onOpenPalette, theme, onTheme,
  locale, onLocale, onToggleMobileNav
}: {
  page: PageName; projectName?: string; onNewProject: () => void;
  onOpenPalette: () => void; theme: ThemeChoice; onTheme: (t: ThemeChoice) => void;
  locale: string; onLocale: (l: string) => void; onToggleMobileNav: () => void;
}) {
  const t = useT();
  const [themeOpen, setThemeOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const themeRef = useRef<HTMLDivElement>(null);
  const langRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (themeRef.current && !themeRef.current.contains(event.target as Node)) setThemeOpen(false);
      if (langRef.current && !langRef.current.contains(event.target as Node)) setLangOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const pageLabel = t(
    page === 'overview' ? 'nav.overview'
      : page === 'analysis' ? 'nav.analysis'
      : page === 'brief' ? 'nav.brief'
      : page === 'deliverables' ? 'nav.deliverables'
      : page === 'questions' ? 'nav.questions'
      : page === 'risks' ? 'nav.risks'
      : page === 'conflicts' ? 'nav.conflicts'
      : page === 'scope' ? 'nav.scope'
      : page === 'workspace' ? 'nav.projects'
      : 'nav.settings'
  );
  const info = localeInfo(locale);

  return (
    <header className="no-print sticky top-0 z-20 flex h-14 items-center gap-2 border-b px-3 sm:px-5"
      style={{ background: 'var(--bg-elev)', borderColor: 'var(--line)' }}>
      <button onClick={onToggleMobileNav} aria-label="Open navigation"
        className="rounded-lg p-2 md:hidden" style={{ color: 'var(--fg-muted)' }}>
        <Menu size={18} />
      </button>

      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1.5 text-xs sm:flex" style={{ color: 'var(--fg-muted)' }}>
        <span>BriefReady</span>
        <ChevronRight size={12} />
        {projectName && page !== 'overview' && page !== 'settings' && page !== 'workspace' ? (
          <>
            <span className="max-w-[160px] truncate">{projectName}</span>
            <ChevronRight size={12} />
          </>
        ) : null}
        <strong className="truncate" style={{ color: 'var(--fg)' }}>{pageLabel}</strong>
      </nav>

      {/* Command palette trigger */}
      <button
        onClick={onOpenPalette}
        className="mx-auto flex max-w-md flex-1 items-center gap-2 rounded-lg border px-3 py-1.5 text-left text-xs"
        style={{ borderColor: 'var(--line)', color: 'var(--fg-faint)', background: 'var(--bg-sunken)' }}
        aria-label={t('action.openPalette')}
      >
        <Search size={14} />
        <span className="flex-1 truncate">{t('action.openPalette')}</span>
        <kbd className="kbd hidden sm:inline">Ctrl K</kbd>
      </button>

      {/* Language selector */}
      <div className="relative" ref={langRef}>
        <button onClick={() => { setLangOpen(v => !v); setThemeOpen(false); }}
          aria-label={t('language.interface')} aria-expanded={langOpen} data-testid="language-menu"
          className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold"
          style={{ borderColor: 'var(--line)', color: 'var(--fg-muted)' }}>
          <Globe size={15} />
          <span className="hidden sm:inline">{info.native}</span>
        </button>
        {langOpen && (
          <div className="card absolute right-0 top-11 z-40 w-64 p-1 fade-in" role="listbox" aria-label={t('language.interface')}>
            <p className="px-3 py-1.5 text-[10px] font-bold uppercase" style={{ color: 'var(--fg-faint)' }}>{t('language.interface')}</p>
            {LOCALES.map(l => (
              <button key={l.code} role="option" aria-selected={l.code === locale}
                onClick={() => { onLocale(l.code); setLangOpen(false); }}
                className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs hover:bg-black/5 dark:hover:bg-white/10">
                <span className="flex-1">
                  <strong>{l.native}</strong> <span style={{ color: 'var(--fg-faint)' }}>{l.label}</span>
                </span>
                {/* The badge is measured from the shipped catalogs, so it can
                    never advertise more translation than the locale has. */}
                <span className={`badge ${interfaceBadge(l.code) === 'Full' ? 'badge-ok' : 'badge-brand'}`}
                  title={coverageDisclosure(l.code)} data-testid={`locale-badge-${l.code}`}>
                  {interfaceBadge(l.code)}
                </span>
                {l.code === locale && <Check size={13} />}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Theme selector */}
      <div className="relative" ref={themeRef}>
        <button onClick={() => { setThemeOpen(v => !v); setLangOpen(false); }}
          aria-label={t('theme.label')} aria-expanded={themeOpen}
          className="rounded-lg border p-2" style={{ borderColor: 'var(--line)', color: 'var(--fg-muted)' }}>
          <Palette size={15} />
        </button>
        {themeOpen && (
          <div className="card absolute right-0 top-11 z-40 w-52 p-1 fade-in" role="listbox" aria-label={t('theme.label')}>
            <p className="px-3 py-1.5 text-[10px] font-bold uppercase" style={{ color: 'var(--fg-faint)' }}>{t('theme.label')}</p>
            {THEME_ORDER.map(choice => (
              <button key={choice} role="option" aria-selected={theme === choice}
                onClick={() => { onTheme(choice); setThemeOpen(false); }}
                className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs hover:bg-black/5 dark:hover:bg-white/10">
                <SunMoon size={13} />
                <span className="flex-1">
                  {choice === 'light' ? t('theme.light') : choice === 'dark' ? t('theme.dark')
                    : choice === 'midnight' ? t('theme.midnight') : choice === 'warm' ? t('theme.warm')
                    : choice === 'contrast' ? t('theme.contrast') : t('theme.system')}
                </span>
                {theme === choice && <Check size={13} />}
              </button>
            ))}
          </div>
        )}
      </div>

      <button onClick={onNewProject} className="btn btn-primary hidden sm:inline-flex">
        <Plus size={15} /> <span className="hidden lg:inline">{t('action.newProject')}</span>
      </button>
    </header>
  );
}
