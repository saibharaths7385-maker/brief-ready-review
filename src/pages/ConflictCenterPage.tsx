import { useMemo, useState } from 'react';
import { GitCompareArrows, Search, ShieldAlert, Check, X, MessageSquare, ChevronDown } from 'lucide-react';
import type { ConflictRecord, ConflictReviewStatus, Project } from '../types';
import type { ConflictChoice } from '../engine/conflicts';
import { useT } from '../i18n';

/**
 * Conflict Center — deterministic conflict detection results with exact
 * evidence, reasoned certainty, impact and a suggested clarification.
 * Review actions (acknowledge / resolve / dismiss, optional notes) are
 * recorded with history; uncertain comparisons are never shown as confirmed.
 */
export default function ConflictCenterPage({
  project, onUpdate, onNavigate,
}: {
  project: Project | null;
  /**
   * `choice` says which of the two statements the reviewer kept when a
   * conflict is resolved ('first' | 'second' | 'both'). Resolution removes the
   * rejected statement from the accepted requirements — a status change alone
   * would leave both contradictory requirements in the brief.
   */
  onUpdate: (conflictId: string, status: ConflictReviewStatus, note?: string, choice?: ConflictChoice) => void;
  onNavigate: (p: 'overview' | 'analysis' | 'brief' | 'deliverables' | 'questions' | 'risks' | 'workspace' | 'settings' | 'conflicts' | 'scope') => void;
}) {
  const t = useT();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | ConflictRecord['type']>('all');
  const [severityFilter, setSeverityFilter] = useState<'all' | ConflictRecord['severity']>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ConflictReviewStatus>('all');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  /* Resolution is decided in the card, not in a browser prompt: the reviewer
     sees both statements while choosing, and an ambiguous answer is impossible. */
  const [panel, setPanel] = useState<{
    id: string; mode: 'resolve' | 'dismiss'; choice: ConflictChoice; note: string;
  } | null>(null);

  const conflicts = useMemo(() => project?.conflicts ?? [], [project]);

  if (!project) {
    return (
      <div className="space-y-4">
        <h1>{t('nav.conflicts')}</h1>
        <div className="empty-state">
          <GitCompareArrows className="mx-auto mb-2" size={26} style={{ color: 'var(--brand)' }} />
          <p className="font-semibold" style={{ color: 'var(--fg)' }}>No project selected.</p>
          <button className="btn btn-primary mt-4" onClick={() => onNavigate('analysis')}>{t('action.newAnalysis')}</button>
        </div>
      </div>
    );
  }

  const counts = {
    open: conflicts.filter(c => c.status === 'open').length,
    acknowledged: conflicts.filter(c => c.status === 'acknowledged').length,
    resolved: conflicts.filter(c => c.status === 'resolved').length,
    dismissed: conflicts.filter(c => c.status === 'dismissed').length,
    high: conflicts.filter(c => c.severity === 'high').length,
    confirmed: conflicts.filter(c => c.certainty === 'confirmed').length,
    potential: conflicts.filter(c => c.certainty === 'potential').length,
    needsClarification: conflicts.filter(c => c.certainty === 'needs-clarification').length,
  };

  const needle = search.trim().toLowerCase();
  const visible = conflicts.filter(c => {
    if (typeFilter !== 'all' && c.type !== typeFilter) return false;
    if (severityFilter !== 'all' && c.severity !== severityFilter) return false;
    if (statusFilter !== 'all' && c.status !== statusFilter) return false;
    if (!needle) return true;
    return [c.explanation, c.first.text, c.second.text, c.question, c.impact]
      .some(v => v.toLowerCase().includes(needle));
  });

  const severityTone = (s: ConflictRecord['severity']) =>
    s === 'high' ? 'badge-danger' : s === 'medium' ? 'badge-warn' : 'badge-neutral';
  const certaintyTone = (c: ConflictRecord['certainty']) =>
    c === 'confirmed' ? 'badge-brand' : c === 'potential' ? 'badge-warn' : 'badge-neutral';
  const statusTone = (s: ConflictReviewStatus) =>
    s === 'resolved' ? 'badge-ok' : s === 'dismissed' ? 'badge-neutral'
      : s === 'acknowledged' ? 'badge-warn' : 'badge-danger';

  /** Slice the original message around the quote; only shown when the
   *  offsets still reproduce the quote (honest — no fabricated context). */
  const originalContext = (conflictId: string, side: ConflictRecord['first']) => {
    const open = expanded[`${conflictId}:${side.requirementId}`];
    const evidence = side.evidence;
    const valid = evidence
      && (evidence.sourceText ?? project.rawText).slice(evidence.start, evidence.end) === evidence.quote;
    return (
      <div className="mt-1">
        <button className="inline-flex items-center gap-1 text-[11px] font-semibold"
          style={{ color: 'var(--brand)' }}
          onClick={() => setExpanded(prev => ({ ...prev, [`${conflictId}:${side.requirementId}`]: !open }))}
          aria-expanded={Boolean(open)}>
          <ChevronDown size={12} className={open ? 'rotate-180 transition-transform' : 'transition-transform'} />
          Original context
        </button>
        {open && (
          <div className="mt-1 rounded border p-2 text-xs" style={{ borderColor: 'var(--line)', background: 'var(--bg)' }}>
            {evidence && valid ? (
              <>
                <p style={{ color: 'var(--fg-muted)' }}>Source: <code>{evidence.sourceRef}</code> · offsets {evidence.start}–{evidence.end}</p>
                <p className="mt-1" style={{ color: 'var(--fg)' }}>
                  …{(evidence.sourceText ?? project.rawText).slice(Math.max(0, evidence.start - 60), evidence.start)}
                  <mark style={{ background: 'var(--brand-soft)', color: 'var(--brand)' }}>{evidence.quote}</mark>
                  {project.rawText.slice(evidence.end, evidence.end + 60)}…
                </p>
              </>
            ) : (
              <p style={{ color: 'var(--fg-muted)' }}>
                Exact quote: “{evidence?.quote ?? side.text}” — the message has changed since detection, so the surrounding
                context is shown after the next analysis. Evidence offsets are never re-guessed.
              </p>
            )}
          </div>
        )}
      </div>
    );
  };

  const setStatus = (conflict: ConflictRecord, status: ConflictReviewStatus) => {
    if (status === 'resolved') {
      /* Which statement stands? The other one leaves the accepted state. */
      setPanel({ id: conflict.id, mode: 'resolve', choice: 'first', note: conflict.note ?? '' });
      return;
    }
    if (status === 'dismissed') {
      setPanel({ id: conflict.id, mode: 'dismiss', choice: 'both', note: conflict.note ?? '' });
      return;
    }
    onUpdate(conflict.id, status);
  };

  const applyPanel = (conflict: ConflictRecord) => {
    if (!panel) return;
    const note = panel.note.trim() || undefined;
    if (panel.mode === 'resolve') onUpdate(conflict.id, 'resolved', note, panel.choice);
    else onUpdate(conflict.id, 'dismissed', note);
    setPanel(null);
  };

  /** Inline decision panel; `choice` names the statement that keeps standing. */
  const resolutionPanel = (conflict: ConflictRecord) => {
    if (!panel || panel.id !== conflict.id) return null;
    const isResolve = panel.mode === 'resolve';
    return (
      <div className="mt-3 rounded-lg border p-3" style={{ borderColor: 'var(--brand)', background: 'var(--brand-soft)' }}
        data-testid="conflict-decision-panel" role="group"
        aria-label={isResolve ? 'Choose which statement stands' : 'Dismiss this conflict'}>
        {isResolve ? (
          <>
            <p className="text-sm font-semibold" style={{ color: 'var(--fg)' }}>Which statement stands?</p>
            <p className="mt-1 text-[11px]" style={{ color: 'var(--fg-muted)' }}>
              The other statement is saved and removed from accepted requirements; the brief, checklist and readiness are recalculated. Reopen restores the saved statement before another decision.
            </p>
            <div className="mt-2 grid gap-2">
              {([['first', `A — “${conflict.first.text}”`], ['second', `B — “${conflict.second.text}”`], ['both', conflict.certainty === 'confirmed' ? 'Keep both (conflict remains open for clarification)' : 'Both statements stand (no requirement is removed)']] as const).map(([value, label]) => (
                <label key={value} className="flex items-start gap-2 rounded border px-2 py-1.5 text-xs"
                  style={{ borderColor: panel.choice === value ? 'var(--brand)' : 'var(--line)', background: 'var(--bg)' }}>
                  <input type="radio" name={`choice-${conflict.id}`} checked={panel.choice === value}
                    onChange={() => setPanel({ ...panel, choice: value })} className="mt-0.5" />
                  <span style={{ color: 'var(--fg)' }}>{label}</span>
                </label>
              ))}
            </div>
          </>
        ) : (
          <p className="text-sm font-semibold" style={{ color: 'var(--fg)' }}>Dismiss this conflict</p>
        )}
        <label className="mt-2 block text-[11px]" style={{ color: 'var(--fg-muted)' }}>
          {isResolve ? 'How was it resolved? (optional)' : 'Why is it dismissed? (optional)'}
          <input className="input mt-1 w-full text-sm" value={panel.note} maxLength={300}
            onChange={e => setPanel({ ...panel, note: e.target.value })}
            placeholder="e.g. Client confirmed ₹45,000 is the ceiling in the call on 18 Dec." />
        </label>
        <div className="mt-2 flex flex-wrap gap-2">
          <button className="btn btn-primary" onClick={() => applyPanel(conflict)}>
            <Check size={14} /> {isResolve ? 'Apply resolution' : 'Dismiss conflict'}
          </button>
          <button className="btn btn-ghost" onClick={() => setPanel(null)}>Cancel</button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>{project.name}</p>
          <h1>{t('nav.conflicts')}</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--fg-muted)' }}>
            {conflicts.length} detected conflict(s) · {counts.open} open · detection is deterministic and evidence-backed.
          </p>
        </div>
        <button className="btn btn-ghost" onClick={() => onNavigate('analysis')}>Back to analysis</button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ['Open', counts.open, 'var(--danger)'],
          ['Acknowledged', counts.acknowledged, 'var(--warning, var(--brand))'],
          ['Resolved', counts.resolved, 'var(--ok)'],
          ['Dismissed', counts.dismissed, 'var(--fg-muted)'],
        ].map(([label, value, color]) => (
          <div key={label as string} className="card p-3 text-center">
            <p className="text-2xl font-bold" style={{ color: color as string }}>{value as number}</p>
            <p className="text-[11px] uppercase" style={{ color: 'var(--fg-muted)' }}>{label as string}</p>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2 text-[11px]" style={{ color: 'var(--fg-muted)' }}>
        <span className="badge badge-danger">{counts.high} high severity</span>
        <span className="badge badge-brand">{counts.confirmed} confirmed</span>
        <span className="badge badge-warn">{counts.potential} potential</span>
        <span className="badge badge-neutral">{counts.needsClarification} need clarification</span>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative flex-1 min-w-[200px]">
          <span className="sr-only">Search conflicts</span>
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--fg-muted)' }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search conflicts…"
            className="input input-icon text-sm" />
        </label>
        <select value={typeFilter} onChange={e => setTypeFilter(e.target.value as typeof typeFilter)}
          className="select text-sm" aria-label="Filter by type">
          <option value="all">All types</option>
          {(['contradiction', 'numeric', 'budget', 'timeline', 'technology', 'inclusion', 'business-rule'] as const)
            .map(v => <option key={v} value={v}>{v}</option>)}
        </select>
        <select value={severityFilter} onChange={e => setSeverityFilter(e.target.value as typeof severityFilter)}
          className="select text-sm" aria-label="Filter by severity">
          <option value="all">All severities</option>
          <option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option>
        </select>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value as typeof statusFilter)}
          className="select text-sm" aria-label="Filter by status">
          <option value="all">All statuses</option>
          <option value="open">Open</option><option value="acknowledged">Acknowledged</option>
          <option value="resolved">Resolved</option><option value="dismissed">Dismissed</option>
        </select>
      </div>

      {!conflicts.length && (
        <div className="empty-state">
          <ShieldAlert className="mx-auto mb-2" size={26} style={{ color: 'var(--ok)' }} />
          <p className="font-semibold" style={{ color: 'var(--fg)' }}>No conflicts detected.</p>
          <p className="mt-1 text-sm">
            The engine reports a conflict only when two eligible statements about the same subject cannot both stand.
            Optional, proposed, deferred and differently-scoped statements are excluded by design.
          </p>
        </div>
      )}

      {conflicts.length > 0 && !visible.length && (
        <div className="empty-state">
          <Search className="mx-auto mb-2" size={24} style={{ color: 'var(--fg-muted)' }} />
          <p className="font-semibold" style={{ color: 'var(--fg)' }}>No conflicts match these filters.</p>
        </div>
      )}

      <ul className="space-y-4" aria-label="Detected conflicts">
        {visible.map(conflict => (
          <li key={conflict.id} className="card p-4 fade-in">
            <div className="flex flex-wrap items-center gap-2 text-[10px] uppercase">
              <span className="badge badge-brand">{conflict.type}</span>
              <span className={`badge ${severityTone(conflict.severity)}`}>{conflict.severity}</span>
              <span className={`badge ${certaintyTone(conflict.certainty)}`}>
                {conflict.certainty.replace(/-/g, ' ')}
              </span>
              <span className={`badge ${statusTone(conflict.status)}`}>{conflict.status}</span>
              <span className="ml-auto" style={{ color: 'var(--fg-faint)' }}>{conflict.id}</span>
            </div>

            <div className="mt-3 grid gap-3 md:grid-cols-2">
              {[conflict.first, conflict.second].map((side, idx) => (
                <div key={side.requirementId} className="rounded-lg border p-3" style={{ borderColor: 'var(--line)', background: 'var(--bg)' }}>
                  <p className="text-[10px] uppercase" style={{ color: 'var(--fg-muted)' }}>
                    {idx === 0 ? 'Statement A' : 'Statement B'} · <code>{side.requirementId}</code>
                  </p>
                  <p className="mt-1 text-sm" style={{ color: 'var(--fg)' }}>“{side.text}”</p>
                  {originalContext(conflict.id, side)}
                </div>
              ))}
            </div>

            <div className="mt-3 space-y-2 text-sm">
              <p><strong>Why it conflicts:</strong> {conflict.explanation}</p>
              <p><strong>Impact:</strong> {conflict.impact}</p>
              <p><strong>Suggested clarification:</strong> {conflict.question}</p>
            </div>

            {conflict.note && (
              <p className="mt-2 rounded border px-3 py-2 text-xs" style={{ borderColor: 'var(--line)', color: 'var(--fg-muted)' }}>
                Note: {conflict.note}
              </p>
            )}
            {conflict.history.length > 0 && (
              <ul className="mt-2 space-y-1 text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                {conflict.history.map((event, i) => (
                  <li key={i}>
                    {new Date(event.at).toLocaleString()} → <strong>{event.status}</strong>
                    {event.choice ? ` · kept ${event.choice === 'first' ? 'A' : event.choice === 'second' ? 'B' : 'both'}` : ''}
                    {event.restored ? ' · rejected statement restored' : ''}
                    {event.snapshotId
                      ? ` · v${project.snapshots?.find(snapshot => snapshot.id === event.snapshotId)?.version ?? event.snapshotId}`
                      : ''}
                    {event.note ? ` — ${event.note}` : ''}
                  </li>
                ))}
              </ul>
            )}

            {resolutionPanel(conflict)}

            <div className="mt-3 flex flex-wrap gap-2">
              {conflict.status !== 'acknowledged' && conflict.status !== 'resolved' && (
                <button className="btn btn-secondary" onClick={() => setStatus(conflict, 'acknowledged')}>
                  <Check size={14} /> Acknowledge
                </button>
              )}
              {conflict.status !== 'resolved' && (
                <button className="btn btn-primary" onClick={() => setStatus(conflict, 'resolved')}>
                  <MessageSquare size={14} /> Resolve
                </button>
              )}
              {conflict.status !== 'dismissed' && (
                <button className="btn btn-ghost" onClick={() => setStatus(conflict, 'dismissed')} style={{ color: 'var(--danger)' }}>
                  <X size={14} /> Dismiss
                </button>
              )}
              {conflict.status !== 'open' && conflict.status !== 'acknowledged' && (
                <button className="btn btn-ghost" onClick={() => onUpdate(conflict.id, 'open')}>
                  Reopen
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
