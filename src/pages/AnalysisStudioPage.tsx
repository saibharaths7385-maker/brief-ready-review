import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Clipboard, Play, RotateCcw, Sparkles, Loader2, ChevronRight, Search, Users } from 'lucide-react';
import type { Analysis, Project, ProjectType, Requirement, SpeechProvenance } from '../types';
import { PROJECT_TYPES } from '../types';
import { SAMPLE_REQUESTS } from '../templates/samples';
import { isEvidenceValid, isEvidenceSemanticSupport } from '../engine/evidence';
import { requirementDisposition } from '../engine/classification';
import { useI18n, useT } from '../i18n';
import { VoiceInput } from '../components/voice/VoiceInput';
import type { LocaleCode } from '../i18n';

const TYPE_LABELS: Record<ProjectType, string> = {
  'business-website': 'Business website', 'ecommerce-website': 'E-commerce website',
  'mobile-app': 'Mobile application', 'saas-platform': 'SaaS platform',
  dashboard: 'Dashboard', 'ai-application': 'AI application', 'portfolio-website': 'Portfolio website',
  'graphic-design': 'Graphic design', 'automation-project': 'Automation project', 'general-software': 'General software'
};
const BADGE: Record<string, string> = {
  confirmed: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
  unclear: 'bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  missing: 'bg-rose-50 text-rose-800 dark:bg-rose-950 dark:text-rose-200'
};
const COMPLETENESS_CATEGORIES: Array<{ key: Requirement['category']; label: string }> = [
  { key: 'objective', label: 'Objective' },
  { key: 'features', label: 'Features' },
  { key: 'pages', label: 'Pages' },
  { key: 'functional', label: 'Functional' },
  { key: 'budget', label: 'Budget' },
  { key: 'timeline', label: 'Timeline' },
  { key: 'acceptance', label: 'Acceptance' },
  { key: 'audience', label: 'Audience' },
  { key: 'platform', label: 'Platform' },
  { key: 'design', label: 'Design' },
  { key: 'technology', label: 'Technology' },
  { key: 'deliverables', label: 'Deliverables' }
];

function ScoreRing({ score }: { score: number }) {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  return (
    <div className="relative h-20 w-20 shrink-0" role="img" aria-label={`Readiness score ${score} of 100`}>
      <svg viewBox="0 0 80 80" className="h-20 w-20 -rotate-90">
        <circle cx="40" cy="40" r={radius} fill="none" strokeWidth="8" className="stroke-slate-200 dark:stroke-slate-700" />
        <circle cx="40" cy="40" r={radius} fill="none" strokeWidth="8" strokeLinecap="round"
          className="stroke-brand transition-all duration-500" strokeDasharray={circumference} strokeDashoffset={offset} />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-lg font-bold text-brand dark:text-blue-300">{score}</span>
    </div>
  );
}

