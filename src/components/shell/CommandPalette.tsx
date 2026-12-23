import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, FileText, FolderKanban, ArrowRight, Zap } from 'lucide-react';
import type { PageName, Project } from '../../types';
import { useT } from '../../i18n';

interface PaletteItem {
  id: string;
  group: string;
  label: string;
  icon: typeof Search;
  run: () => void;
}

/**
 * Command palette (Ctrl/Cmd+K): navigate pages, jump to projects, run
 * common actions. Fully keyboard driven.
 */
export default function CommandPalette({
  open, onClose, onNavigate, projects, onSwitchProject, onNewProject, onToggleTheme
}: {
  open: boolean; onClose: () => void;
  onNavigate: (p: PageName) => void;
  projects: Project[]; onSwitchProject: (id: string) => void;
  onNewProject: () => void; onToggleTheme: () => void;
}) {
  const t = useT();
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const nav: PaletteItem[] = [
      ['overview', 'nav.overview'], ['analysis', 'nav.analysis'], ['brief', 'nav.brief'],
      ['deliverables', 'nav.deliverables'], ['questions', 'nav.questions'],
      ['risks', 'nav.risks'], ['workspace', 'nav.projects'], ['settings', 'nav.settings']
    ].map(([page, key]) => ({
      id: `nav-${page}`, group: 'Navigate', label: t(key), icon: FileText,
      run: () => { onNavigate(page as PageName); onClose(); }
    }));
    const actions: PaletteItem[] = [
      { id: 'act-new', group: 'Actions', label: t('action.newAnalysis'), icon: Zap,
        run: () => { onNewProject(); onClose(); } },
      { id: 'act-theme', group: 'Actions', label: `${t('theme.label')}: ${t('theme.dark')} / ${t('theme.light')}`, icon: Zap,
        run: () => { onToggleTheme(); onClose(); } }
    ];
    const projectItems: PaletteItem[] = projects.slice(0, 12).map(p => ({
      id: `proj-${p.id}`, group: 'Projects', label: p.name, icon: FolderKanban,
      run: () => { onSwitchProject(p.id); onClose(); }
    }));
    return [...nav, ...actions, ...projectItems];
  }, [t, projects, onNavigate, onSwitchProject, onNewProject, onToggleTheme, onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(item => item.label.toLowerCase().includes(q) || item.group.toLowerCase().includes(q));
  }, [items, query]);

  useEffect(() => { setIndex(0); }, [query]);

  if (!open) return null;

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowDown') { event.preventDefault(); setIndex(i => Math.min(i + 1, filtered.length - 1)); }
    if (event.key === 'ArrowUp') { event.preventDefault(); setIndex(i => Math.max(i - 1, 0)); }
    if (event.key === 'Enter') { event.preventDefault(); filtered[index]?.run(); }
    if (event.key === 'Escape') { event.preventDefault(); onClose(); }
  };

  let lastGroup = '';

  return (
    <div className="no-print fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-4 pt-[12vh] fade-in"
      role="dialog" aria-modal="true" aria-label={t('palette.title')}
      onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="card w-full max-w-xl overflow-hidden" style={{ boxShadow: 'var(--shadow-pop)' }}>
        <div className="flex items-center gap-2 border-b border-line px-4" style={{ borderColor: 'var(--line)' }}>
          <Search size={16} style={{ color: 'var(--fg-muted)' }} />
          <input
            ref={inputRef}
            className="w-full bg-transparent py-3.5 text-sm outline-none"
            placeholder={t('palette.hint')}
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            aria-label={t('palette.title')}
          />
          <kbd className="kbd">Esc</kbd>
        </div>
        <div ref={listRef} className="max-h-[50vh] overflow-y-auto p-2" role="listbox">
          {filtered.map((item, i) => {
            const showGroup = item.group !== lastGroup;
            lastGroup = item.group;
            const Icon = item.icon;
            return (
              <div key={item.id}>
                {showGroup && (
                  <div className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--fg-faint)' }}>
                    {item.group}
                  </div>
                )}
                <button
                  role="option"
                  aria-selected={i === index}
                  onMouseEnter={() => setIndex(i)}
                  onClick={item.run}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm ${i === index ? 'font-semibold' : ''}`}
                  style={i === index ? { background: 'var(--brand-soft)', color: 'var(--brand)' } : { color: 'var(--fg)' }}
                >
                  <Icon size={15} />
                  <span className="flex-1 truncate">{item.label}</span>
                  {i === index && <ArrowRight size={14} />}
                </button>
              </div>
            );
          })}
          {!filtered.length && (
            <p className="px-3 py-6 text-center text-sm" style={{ color: 'var(--fg-muted)' }}>No matches.</p>
          )}
        </div>
        <div className="flex items-center gap-3 border-t px-4 py-2 text-[10px]" style={{ borderColor: 'var(--line)', color: 'var(--fg-faint)' }}>
          <span><kbd className="kbd">↑</kbd><kbd className="kbd">↓</kbd> move</span>
          <span><kbd className="kbd">↵</kbd> open</span>
          <span><kbd className="kbd">Esc</kbd> close</span>
        </div>
      </div>
    </div>
  );
}

