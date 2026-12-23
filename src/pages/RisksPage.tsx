import { ShieldAlert, ShieldCheck, Info } from 'lucide-react';
import type { Project } from '../types';
import { useT } from '../i18n';

const SEVERITY_TONE: Record<string, string> = {
  high: 'badge-danger', medium: 'badge-warn', low: 'badge-neutral'
};

/**
 * Risk analysis — rule-based assessments from missing/unclear information
 * plus the transparent readiness breakdown. Nothing here is predictive.
 */
export default function RisksPage({
  project, onStart
}: {
  project: Project | null; onStart: () => void;
}) {
  const t = useT();

  if (!project?.analysis) {
    return (
      <div className="space-y-4">
        <h1>{t('nav.risks')}</h1>
        <div className="empty-state">
          <ShieldAlert className="mx-auto mb-2" size={26} style={{ color: 'var(--warn)' }} />
          <p className="font-semibold" style={{ color: 'var(--fg)' }}>No analyzed project selected.</p>
          <p className="mt-1 text-sm">Risks are assessed from missing or unclear information after analysis.</p>
          <button className="btn btn-primary mt-4" onClick={onStart}>{t('action.newAnalysis')}</button>
        </div>
      </div>
    );
  }

  const analysis = project.analysis;
  const high = analysis.risks.filter(r => r.severity === 'high').length;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>{project.name}</p>
        <h1>{t('nav.risks')}</h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--fg-muted)' }}>
          Potential risks based on missing or unclear information — not confirmed outcomes.
        </p>
      </div>

      <section className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck size={18} style={{ color: 'var(--brand)' }} />
            <h2>Readiness assessment</h2>
          </div>
          <div className="text-3xl font-bold" style={{ color: 'var(--brand)' }}>
            {analysis.readiness.score}<span className="text-base">/100</span>
          </div>
        </div>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full" style={{ background: 'var(--bg-sunken)' }}>
          <div className="h-2.5 rounded-full transition-all duration-500"
            style={{ width: `${analysis.readiness.score}%`, background: 'var(--brand)' }} />
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-xs" style={{ color: 'var(--fg-muted)' }}>
          <Info size={13} /> {t('common.scoreNote')} {analysis.readiness.disclaimer}
        </p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {analysis.readiness.criteria.map(criterion => (
            <div key={criterion.name} className="rounded-lg p-3 text-xs" style={{ background: 'var(--bg-sunken)' }}>
              <div className="flex justify-between font-semibold">
                <span>{criterion.name}</span><span>{criterion.earned}/{criterion.possible}</span>
              </div>
              <p className="mt-1" style={{ color: 'var(--fg-muted)' }}>{criterion.explanation}</p>
            </div>
          ))}
        </div>
        {analysis.readiness.deductions.length > 0 && (
          <details className="mt-3 text-xs" style={{ color: 'var(--fg-muted)' }}>
            <summary className="cursor-pointer font-semibold">{analysis.readiness.deductions.length} deduction(s)</summary>
            <ul className="mt-1 list-disc space-y-1 pl-5">
              {analysis.readiness.deductions.map((deduction, i) => <li key={i}>{deduction}</li>)}
            </ul>
          </details>
        )}
      </section>

      <section className="card p-5">
        <div className="mb-3 flex items-center gap-2">
          <ShieldAlert size={18} style={{ color: 'var(--warn)' }} />
          <h2>Risk assessments</h2>
          <span className="badge badge-warn">{analysis.risks.length} total · {high} high</span>
        </div>
        {!analysis.risks.length ? (
          <div className="empty-state">
            <ShieldCheck className="mx-auto mb-2" size={24} style={{ color: 'var(--ok)' }} />
            <p className="font-semibold" style={{ color: 'var(--fg)' }}>No rule-based risks detected.</p>
            <p className="mt-1 text-sm">The tracked information fields are sufficiently covered for the supported rules.</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {analysis.risks.map(risk => (
              <li key={risk.id} className="rounded-lg border p-4" style={{ borderColor: 'var(--line)' }}>
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="text-sm">{risk.title}</strong>
                  <span className={`badge ${SEVERITY_TONE[risk.severity]}`}>{risk.severity}</span>
                </div>
                <p className="mt-1.5 text-xs" style={{ color: 'var(--fg-muted)' }}>{risk.explanation}</p>
                <p className="mt-2 text-xs"><strong>Mitigation:</strong> {risk.mitigation}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card p-5">
        <h2 className="mb-3">Open clarification questions</h2>
        <p className="mb-3 text-xs" style={{ color: 'var(--fg-muted)' }}>
          Critical questions are the fastest way to retire the risks above.
        </p>
        <ol className="space-y-2">
          {analysis.questions.filter(q => q.priority === 'critical').map((question, i) => (
            <li key={question.id} className="flex items-start gap-2 text-sm">
              <span className="badge badge-danger mt-0.5">{i + 1}</span>
              <span>{question.text}</span>
            </li>
          ))}
          {!analysis.questions.some(q => q.priority === 'critical') && (
            <li className="text-sm" style={{ color: 'var(--fg-muted)' }}>No critical questions remain.</li>
          )}
        </ol>
      </section>
    </div>
  );
}

