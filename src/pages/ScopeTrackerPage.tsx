import { useMemo, useState } from 'react';
import {
  GitBranch, History, Eye, RotateCcw, GitCompareArrows, Download,
  Check, X, ChevronDown,
} from 'lucide-react';
import type { Evidence, Project, RequirementSnapshot, ScopeChange, ScopeComparison, ScopeReviewState } from '../types';
import { useT } from '../i18n';
import { downloadText } from '../export';

/**
 * Scope Change Tracker — immutable version snapshots, comparisons with
 * stable normalized identity, qualitative impact and accept/reject review.
 * Restore creates a NEW version; nothing in history is ever deleted.
 */
export default function ScopeTrackerPage({
  project, onRestore, onRecompare, onReviewChange, onNavigate, onNotice, onPublishDraft, onDiscardDraft,
  onApproveAllAndPublish,
}: {
  project: Project | null;
  onRestore: (snapshotId: string) => void;
  /** Promote the reviewed draft into the accepted state (approved changes only). */
  onPublishDraft: () => void;
  /** Explicit bulk approval: mark every undecided change accepted, then publish. */
  onApproveAllAndPublish: () => void;
  /** Throw the draft away; the accepted state must not move. */
  onDiscardDraft: () => void;
  onRecompare: (fromId: string, toId: string, mode: 'follow-up' | 'full-revision') => void;
  onReviewChange: (changeId: string, review: ScopeReviewState, note?: string) => void;
  onNavigate: (p: 'overview' | 'analysis' | 'brief' | 'deliverables' | 'questions' | 'risks' | 'workspace' | 'settings' | 'conflicts' | 'scope') => void;
  onNotice: (message: string) => void;
}) {
  const t = useT();
  const snapshots = useMemo(() => project?.snapshots ?? [], [project]);
  const comparisons = useMemo(() => project?.comparisons ?? [], [project]);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [fromId, setFromId] = useState<string>('');
  const [toId, setToId] = useState<string>('');
  const [mode, setMode] = useState<'follow-up' | 'full-revision'>('follow-up');
  const [kindFilter, setKindFilter] = useState<'all' | ScopeChange['kind']>('all');
  const [contextOpen, setContextOpen] = useState<Record<string, boolean>>({});

  if (!project) {
    return (
      <div className="space-y-4">
        <h1>{t('nav.scope')}</h1>
        <div className="empty-state">
          <GitBranch className="mx-auto mb-2" size={26} style={{ color: 'var(--brand)' }} />
          <p className="font-semibold" style={{ color: 'var(--fg)' }}>No project selected.</p>
          <button className="btn btn-primary mt-4" onClick={() => onNavigate('analysis')}>{t('action.newAnalysis')}</button>
        </div>
      </div>
    );
  }

  const ordered = [...snapshots].sort((a, b) => b.version - a.version);
  const defaultFrom = ordered[1]?.id ?? ordered[0]?.id ?? '';
  const defaultTo = ordered[0]?.id ?? '';
  const effectiveFrom = fromId || defaultFrom;
  const effectiveTo = toId || defaultTo;

  const draft = project.draft;
  const draftComparison = draft ? comparisons.find(c => c.id === draft.comparisonId) : undefined;
  const activeComparison: ScopeComparison | undefined = draftComparison ?? comparisons.find(
    c => c.fromSnapshotId === effectiveFrom && c.toSnapshotId === effectiveTo && c.mode === mode,
  );
  const preview: RequirementSnapshot | undefined =
    snapshots.find(s => s.id === previewId) ?? undefined;

  const changes = activeComparison?.changes.filter(c => kindFilter === 'all' || c.kind === kindFilter) ?? [];

  const kindTone = (kind: ScopeChange['kind']) =>
    kind === 'removed' ? 'badge-danger' : kind === 'added' ? 'badge-ok'
      : kind === 'modified' ? 'badge-warn' : kind === 'needs-review' ? 'badge-danger' : 'badge-neutral';
  const statusTone = (s: RequirementSnapshot['changeStatus']) =>
    s === 'initial' ? 'badge-brand' : s === 'restored' ? 'badge-warn' : s === 'draft' ? 'badge-danger' : 'badge-neutral';

  const restore = (snapshot: RequirementSnapshot) => {
    if (!window.confirm(`Restore the accepted state of v${snapshot.version} as a NEW version? Current state stays in history.`)) return;
    onRestore(snapshot.id);
  };

  const runCompare = () => {
    if (!effectiveFrom || !effectiveTo) {
      onNotice('Select two versions to compare.');
      return;
    }
    if (effectiveFrom === effectiveTo) {
      onNotice('Pick two different versions.');
      return;
    }
    onRecompare(effectiveFrom, effectiveTo, mode);
  };

  const exportReport = () => {
    if (!activeComparison) return;
    const from = snapshots.find(s => s.id === activeComparison.fromSnapshotId);
    const to = snapshots.find(s => s.id === activeComparison.toSnapshotId);
    const lines: string[] = [
      `# Scope change report — ${project.name}`,
      '',
      `Compared v${activeComparison.fromVersion} → v${activeComparison.toVersion} (${activeComparison.mode} mode)`,
      `From: ${new Date(activeComparison.createdAt).toLocaleString()}`,
      '',
      `Counts: +${activeComparison.counts.added} added · -${activeComparison.counts.removed} removed · ~${activeComparison.counts.modified} modified · ${activeComparison.counts.unchanged} unchanged · ${activeComparison.counts.needsReview} need review`,
      '',
      `Raw text v${activeComparison.fromVersion}: ${from?.rawText ?? ''}`,
      `Raw text v${activeComparison.toVersion}: ${to?.rawText ?? ''}`,
      '',
    ];
    for (const c of activeComparison.changes) {
      lines.push(`## [${c.kind}] ${c.category} — ${c.stableKey}`);
      if (c.before) lines.push(`- Before: ${c.before.text}`);
      if (c.after) lines.push(`- After: ${c.after.text}`);
      lines.push(`- Explanation: ${c.explanation}`);
      lines.push(`- Impact — scope: ${c.impact.scope} | schedule: ${c.impact.schedule} | cost: ${c.impact.cost}`);
      lines.push(`- Review: ${c.review}${c.note ? ` (${c.note})` : ''}`);
      if (c.before?.evidence) lines.push(`- Evidence (before): “${c.before.evidence.quote}” [${c.before.evidence.sourceRef} ${c.before.evidence.start}-${c.before.evidence.end}]`);
      if (c.after?.evidence) lines.push(`- Evidence (after): “${c.after.evidence.quote}” [${c.after.evidence.sourceRef} ${c.after.evidence.start}-${c.after.evidence.end}]`);
      lines.push('');
    }
    downloadText(`scope-change-report-${project.name.replace(/[^\w-]+/g, '-').toLowerCase()}.md`, lines.join('\n'));
    onNotice('Scope change report downloaded.');
  };

  const evidenceSlice = (rawText: string | undefined, evidence: Evidence | undefined, key: string) => {
    const open = contextOpen[key];
    const text = evidence?.sourceText ?? rawText;
    const valid = evidence && text && text.slice(evidence.start, evidence.end) === evidence.quote;
    return (
      <div className="mt-1">
        {evidence && (
          <button className="inline-flex items-center gap-1 text-[11px] font-semibold" style={{ color: 'var(--brand)' }}
            onClick={() => setContextOpen(prev => ({ ...prev, [key]: !open }))}
            aria-expanded={Boolean(open)}>
            <ChevronDown size={12} className={open ? 'rotate-180 transition-transform' : 'transition-transform'} />
            Original context
          </button>
        )}
        {open && evidence && (
          <p className="mt-1 rounded border p-2 text-xs" style={{ borderColor: 'var(--line)', background: 'var(--bg)', color: 'var(--fg)' }}>
            {valid && rawText ? (
              <>
                …{rawText.slice(Math.max(0, evidence.start - 50), evidence.start)}
                <mark style={{ background: 'var(--brand-soft)', color: 'var(--brand)' }}>{evidence.quote}</mark>
                {rawText.slice(evidence.end, evidence.end + 50)}…
              </>
            ) : (
              <>Exact quote: “{evidence.quote}” (source {evidence.sourceRef}).</>
            )}
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>{project.name}</p>
          <h1>{t('nav.scope')}</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--fg-muted)' }}>
            {snapshots.length} version(s) · {comparisons.length} comparison(s) · history is append-only.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-secondary" onClick={() => { onNavigate('analysis'); onNotice('Edit the request and run Analyze — the revision is analysed as a draft you review before publishing.'); }}>
            Submit revision
          </button>
          <button className="btn btn-ghost" onClick={exportReport} disabled={!activeComparison}>
            <Download size={15} /> Export report
          </button>
        </div>
      </div>

      {/* Unpublished revision — the accepted state has NOT moved. */}
      {draft && draftComparison && (
        <section className="card p-4" style={{ borderColor: 'var(--brand)' }} aria-label="Unpublished revision"
          data-testid="draft-banner">
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge badge-warn">draft</span>
            <h2 className="text-sm font-semibold">Revision awaiting your approval</h2>
            <span className="ml-auto text-[11px]" style={{ color: 'var(--fg-muted)' }}>
              analysed {new Date(draft.createdAt).toLocaleString()}
            </span>
          </div>
          <p className="mt-2 text-sm" style={{ color: 'var(--fg-muted)' }}>
            Nothing in the brief, checklist, risks or readiness has changed yet. Accept the changes you want,
            then publish — or discard the draft and keep the accepted project exactly as it is.
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
            <span className="badge badge-ok">+{draftComparison.counts.added} added</span>
            <span className="badge badge-danger">−{draftComparison.counts.removed} removed</span>
            <span className="badge badge-warn">~{draftComparison.counts.modified} modified</span>
            <span className="badge badge-neutral">
              {draftComparison.changes.filter(c => c.review === 'accepted').length} accepted ·{' '}
              {draftComparison.changes.filter(c => c.review === 'rejected').length} rejected ·{' '}
              {draftComparison.changes.filter(c => c.review === 'proposed').length} undecided
            </span>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn btn-primary" data-testid="publish-approved" onClick={onPublishDraft}>
              <Check size={14} /> Publish approved changes
            </button>
            <button className="btn btn-secondary" data-testid="publish-all" onClick={() => {
              const pending = draftComparison.changes.filter(c => c.review === 'proposed').length;
              const message = pending
                ? `Approve all ${pending} undecided change(s) AND publish them into the accepted brief? Rejected changes stay out.`
                : 'Publish the reviewed revision into the accepted brief?';
              if (window.confirm(message)) onApproveAllAndPublish();
            }}>
              Approve all &amp; publish
            </button>
            <button className="btn btn-ghost" style={{ color: 'var(--danger)' }} onClick={() => {
              if (window.confirm('Discard the draft? The accepted requirements, brief, checklist and readiness stay unchanged.')) onDiscardDraft();
            }}>
              <X size={14} /> Discard draft
            </button>
          </div>
        </section>
      )}

      {/* Version history */}
      <section className="card p-4" aria-label="Version history">
        <h2 className="flex items-center gap-2 text-sm font-semibold"><History size={15} /> Version history</h2>
        {!ordered.length && (
          <p className="mt-2 text-sm" style={{ color: 'var(--fg-muted)' }}>
            No snapshots yet — run an analysis to create the first accepted version.
          </p>
        )}
        <ol className="mt-3 space-y-3">
          {ordered.map(snapshot => (
            <li key={snapshot.id} className="rounded-lg border p-3" style={{ borderColor: 'var(--line)' }}>
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="badge badge-brand">v{snapshot.version}</span>
                <span className={`badge ${statusTone(snapshot.changeStatus)}`}>{snapshot.changeStatus}</span>
                {snapshot.label && <span className="badge badge-neutral">{snapshot.label}</span>}
                <span style={{ color: 'var(--fg-muted)' }}>
                  {new Date(snapshot.createdAt).toLocaleString()} · {snapshot.requirements.length} requirement(s) · readiness {snapshot.readinessScore}
                </span>
                <span className="ml-auto flex gap-2">
                  <button className="btn btn-ghost" onClick={() => setPreviewId(previewId === snapshot.id ? null : snapshot.id)}>
                    <Eye size={13} /> Preview
                  </button>
                  <button className="btn btn-ghost" onClick={() => restore(snapshot)} style={{ color: 'var(--brand)' }}>
                    <RotateCcw size={13} /> Restore as new version
                  </button>
                </span>
              </div>
              <p className="mt-2 line-clamp-2 text-xs" style={{ color: 'var(--fg-muted)' }}>{snapshot.rawText}</p>
              {previewId === snapshot.id && (
                <div className="mt-3 rounded border p-3 text-xs fade-in" style={{ borderColor: 'var(--line)', background: 'var(--bg)' }}>
                  <p className="font-semibold">Read-only preview of v{snapshot.version}</p>
                  <p className="mt-1 whitespace-pre-wrap" style={{ color: 'var(--fg)' }}>{snapshot.rawText}</p>
                  <p className="mt-2" style={{ color: 'var(--fg-muted)' }}>
                    Brief: {snapshot.brief ? snapshot.brief.title : 'none at this version'} ·
                    {' '}{snapshot.requirements.length} requirements
                  </p>
                  <ul className="mt-1 list-inside list-disc">
                    {snapshot.requirements.slice(0, 8).map(r => <li key={r.id}>{r.text}</li>)}
                    {snapshot.requirements.length > 8 && <li>…and {snapshot.requirements.length - 8} more</li>}
                  </ul>
                </div>
              )}
            </li>
          ))}
        </ol>
      </section>

      {/* Comparison */}
      <section className="card p-4" aria-label="Compare versions">
        <h2 className="flex items-center gap-2 text-sm font-semibold"><GitCompareArrows size={15} /> Compare versions</h2>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <label className="text-xs">
            <span style={{ color: 'var(--fg-muted)' }}>From</span>
            <select className="select mt-1 text-sm" value={effectiveFrom} onChange={e => setFromId(e.target.value)}>
              {ordered.map(s => <option key={s.id} value={s.id}>v{s.version}</option>)}
            </select>
          </label>
          <label className="text-xs">
            <span style={{ color: 'var(--fg-muted)' }}>To</span>
            <select className="select mt-1 text-sm" value={effectiveTo} onChange={e => setToId(e.target.value)}>
              {ordered.map(s => <option key={s.id} value={s.id}>v{s.version}</option>)}
            </select>
          </label>
          <fieldset className="flex gap-2 text-xs">
            <legend className="mb-1" style={{ color: 'var(--fg-muted)' }}>Mode</legend>
            {([['follow-up', 'Follow-up (unmentioned items stay)'], ['full-revision', 'Full revision (omissions = removals)']] as const)
              .map(([value, label]) => (
                <button key={value} type="button" onClick={() => setMode(value)}
                  className="chip border" aria-pressed={mode === value}
                  style={mode === value
                    ? { background: 'var(--brand-soft)', color: 'var(--brand)', borderColor: 'var(--brand)' }
                    : { borderColor: 'var(--line)' }}>
                  {label}
                </button>
              ))}
          </fieldset>
          <button className="btn btn-primary" onClick={runCompare}>Compare</button>
        </div>

        {!activeComparison && (
          <p className="mt-3 text-sm" style={{ color: 'var(--fg-muted)' }}>
            No stored comparison for this selection yet — press Compare to run it.
          </p>
        )}

        {activeComparison && (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap gap-2 text-[11px]">
              <span className="badge badge-ok">+{activeComparison.counts.added} added</span>
              <span className="badge badge-danger">−{activeComparison.counts.removed} removed</span>
              <span className="badge badge-warn">~{activeComparison.counts.modified} modified</span>
              <span className="badge badge-neutral">{activeComparison.counts.unchanged} unchanged</span>
              {activeComparison.counts.needsReview > 0 && (
                <span className="badge badge-danger">{activeComparison.counts.needsReview} need review</span>
              )}
            </div>

            <div className="flex flex-wrap gap-1" role="group" aria-label="Filter changes by kind">
              {(['all', 'added', 'removed', 'modified', 'unchanged', 'needs-review'] as const).map(kind => (
                <button key={kind} onClick={() => setKindFilter(kind)} aria-pressed={kindFilter === kind}
                  className="chip border-0 text-[11px]"
                  style={kindFilter === kind ? { background: 'var(--brand-soft)', color: 'var(--brand)' } : undefined}>
                  {kind}
                </button>
              ))}
            </div>

            <ul className="space-y-3">
              {changes.map(change => (
                <li key={change.id} className="rounded-lg border p-3 fade-in" style={{ borderColor: 'var(--line)' }}>
                  <div className="flex flex-wrap items-center gap-2 text-[10px] uppercase">
                    <span className={`badge ${kindTone(change.kind)}`}>{change.kind}</span>
                    <span className="badge badge-neutral">{change.category}</span>
                    <span className={`badge ${change.review === 'accepted' ? 'badge-ok' : change.review === 'rejected' ? 'badge-danger' : 'badge-warn'}`}>
                      {change.review}
                    </span>
                    {/* Stable identity in a readable form: category + short hash,
                        not the raw pipe-separated key. */}
                    <code className="ml-auto text-[10px]" style={{ color: 'var(--fg-faint)' }}
                      title={`stable key: ${change.stableKey}`}>
                      {change.category} · {change.stableKey.replace(/\|/g, '').slice(0, 8)}
                    </code>
                  </div>

                  <div className="mt-2 grid gap-2 md:grid-cols-2">
                    <div className="rounded border p-2 text-xs" style={{ borderColor: 'var(--line)' }}>
                      <p className="uppercase" style={{ color: 'var(--fg-muted)' }}>Before</p>
                      <p className="mt-1">{change.before?.text ?? '—'}</p>
                      {change.before && evidenceSlice(
                        snapshots.find(s => s.version === activeComparison.fromVersion)?.rawText,
                        change.before.evidence, `${change.id}:before`,
                      )}
                    </div>
                    <div className="rounded border p-2 text-xs" style={{ borderColor: 'var(--line)' }}>
                      <p className="uppercase" style={{ color: 'var(--fg-muted)' }}>After</p>
                      <p className="mt-1">{change.after?.text ?? '—'}</p>
                      {change.after && evidenceSlice(
                        snapshots.find(s => s.version === activeComparison.toVersion)?.rawText,
                        change.after.evidence, `${change.id}:after`,
                      )}
                    </div>
                  </div>

                  <p className="mt-2 text-sm">{change.explanation}</p>
                  <div className="mt-1 grid gap-1 text-[11px] sm:grid-cols-3" style={{ color: 'var(--fg-muted)' }}>
                    <span><strong style={{ color: 'var(--fg)' }}>Scope:</strong> {change.impact.scope}</span>
                    <span><strong style={{ color: 'var(--fg)' }}>Schedule:</strong> {change.impact.schedule}</span>
                    <span><strong style={{ color: 'var(--fg)' }}>Cost:</strong> {change.impact.cost}</span>
                  </div>

                  {change.note && (
                    <p className="mt-1 text-[11px]" style={{ color: 'var(--fg-muted)' }}>Note: {change.note}</p>
                  )}

                  {change.review === 'proposed' ? (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <button className="btn btn-secondary" onClick={() => onReviewChange(change.id, 'accepted')}
                        title="Applies the change to the accepted requirements and recalculates readiness.">
                        <Check size={13} /> Accept &amp; apply to requirements
                      </button>
                      <button className="btn btn-ghost" onClick={() => onReviewChange(change.id, 'rejected')} style={{ color: 'var(--danger)' }}>
                        <X size={13} /> Reject
                      </button>
                      <span className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                        Accepting applies this change to the accepted requirements; rejecting only records the decision.
                      </span>
                    </div>
                  ) : (
                    <div className="mt-2">
                      <button className="btn btn-ghost" onClick={() => onReviewChange(change.id, 'proposed')}>
                        Reset review
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {!changes.length && (
              <p className="text-sm" style={{ color: 'var(--fg-muted)' }}>No changes match this filter.</p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
