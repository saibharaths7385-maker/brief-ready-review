import { useEffect, useMemo, useState } from 'react';
import { Clipboard, Play, RotateCcw, Sparkles, Loader2, ChevronRight } from 'lucide-react';
import type { Analysis, Project, ProjectType, Requirement } from '../types';
import { PROJECT_TYPES } from '../types';
import { SAMPLE_REQUESTS } from '../templates/samples';
import { isEvidenceValid, isEvidenceSemanticSupport } from '../engine/evidence';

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
          {item.conditional && <span className="rounded-full bg-orange-50 px-2 py-1 text-[11px] text-orange-800 dark:bg-orange-950 dark:text-orange-200">Conditional</span>}
        </div>
        <p className="mt-2 font-medium">{item.text}</p>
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
  onAnalyze: (text: string, override: ProjectType | null) => void;
  onTypeOverride: (type: ProjectType | null) => void;
  onUpdateAnalysis: (analysis: Analysis) => void; onNotice: (message: string) => void;
}) {
  const [text, setText] = useState(project.rawText);
  const [typeOverride, setTypeOverride] = useState<ProjectType | null>(project.projectTypeOverride);
  const [selected, setSelected] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'confirmed' | 'unclear'>('all');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { setText(project.rawText); setTypeOverride(project.projectTypeOverride); setSelected(null); setFilter('all'); setError(''); }, [project.id]);
  const analysis = project.analysis;
  const selectedRequirement = useMemo(
    () => analysis?.requirements.find(r => r.id === selected) ?? null,
    [analysis, selected]
  );
  const selectedSpan = useMemo(() => {
    return selectedRequirement?.evidence ? { start: selectedRequirement.evidence.start, end: selectedRequirement.evidence.end } : null;
  }, [selectedRequirement]);

  const onText = (value: string) => { setText(value); onRawChange(value); setError(''); };
  const analyze = async () => {
    if (!text.trim()) { setError('Paste a client request before analyzing.'); return; }
    if (text.length > 50000) { setError('Maximum supported input is 50,000 characters.'); return; }
    setError('');
    setBusy(true);
    /* Small delay so the loading state is visible; analysis itself is synchronous and local. */
    await new Promise(resolve => window.setTimeout(resolve, 120));
    try {
      onAnalyze(text, typeOverride);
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
  const visibleReqs = filter === 'confirmed' ? confirmedReqs : filter === 'unclear' ? unclearReqs : [...confirmedReqs, ...unclearReqs];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted dark:text-slate-400">M01–M08 · Deterministic local analysis · three-panel studio</p>
          <h1 className="text-3xl font-bold">Analysis studio</h1>
        </div>
        {analysis && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#172230]">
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

      <div className="grid items-start gap-5 xl:grid-cols-3">
        {/* ── Panel 1: original request + evidence highlight ─────────────── */}
        <section aria-label="Original request panel" className="surface rounded-2xl border border-line bg-white p-5 shadow-card dark:border-slate-700 dark:bg-[#172230]">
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

        {/* ── Panel 2: analyzed requirements ─────────────────────────────── */}
        <section aria-label="Requirements panel" className="space-y-5">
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

                <div className="space-y-3">
                  {visibleReqs.map(r => (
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

        {/* ── Panel 3: evidence, readiness, questions, risks ──────────────── */}
        <section aria-label="Evidence and intelligence panel" className="space-y-5">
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
      {analysis && (
        <p className="flex items-center gap-1 text-xs text-muted dark:text-slate-400">
          <ChevronRight size={13} /> Next: open the Brief editor to refine sections, checklist and exports.
        </p>
      )}
    </div>
  );
}