function RequirementCard({ item, original, selected, onSelect, onEdit }: {
  item: Requirement; original: string; selected: boolean; onSelect: () => void; onEdit: () => void;
}) {
  const exact = isEvidenceValid(original, item.evidence);
  const semantic = exact && isEvidenceSemanticSupport(original, item);
  const evidenceState = !item.evidence
    ? 'no-evidence'
    : semantic ? 'verified'
    : exact ? 'inexact-support'
    : 'invalid';
  return (
    <article className={`rounded-xl border p-4 transition-shadow ${selected ? 'border-brand ring-2 ring-blue-100 dark:ring-blue-900 dark:border-blue-400' : 'border-line dark:border-slate-700'}`}
      aria-current={selected ? 'true' : undefined}>
      <button onClick={onSelect} className="w-full text-left focus-visible:rounded-lg">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[11px] font-semibold ${BADGE[item.status]}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${item.status === 'confirmed' ? 'bg-emerald-600' : 'bg-amber-600'}`} aria-hidden="true" />
            {item.source === 'user' ? 'User-edited · not client-confirmed' : item.status === 'confirmed' ? 'Confirmed' : 'Unclear'}
          </span>
          <span className="rounded-full bg-slate-100 px-2 py-1 text-[11px] dark:bg-slate-700">{item.category}</span>
          {item.optional && <span className="rounded-full bg-violet-50 px-2 py-1 text-[11px] text-violet-800 dark:bg-violet-950 dark:text-violet-200">Optional</span>}
          {item.conditional && <span className="rounded-full bg-orange-50 px-2 py-1 text-[11px] text-orange-800 dark:bg-orange-950 dark:text-orange-200">Conditional{item.conditionKind ? ` · ${item.conditionKind}` : ''}</span>}
          {item.deferred && <span className="rounded-full bg-sky-50 px-2 py-1 text-[11px] text-sky-800 dark:bg-sky-950 dark:text-sky-200">Deferred · future</span>}
          {item.proposed && <span className="rounded-full bg-cyan-50 px-2 py-1 text-[11px] text-cyan-800 dark:bg-cyan-950 dark:text-cyan-200">Proposed</span>}
          {item.excluded && <span className="rounded-full bg-rose-50 px-2 py-1 text-[11px] text-rose-800 dark:bg-rose-950 dark:text-rose-200">Excluded</span>}
          <span className="rounded-full px-2 py-1 text-[11px] font-semibold" style={{background:'var(--brand-soft)', color:'var(--brand)'}}>{requirementDisposition(item)}</span>
          {item.stakeholder && <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-1 text-[11px] dark:bg-slate-700"><Users size={10}/> {item.stakeholder}</span>}
          {item.recurring && <span className="rounded-full bg-teal-50 px-2 py-1 text-[11px] text-teal-800 dark:bg-teal-950 dark:text-teal-200">Repeats {item.recurring}</span>}
        </div>
        <p className="mt-2 font-medium">{item.text}</p>
        {item.interpretedAmount && (
          <p className="mt-1 text-xs font-semibold" style={{ color: 'var(--brand)' }} data-testid="interpreted-amount">
            Read as {item.interpretedAmount.display}
            {item.interpretedAmount.assumed ? ' — no currency was spoken, rupees assumed; confirm with the client' : ''}
            <span className="font-normal" style={{ color: 'var(--fg-muted)' }}> · the wording above is unchanged</span>
          </p>
        )}
        <p className="mt-1 text-xs leading-5 text-muted dark:text-slate-400">{item.explanation}</p>
      </button>
      {item.evidence && (
        <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs dark:bg-[#111b28]">
          <div className="mb-1 font-semibold">
            Original-message evidence{' '}
            {evidenceState === 'verified' && <span className="text-emerald-700 dark:text-emerald-300">· verified exact quote</span>}
            {evidenceState === 'inexact-support' && <span className="text-amber-800 dark:text-amber-200">· exact quote, weak semantic support — shown as unclear</span>}
            {evidenceState === 'invalid' && <span className="text-rose-700 dark:text-rose-300">· invalid — not treated as evidence</span>}
          </div>
          <blockquote className="border-l-2 border-brand pl-3 text-slate-700 dark:text-slate-200">“{item.evidence.quote}”</blockquote>
          <div className="mt-1 text-[10px] text-muted dark:text-slate-400">Characters {item.evidence.start}–{item.evidence.end} · {item.evidence.sourceRef}</div>
        </div>
      )}
      {!item.evidence && <p className="mt-2 text-xs text-amber-800 dark:text-amber-200">No original-message evidence. This item cannot be client-confirmed.</p>}
      <button onClick={onEdit} className="mt-3 text-xs font-semibold text-brand dark:text-blue-300">Edit interpretation</button>
    </article>
  );
}

export default function AnalysisStudioPage({
  project, onRawChange, onAnalyze, onTypeOverride, onUpdateAnalysis, onNotice
}: {
  project: Project; onRawChange: (text: string) => void;
  onAnalyze: (text: string, override: ProjectType | null, provenance?: SpeechProvenance) => void;
  onTypeOverride: (type: ProjectType | null) => void;
  onUpdateAnalysis: (analysis: Analysis) => void; onNotice: (message: string) => void;
}) {
  const [text, setText] = useState(project.composer ?? project.rawText);
  const [typeOverride, setTypeOverride] = useState<ProjectType | null>(project.projectTypeOverride);
  const [selected, setSelected] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'confirmed' | 'unclear'>('all');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [groupByStakeholder, setGroupByStakeholder] = useState(false);
  const [mobileTab, setMobileTab] = useState<'input' | 'requirements' | 'inspector'>('input');
  const [widths, setWidths] = useState({ left: 34, mid: 36 });
  const gridRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef<'left' | 'mid' | null>(null);
  const [busy, setBusy] = useState(false);
  /* V06: the reviewed transcript this message came from, if any. Cleared as
     soon as the reviewer types over the message themselves. */
  const [speechProvenance, setSpeechProvenance] = useState<SpeechProvenance | null>(null);
  const [error, setError] = useState('');
  const { locale, inputLocale } = useI18n();
  const t = useT();
  useEffect(() => { setText(project.composer ?? project.rawText); setTypeOverride(project.projectTypeOverride); setSelected(null); setFilter('all'); setSearch(''); setCategoryFilter('all'); setGroupByStakeholder(false); setError(''); setSpeechProvenance(null); }, [project.id]);

  /* Resizable columns (pointer drag); only active at ≥1280px per CSS. */
  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      if (!draggingRef.current || !gridRef.current) return;
      const rect = gridRef.current.getBoundingClientRect();
      const pct = ((event.clientX - rect.left) / rect.width) * 100;
      if (draggingRef.current === 'left') setWidths(w => ({ ...w, left: Math.min(46, Math.max(22, pct)) }));
      else setWidths(w => ({ ...w, mid: Math.min(48, Math.max(24, pct - w.left - 3)) }));
    };
    const onUp = () => { draggingRef.current = null; document.body.style.cursor = ''; document.body.style.userSelect = ''; };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
  }, []);
  const analysis = project.analysis;
  const selectedRequirement = useMemo(
    () => analysis?.requirements.find(r => r.id === selected) ?? null,
    [analysis, selected]
  );
  const selectedSpan = useMemo(() => {
    return selectedRequirement?.evidence ? { start: selectedRequirement.evidence.start, end: selectedRequirement.evidence.end } : null;
  }, [selectedRequirement]);

  const onText = (value: string) => { setText(value); onRawChange(value); setError(''); if (speechProvenance) setSpeechProvenance(null); };
  const onVoiceText = (value: string, provenance?: SpeechProvenance) => {
    setText(value); onRawChange(value); setError('');
    setSpeechProvenance(provenance ?? null);
  };
  const analyze = async () => {
    if (!text.trim()) { setError('Paste a client request before analyzing.'); return; }
    if (text.length > 50000) { setError('Maximum supported input is 50,000 characters.'); return; }
    setError('');
    setBusy(true);
    /* Small delay so the loading state is visible; analysis itself is synchronous and local. */
    await new Promise(resolve => window.setTimeout(resolve, 120));
    try {
      onAnalyze(text, typeOverride, speechProvenance ?? undefined);
    } finally {
      setBusy(false);
    }
  };
  const paste = async () => {
    try {
      const value = await navigator.clipboard.readText();
      onText(value);
      onNotice('Clipboard text pasted.');
    } catch {
      onNotice('Clipboard permission was unavailable. Use Ctrl+V in the message box.');
    }
  };
  const editRequirement = (item: Requirement) => {
    const value = window.prompt('Edit the interpretation. This will be marked user-edited and will no longer be client-confirmed.', item.text);
    if (value === null || !value.trim() || !analysis) return;
    onUpdateAnalysis({
      ...analysis,
      requirements: analysis.requirements.map(r => r.id === item.id
        ? { ...r, text: value.trim(), source: 'user', userEdited: true, status: 'unclear', explanation: 'Edited by the user. Original client wording is retained as evidence but the edited interpretation is not client-confirmed.' }
        : r)
    });
    onNotice('Interpretation updated and marked user-edited.');
  };
  const addUserRequirement = () => {
    if (!analysis) return;
    const value = window.prompt('Add a working interpretation. It will have no client evidence and will not be marked confirmed.');
    if (!value?.trim()) return;
    const item: Requirement = {
      id: `user-${Date.now()}`, text: value.trim(), category: 'features', status: 'unclear',
      explanation: 'Added by the user. Confirm this with the client before treating it as a requirement.',
      optional: false, conditional: false, source: 'user'
    };
    onUpdateAnalysis({ ...analysis, requirements: [...analysis.requirements, item] });
  };

  const confirmedReqs = analysis?.requirements.filter(r => r.status === 'confirmed' && r.source === 'client') ?? [];
  const unclearReqs = analysis?.requirements.filter(r => r.status === 'unclear' || r.source === 'user') ?? [];
  const baseReqs = filter === 'confirmed' ? confirmedReqs : filter === 'unclear' ? unclearReqs : [...confirmedReqs, ...unclearReqs];
  const searchedReqs = (() => {
    const q = search.trim().toLowerCase();
    return baseReqs.filter(r =>
      (categoryFilter === 'all' || r.category === categoryFilter) &&
      (!q || r.text.toLowerCase().includes(q) || r.category.includes(q) ||
        (r.stakeholder ?? '').toLowerCase().includes(q) || (r.evidence?.quote.toLowerCase().includes(q) ?? false))
    );
  })();
  const visibleReqs = searchedReqs;
  const stakeholderGroups = useMemo(() => {
    if (!groupByStakeholder) return null;
    const named = new Map<string, typeof searchedReqs>();
    const unnamed: typeof searchedReqs = [];
    for (const r of searchedReqs) {
      const key = r.stakeholder ?? '— unattributed —';
      if (!named.has(key)) named.set(key, []);
      named.get(key)!.push(r);
      if (!r.stakeholder) unnamed.push(r);
    }
    return [...named.entries()];
  }, [groupByStakeholder, searchedReqs]);
  const availableCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of baseReqs) counts.set(r.category, (counts.get(r.category) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [baseReqs]);

  const CATEGORY_MISSING_KEY: Record<string, string> = {
    budget: 'budget', timeline: 'timeline', acceptance: 'acceptance', audience: 'audience',
    design: 'design', content: 'content', platform: 'platform', technology: 'roles',
    features: 'features', pages: 'features', functional: 'features',
    constraints: 'scope', nonfunctional: 'security', objective: 'objective'
  };
  const relatedQuestionFor = (r: Requirement): string => {
    if (!analysis) return '';
    const amb = analysis.ambiguities.find(a => r.text.toLowerCase().includes(a.phrase.toLowerCase()));
    if (amb) return amb.question;
    const key = CATEGORY_MISSING_KEY[r.category];
    const missing = key ? analysis.missing.find(m => m.key === key) : undefined;
    if (missing) return missing.question;
    const roleQ = analysis.questions.find(q => r.stakeholder && q.text.toLowerCase().includes(r.stakeholder.toLowerCase()));
    if (roleQ) return roleQ.text;
    return 'No dedicated question — verify this interpretation against the source quotation.';
  };
  const consequencesFor = (r: Requirement): string => {
    if (r.deferred) return 'Listed as a future possibility; treating it as a current commitment would overstate scope.';
    if (r.proposed) return 'Proposed only — including it without an explicit decision would invent scope.';
    if (r.excluded) return 'If this exclusion is wrong, the client may expect work that is currently out of scope.';
    if (r.conditionKind === 'approval') return 'Work cannot start until the approval step is confirmed with the client.';
    if (r.conditionKind === 'operational') return 'Behaviour applies only under the stated condition; documenting it prevents over-promising.';
    if (r.status === 'unclear') return 'Unresolved wording can cause scope or acceptance disputes during review.';
    if (r.optional) return 'Optional items must not be scheduled as commitments without client confirmation.';
    return 'If this interpretation is wrong, scope, cost, or acceptance expectations may be disputed.';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted dark:text-slate-400">Deterministic local analysis · evidence, conflicts and scope history · three-panel studio</p>
          <h1 className="text-3xl font-bold">Analysis studio</h1>
        </div>
        {analysis && (
          <div className="flex items-center gap-2 rounded-xl border border-line bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#172230]">
            <span className="font-semibold text-muted dark:text-slate-400">Completeness</span>
            <span className="flex h-2 w-28 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700" role="img"
              aria-label={`${confirmedReqs.length} confirmed, ${unclearReqs.length} unclear, ${analysis.missing.length} missing`}>
              <span className="bg-emerald-500" style={{ width: `${(confirmedReqs.length / Math.max(1, confirmedReqs.length + unclearReqs.length + analysis.missing.length)) * 100}%` }} />
              <span className="bg-amber-500" style={{ width: `${(unclearReqs.length / Math.max(1, confirmedReqs.length + unclearReqs.length + analysis.missing.length)) * 100}%` }} />
              <span className="bg-rose-400" style={{ width: `${(analysis.missing.length / Math.max(1, confirmedReqs.length + unclearReqs.length + analysis.missing.length)) * 100}%` }} />
            </span>
            <span className="text-emerald-700 dark:text-emerald-300">{confirmedReqs.length} confirmed</span>
            <span className="text-amber-800 dark:text-amber-300">{unclearReqs.length} unclear</span>
            <span className="text-rose-700 dark:text-rose-300">{analysis.missing.length} missing</span>
          </div>
        )}
      </div>

      {/* Mobile single-panel navigation */}
      <div className="studio-tabs xl:hidden" role="tablist" aria-label="Studio panels">
        {([['input', '1 · Message'], ['requirements', '2 · Requirements'], ['inspector', '3 · Inspector']] as const).map(([value, label]) => (
          <button key={value} role="tab" aria-selected={mobileTab === value} onClick={() => setMobileTab(value)}
            className="chip" style={mobileTab === value ? { background: 'var(--brand-soft)', color: 'var(--brand)', borderColor: 'var(--brand)' } : undefined}>
            {label}
          </button>
        ))}
      </div>

      <div ref={gridRef} className="studio-grid items-start"
        style={{ '--col-left': `${widths.left}%`, '--col-mid': `${widths.mid}%` } as CSSProperties}>
        {/* ── Panel 1: original request + evidence highlight ─────────────── */}
        <section id="studio-panel-input" aria-label="Original request panel" className={`studio-panel surface rounded-2xl border border-line bg-white p-5 shadow-card dark:border-slate-700 dark:bg-[#172230] ${mobileTab === 'input' ? 'is-active' : ''}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">1 · Original client message</h2>
              <p className="text-xs text-muted dark:text-slate-400">Preserved as entered; offsets use UTF-16 character positions.</p>
            </div>
            <select aria-label="Project type override" value={typeOverride ?? 'auto'}
              onChange={e => { const v = e.target.value === 'auto' ? null : e.target.value as ProjectType; setTypeOverride(v); onTypeOverride(v); }}
              className="rounded-lg border border-line bg-white px-2 py-2 text-xs dark:border-slate-600 dark:bg-[#172230]">
              <option value="auto">Auto-detect type</option>
              {PROJECT_TYPES.map(t => <option value={t} key={t}>{TYPE_LABELS[t]}</option>)}
            </select>
          </div>
          {analysis && (
            <p className="mt-3 rounded-lg bg-blue-50 p-2 text-xs text-blue-900 dark:bg-slate-800 dark:text-blue-200">
              Suggested context: <strong>{TYPE_LABELS[analysis.projectType]}</strong> · confidence {Math.round(analysis.confidence * 100)}%{typeOverride ? ' · manually selected' : ' · automatic'}.
            </p>
          )}
          <label htmlFor="client-message" className="sr-only">Client request</label>
          <textarea id="client-message" aria-label="Client request" value={text}
            onChange={e => onText(e.target.value)} maxLength={50000} rows={11}
            placeholder="Paste the client's original message here. Keep paragraphs, bullets, informal phrasing, and formatting."
            className="mt-4 w-full resize-y rounded-xl border border-line bg-white p-4 text-sm leading-6 dark:border-slate-600 dark:bg-[#111b28]" />
          <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-muted dark:text-slate-400">
            <span>{text.length.toLocaleString()} / 50,000 characters · {text.trim() ? text.trim().split(/\s+/u).length : 0} words</span>
            <div className="flex gap-3">
              <button onClick={paste} className="inline-flex items-center gap-1 font-semibold text-brand dark:text-blue-300"><Clipboard size={14} /> Paste</button>
              <button onClick={() => onText('')} className="inline-flex items-center gap-1 font-semibold"><RotateCcw size={14} /> Clear</button>
            </div>
          </div>
          {speechProvenance && (
            <p className="mt-2 rounded-lg bg-emerald-50 p-2 text-xs text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">
              Speech-derived text · reviewed before analysis · {speechProvenance.provider} · {speechProvenance.language}
              {speechProvenance.edited ? ' · transcript corrected by reviewer' : ' · accepted as recognised'} · evidence quotes come from this approved version.
            </p>
          )}
          <VoiceInput value={text} onChange={onVoiceText} locale={locale as LocaleCode}
            preferredLocale={inputLocale === 'auto' ? undefined : inputLocale as LocaleCode}
            onNotice={onNotice} disabled={busy} />
          <div className="mt-3 flex flex-wrap gap-2">
            <select aria-label="Load an example request" defaultValue=""
              onChange={e => { const s = SAMPLE_REQUESTS[Number(e.target.value)]; if (s) onText(s.text); e.currentTarget.value = ''; }}
              className="max-w-full rounded-lg border border-line bg-white px-3 py-2 text-xs dark:border-slate-600 dark:bg-[#172230]">
              <option value="">Load a sample request…</option>
              {SAMPLE_REQUESTS.map((s, i) => <option key={s.title} value={i}>{s.title}</option>)}
            </select>
            <button onClick={() => void analyze()} disabled={busy}
              className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
              {busy ? <><Loader2 size={15} className="animate-spin" /> Analyzing…</> : <><Play size={15} /> Analyze request</>}
            </button>
            {analysis && (
              <button onClick={addUserRequirement} className="rounded-lg border border-line px-3 py-2 text-xs font-semibold dark:border-slate-600">
                Add working interpretation
              </button>
            )}
          </div>
          {error && <p role="alert" className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200">{error}</p>}

          <div className="mt-5 border-t border-line pt-4 dark:border-slate-700">
            <h3 className="font-semibold">Evidence highlight</h3>
            <p className="mt-1 text-xs text-muted dark:text-slate-400">Select a requirement in panel 2 to highlight its exact source quotation here.</p>
            <pre id="source-message" className="mt-3 max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-4 text-xs leading-6 dark:bg-[#111b28]">
              {selectedSpan ? <>
                {text.slice(0, selectedSpan.start)}<mark className="rounded bg-amber-200 px-0.5 text-inherit dark:bg-amber-700">{text.slice(selectedSpan.start, selectedSpan.end)}</mark>{text.slice(selectedSpan.end)}
              </> : text || 'No message entered.'}
            </pre>
          </div>
        </section>

        <div className="studio-handle" aria-hidden="true"
          onPointerDown={() => { draggingRef.current = 'left'; document.body.style.cursor = 'col-resize'; document.body.style.userSelect = 'none'; }} />

        {/* ── Panel 2: analyzed requirements ─────────────────────────────── */}
        <section id="studio-panel-requirements" aria-label="Requirements panel" className={`studio-panel space-y-5 ${mobileTab === 'requirements' ? 'is-active' : ''}`}>
          {!analysis ? (
            <div className="surface rounded-2xl border border-dashed border-line bg-white p-8 text-center dark:border-slate-700 dark:bg-[#172230]">
              <Sparkles className="mx-auto mb-3 text-brand" size={28} />
              <h2 className="font-semibold">Ready to analyze</h2>
              <p className="mt-2 text-sm text-muted dark:text-slate-300">Paste a real request or load an example. Analysis runs locally and does not require an API key.</p>
            </div>
          ) : (
            <>
              <section aria-label="Requirement completeness" className="surface rounded-2xl border border-line bg-white p-5 shadow-card dark:border-slate-700 dark:bg-[#172230]">
                <h2 className="text-lg font-semibold">Requirement completeness</h2>
                <div className="mt-3 flex items-center gap-4">
                  <ScoreRing score={analysis.readiness.score} />
                  <div className="min-w-0 text-xs leading-5 text-muted dark:text-slate-300">
                    <strong className="text-ink dark:text-slate-100">{analysis.readiness.score}/100 readiness</strong> — information completeness, not probability of success.
                    <div className="mt-1">{confirmedReqs.length} confirmed · {unclearReqs.length} unclear · {analysis.missing.length} missing · {analysis.ambiguities.length} vague phrase(s)</div>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {COMPLETENESS_CATEGORIES.map(({ key, label }) => {
                    const items = analysis.requirements.filter(r => r.category === key && r.source === 'client');
                    const confirmedCount = items.filter(r => r.status === 'confirmed').length;
                    const cls = confirmedCount ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
                      : items.length ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200'
                      : 'border-line bg-slate-50 text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-500';
                    return <span key={key} className={`rounded-full border px-2 py-0.5 text-[10px] ${cls}`}>{label} {items.length}</span>;
                  })}
                </div>
              </section>

              <section aria-label="Requirements list" className="surface rounded-2xl border border-line bg-white p-5 shadow-card dark:border-slate-700 dark:bg-[#172230]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold">2 · Analyzed requirements</h2>
                  <div className="flex gap-1" role="group" aria-label="Filter requirements">
                    {([['all', 'All'], ['confirmed', 'Confirmed'], ['unclear', 'Unclear']] as const).map(([value, label]) => (
                      <button key={value} onClick={() => setFilter(value)} aria-pressed={filter === value}
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${filter === value ? 'bg-brand text-white' : 'border border-line text-slate-600 dark:border-slate-600 dark:text-slate-300'}`}>
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="mb-3 mt-1 text-xs text-muted dark:text-slate-400">Every confirmed client item carries an exact, locally verified quotation.</p>

                {analysis.detectedLanguage && analysis.detectedLanguage.code !== 'en' && (
                  analysis.extractionLanguage === 'unsupported' ? (
                    <div className="mb-3 rounded-lg border px-3 py-2 text-xs"
                      style={{ borderColor: 'var(--warn-border, #f0b429)', background: 'var(--warn-bg, #fff7e6)' }}
                      role="status">
                      <strong>Detected language: {analysis.detectedLanguage.label}</strong>
                      {analysis.detectedLanguage.mixed ? ' (mixed-language input).' : '.'} {' '}
                      {t('i18n.extractionUnavailable')}
                    </div>
                  ) : analysis.detectedLanguage.romanised ? (
                    <div className="mb-3 rounded-lg border px-3 py-2 text-xs"
                      style={{ borderColor: 'var(--warn-border, #f0b429)', background: 'var(--warn-bg, #fff7e6)' }}
                      role="status">
                      <strong>Detected language: {analysis.detectedLanguage.label}</strong>
                      {analysis.detectedLanguage.mixed ? ' with English words.' : '.'}{' '}
                      Romanised spelling has no script-specific rule table, so the English rules ran on the original
                      text. Figures and dates are still read; wording may be misread — check each quotation below.
                    </div>
                  ) : (
                    <div className="mb-3 rounded-lg border px-3 py-2 text-xs"
                      style={{ borderColor: 'var(--ok-border, #2f9e44)', background: 'var(--ok-bg, #ebfbee)' }}
                      role="status">
                      <strong>Detected language: {analysis.detectedLanguage.label}</strong>
                      {analysis.detectedLanguage.mixed ? ' (mixed-language input).' : '.'}{' '}
                      Extraction rules for this language ran on the original text —
                      every quotation below is an exact excerpt with its source offset.
                    </div>
                  )
                )}

                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <div className="relative min-w-[180px] flex-1">
                    <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2" style={{color:'var(--fg-faint)'}}/>
                    <input aria-label="Search requirements" value={search} onChange={e => setSearch(e.target.value)}
                      placeholder="Search requirements, evidence, stakeholders…"
                      className="input pl-8 py-1.5 text-xs"/>
                  </div>
                  <select aria-label="Filter by category" value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}
                    className="select w-auto py-1.5 text-xs">
                    <option value="all">All categories</option>
                    {availableCategories.map(([key, count]) => (
                      <option key={key} value={key}>{key} ({count})</option>
                    ))}
                  </select>
                  <button onClick={() => setGroupByStakeholder(v => !v)} aria-pressed={groupByStakeholder}
                    className="chip" style={groupByStakeholder ? {background:'var(--brand-soft)', color:'var(--brand)', borderColor:'var(--brand)'} : undefined}>
                    <Users size={12}/> Group by stakeholder
                  </button>
                </div>

                <div className="space-y-3">
                  {stakeholderGroups
                    ? stakeholderGroups.map(([stakeholder, items]) => (
                      <div key={stakeholder} className="space-y-3">
                        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase" style={{color:'var(--fg-faint)'}}>
                          <Users size={12}/> {stakeholder} · {items.length}
                        </p>
                        {items.map(r => (
                          <RequirementCard key={r.id} item={r} original={text} selected={selected === r.id}
                            onSelect={() => setSelected(r.id)} onEdit={() => editRequirement(r)} />
                        ))}
                      </div>
                    ))
                    : visibleReqs.map(r => (
                    <RequirementCard key={r.id} item={r} original={text} selected={selected === r.id}
                      onSelect={() => setSelected(r.id)} onEdit={() => editRequirement(r)} />
                  ))}
                  {!visibleReqs.length && (
                    <p className="rounded-lg bg-slate-50 p-4 text-sm text-muted dark:bg-[#111b28]">
                      {filter === 'confirmed' ? 'No confirmed requirements were extracted. This is safer than guessing.'
                        : filter === 'unclear' ? 'No requirement was classified as unclear by the supported rules.'
                        : 'No requirements were extracted from this message.'}
                    </p>
                  )}
                </div>

                {filter !== 'confirmed' && analysis.ambiguities.length > 0 && (
                  <div className="mt-5 border-t border-line pt-4 dark:border-slate-700">
                    <h3 className="font-semibold">Vague language</h3>
                    <div className="mt-2 space-y-2">
                      {analysis.ambiguities.map(a => (
                        <div key={a.id} className="rounded-lg bg-amber-50 p-3 text-sm dark:bg-amber-950">
                          <strong>“{a.phrase}”</strong>
                          <p className="mt-1 text-xs">{a.explanation} {a.consequence}</p>
                          <p className="mt-2 text-xs font-medium">Ask: {a.question}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            </>
          )}
        </section>

        <div className="studio-handle" aria-hidden="true"
          onPointerDown={() => { draggingRef.current = 'mid'; document.body.style.cursor = 'col-resize'; document.body.style.userSelect = 'none'; }} />

        {/* ── Panel 3: requirement inspector + intelligence ───────────────── */}
        <section id="studio-panel-inspector" aria-label="Evidence and intelligence panel" className={`studio-panel space-y-5 ${mobileTab === 'inspector' ? 'is-active' : ''}`}>
          {!analysis && (
            <div className="surface rounded-2xl border border-dashed border-line bg-white p-6 text-center text-sm text-muted dark:border-slate-700 dark:bg-[#172230] dark:text-slate-300">
              Analysis output — evidence, readiness, questions and risks — will appear here.
            </div>
          )}
          {analysis && (
            <>
              <section aria-label="Evidence detail" className="surface rounded-2xl border border-line bg-white p-5 shadow-card dark:border-slate-700 dark:bg-[#172230]">
                <h2 className="text-lg font-semibold">3 · Evidence detail</h2>
                {selectedRequirement ? (
                  <div className="mt-3 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-2 py-1 text-[11px] font-semibold ${BADGE[selectedRequirement.status]}`}>
                        {selectedRequirement.status === 'confirmed' ? 'Confirmed' : 'Unclear'}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-1 text-[11px] dark:bg-slate-700">{selectedRequirement.category}</span>
                    </div>
                    <p className="text-sm font-medium">{selectedRequirement.text}</p>
                    <p className="text-xs text-muted dark:text-slate-400">{selectedRequirement.explanation}</p>
                    {selectedRequirement.evidence ? (
                      <div className="rounded-lg bg-slate-50 p-3 text-xs dark:bg-[#111b28]">
                        <div className="mb-1 font-semibold">Source quotation</div>
                        <blockquote className="border-l-2 border-brand pl-3 text-slate-700 dark:text-slate-200">“{selectedRequirement.evidence.quote}”</blockquote>
                        <div className="mt-1 text-[10px] text-muted dark:text-slate-400">
                          Characters {selectedRequirement.evidence.start}–{selectedRequirement.evidence.end} · {selectedRequirement.evidence.sourceRef}
                        </div>
                        <div className="mt-1 text-[10px] font-semibold">
                          {isEvidenceSemanticSupport(text, selectedRequirement)
                            ? <span className="text-emerald-700 dark:text-emerald-300">Exact and semantically supported</span>
                            : <span className="text-amber-800 dark:text-amber-200">Exact quote but weak semantic support</span>}
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-amber-800 dark:text-amber-200">No source quotation — this item cannot be client-confirmed.</p>
                    )}
                    <div className="rounded-lg p-3 text-xs" style={{background:'var(--bg-sunken)'}}>
                      <div className="mb-1 font-semibold">Interpretation</div>
                      <p style={{color:'var(--fg-muted)'}}>{selectedRequirement.explanation}</p>
                      <div className="mt-2 mb-1 font-semibold">Confidence · rule-based assurance</div>
                      <p style={{color:'var(--fg-muted)'}}>
                        {!selectedRequirement.evidence
                          ? 'No source quotation — cannot be client-confirmed.'
                          : isEvidenceSemanticSupport(text, selectedRequirement)
                            ? 'Exact quotation with semantic support: the quote contains the words and context this interpretation claims.'
                            : 'Exact quotation only: wording exists in the source but weakly supports this interpretation — displayed as unclear.'}
                        {` Status ${selectedRequirement.status} · disposition ${requirementDisposition(selectedRequirement)}.`}
                      </p>
                      <div className="mt-2 mb-1 font-semibold">Relevant clarification question</div>
                      <p style={{color:'var(--fg-muted)'}}>{relatedQuestionFor(selectedRequirement)}</p>
                      <div className="mt-2 mb-1 font-semibold">Potential consequences if unresolved</div>
                      <p style={{color:'var(--fg-muted)'}}>{consequencesFor(selectedRequirement)}</p>
                      {locale !== 'en' && (
                        <p className="mt-2 text-[10px]" style={{color:'var(--fg-faint)'}}>
                          Translation of quotations is not available offline for this locale — the exact original is preserved above.
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="mt-3 rounded-lg bg-slate-50 p-4 text-sm text-muted dark:bg-[#111b28]">Select a requirement in panel 2 to inspect its evidence, offsets and semantic support.</p>
                )}
              </section>

              <section aria-label="Readiness assessment" className="surface rounded-2xl border border-line bg-white p-5 shadow-card dark:border-slate-700 dark:bg-[#172230]">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-semibold">Readiness assessment</h2>
                    <p className="text-xs text-muted dark:text-slate-400">Information completeness, not probability of success. Rules documented in docs/scoring-rules.md.</p>
                  </div>
                  <div className="text-3xl font-bold text-brand dark:text-blue-300">{analysis.readiness.score}<span className="text-base">/100</span></div>
                </div>
                <div className="mt-3 h-2 rounded-full bg-slate-100 dark:bg-slate-700">
                  <div className="h-2 rounded-full bg-brand transition-all duration-500" style={{ width: `${analysis.readiness.score}%` }} />
                </div>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {analysis.readiness.criteria.map(c => (
                    <div key={c.name} className="rounded-lg bg-slate-50 p-3 text-xs dark:bg-[#111b28]">
                      <div className="flex justify-between font-semibold"><span>{c.name}</span><span>{c.earned}/{c.possible}</span></div>
                      <p className="mt-1 text-muted dark:text-slate-400">{c.explanation}</p>
                    </div>
                  ))}
                </div>
                {analysis.readiness.deductions.length > 0 && (
                  <details className="mt-3 text-xs text-muted dark:text-slate-400">
                    <summary className="cursor-pointer font-semibold">{analysis.readiness.deductions.length} deduction(s)</summary>
                    <ul className="mt-1 list-disc space-y-1 pl-5">
                      {analysis.readiness.deductions.map((d, i) => <li key={i}>{d}</li>)}
                    </ul>
                  </details>
                )}
                <p className="mt-3 text-xs text-muted dark:text-slate-400">{analysis.readiness.disclaimer}</p>
              </section>

              <section aria-label="Clarification questions" className="surface rounded-2xl border border-line bg-white p-5 shadow-card dark:border-slate-700 dark:bg-[#172230]">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold">Clarification questions</h2>
                  <span className="text-xs text-muted dark:text-slate-400">{analysis.questions.length} prioritized</span>
                </div>
                <p className="mt-1 text-xs text-muted dark:text-slate-400">Missing details and vague details are separated; questions already answered by the client are not repeated.</p>
                <ol className="mt-3 space-y-2" aria-label="Prioritized clarification questions">
                  {analysis.questions.map((q, index) => (
                    <li key={q.id} className="rounded-lg border border-line p-3 dark:border-slate-700">
                      <div className="flex flex-wrap items-center gap-2 text-[10px] uppercase">
                        <span className={`rounded-full px-2 py-0.5 font-semibold ${q.priority === 'critical' ? 'bg-rose-50 text-rose-800 dark:bg-rose-950 dark:text-rose-200' : q.priority === 'important' ? 'bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200' : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'}`}>
                          {q.priority}
                        </span>
                        <span className="text-muted dark:text-slate-400">{q.kind ?? 'detail'}</span>
                        <span className="ml-auto text-muted dark:text-slate-400">#{index + 1}</span>
                      </div>
                      <p className="mt-2 text-sm text-slate-700 dark:text-slate-200">{q.text}</p>
                    </li>
                  ))}
                </ol>
                {!analysis.questions.length && <p className="mt-2 text-sm text-muted dark:text-slate-400">No open questions — the message answered the tracked topics.</p>}
              </section>

              <section aria-label="Missing information" className="surface rounded-2xl border border-line bg-white p-5 shadow-card dark:border-slate-700 dark:bg-[#172230]">
                <h2 className="text-lg font-semibold">Missing or insufficient information</h2>
                <div className="mt-3 space-y-2">
                  {analysis.missing.map(m => (
                    <div key={m.id} className="rounded-lg border border-line p-3 dark:border-slate-700">
                      <div className="flex flex-wrap items-center gap-2">
                        <strong className="text-sm">{m.label}</strong>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] ${BADGE[m.status]}`}>{m.status === 'unclear' ? 'Mentioned · unclear' : 'Missing'}</span>
                        <span className="text-[10px] uppercase text-muted dark:text-slate-400">{m.importance}</span>
                      </div>
                      <p className="mt-1 text-xs text-muted dark:text-slate-400">{m.explanation}</p>
                      <p className="mt-2 text-xs font-medium">Ask: {m.question}</p>
                    </div>
                  ))}
                  {!analysis.missing.length && <p className="text-sm text-muted dark:text-slate-400">All tracked information fields were answered.</p>}
                </div>
              </section>

              <section aria-label="Risk assessments" className="surface rounded-2xl border border-line bg-white p-5 shadow-card dark:border-slate-700 dark:bg-[#172230]">
                <h2 className="text-lg font-semibold">Risk assessments</h2>
                <p className="text-xs text-muted dark:text-slate-400">Potential risks based on missing or unclear information — not confirmed outcomes.</p>
                <div className="mt-3 space-y-2">
                  {analysis.risks.map(r => (
                    <div key={r.id} className="rounded-lg bg-slate-50 p-3 dark:bg-[#111b28]">
                      <div className="flex justify-between gap-2">
                        <strong className="text-sm">{r.title}</strong>
                        <span className="text-xs uppercase text-amber-800 dark:text-amber-300">{r.severity}</span>
                      </div>
                      <p className="mt-1 text-xs text-muted dark:text-slate-400">{r.explanation}</p>
                      <p className="mt-2 text-xs">Mitigation: {r.mitigation}</p>
                    </div>
                  ))}
                  {!analysis.risks.length && <p className="text-sm text-muted dark:text-slate-400">No rule-based risks detected.</p>}
                </div>
              </section>
            </>
          )}
        </section>
      </div>
      {/* P2-02: the same panel navigation repeated at the bottom of the long
          studio, so a reviewer who has scrolled to the end does not have to
          scroll back to the top to switch panel or leave the page. */}
      <nav aria-label="Studio panels (bottom)" className="studio-footer-nav">
        <div className="flex flex-wrap items-center gap-2">
          {([['input', '1 · Message'], ['requirements', '2 · Requirements'], ['inspector', '3 · Inspector']] as const).map(([value, label]) => (
            <button key={value} onClick={() => {
              setMobileTab(value);
              document.getElementById(`studio-panel-${value}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }} aria-current={mobileTab === value ? 'true' : undefined}
              className="rounded-lg border border-line px-3 py-2 text-xs font-semibold dark:border-slate-600">
              {label}
            </button>
          ))}
          <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="ml-auto inline-flex items-center gap-1 rounded-lg border border-line px-3 py-2 text-xs font-semibold dark:border-slate-600">
            <ChevronRight size={13} className="-rotate-90" /> Back to top
          </button>
        </div>
      </nav>
      {analysis && (
        <p className="flex items-center gap-1 text-xs text-muted dark:text-slate-400">
          <ChevronRight size={13} /> Next: open the Brief editor to refine sections, checklist and exports.
        </p>
      )}
    </div>
  );
}
