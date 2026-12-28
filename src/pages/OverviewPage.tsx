import { useMemo, useState } from 'react';
import { ArrowRight, Check, FileText, ShieldCheck, Sparkles, Plus, FolderKanban, ScanText } from 'lucide-react';
import type { PageName, Project } from '../types';
import { SAMPLE_REQUESTS } from '../templates/samples';
import { requirementDisposition } from '../engine/classification';
import { DonutChart, HBarChart, StackedBar, StatTile } from '../components/charts/Charts';
import { useI18n, useT } from '../i18n';
import type { LocaleCode } from '../i18n';
import { VoiceInput } from '../components/voice/VoiceInput';

const CATEGORY_COLORS: Record<string, string> = {
  objective: '#3657c8', features: '#0e7a59', pages: '#7c3aed', functional: '#0891b2',
  nonfunctional: '#9a6700', technology: '#be185d', platform: '#4f46e5', budget: '#b45309',
  timeline: '#c22f3e', audience: '#0d9488', deliverables: '#6d28d9', design: '#db2777',
  content: '#65a30d', integrations: '#0369a1', constraints: '#64748b', acceptance: '#15803d',
  commercial: '#a16207', responsibility: '#9333ea'
};

/**
 * Overview dashboard — every number is computed from locally saved projects.
 * Nothing here is generated for decoration.
 */
export default function OverviewPage({
  projects, onNavigate, onStart
}: {
  projects: Project[]; onNavigate: (p: PageName) => void; onStart: (text: string) => void;
}) {
  const t = useT();
  const { locale, inputLocale } = useI18n();
  const [sample, setSample] = useState(0);
  const [text, setText] = useState(SAMPLE_REQUESTS[0]?.text ?? '');
  const choose = (index: number) => { setSample(index); setText(SAMPLE_REQUESTS[index].text); };

  const analyzed = useMemo(() => projects.filter(p => p.analysis), [projects]);

  const stats = useMemo(() => {
    let requirements = 0;
    let confirmed = 0;
    let unresolved = 0;
    let criticalQuestions = 0;
    let risks = 0;
    const byCategory = new Map<string, number>();
    for (const project of analyzed) {
      const analysis = project.analysis!;
      for (const r of analysis.requirements) {
        if (r.source !== 'client') continue;
        requirements += 1;
        const disposition = requirementDisposition(r);
        if (disposition === 'mandatory') confirmed += 1;
        if (disposition === 'undecided' || disposition === 'deferred' || disposition === 'proposed' || disposition === 'conditional') unresolved += 1;
        byCategory.set(r.category, (byCategory.get(r.category) ?? 0) + 1);
      }
      criticalQuestions += analysis.questions.filter(q => q.priority === 'critical').length;
      risks += analysis.risks.length;
    }
    const topCategories = [...byCategory.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 7)
      .map(([label, value]) => ({ label: t(`category.${label}`), value, color: CATEGORY_COLORS[label] ?? '#64748b' }));
    return { requirements, confirmed, unresolved, criticalQuestions, risks, topCategories };
  }, [analyzed, t]);

  const recent = useMemo(
    () => [...projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5),
    [projects]
  );

  const readinessRows = useMemo(() => analyzed
    .slice()
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 6)
    .map(p => ({ label: p.name, value: p.analysis!.readiness.score })), [analyzed]);

  return (
    <div className="space-y-6">
      {/* ── Hero with sample launcher ─────────────────────────────── */}
      <section className="card grid gap-6 p-5 lg:grid-cols-[1.15fr_.85fr] lg:p-8">
        <div className="flex flex-col justify-center">
          <div className="mb-3 inline-flex w-fit items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold"
            style={{ background: 'var(--brand-soft)', color: 'var(--brand)' }}>
            <Sparkles size={14} /> Deterministic analysis. Traceable evidence.
          </div>
          <h1 className="max-w-2xl text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
            {t('overview.hero.title')} <span style={{ color: 'var(--brand)' }}>{t('overview.hero.subtitle')}</span>
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6" style={{ color: 'var(--fg-muted)' }}>
            BriefReady separates what a client actually said from what is unclear or missing — so you can ask better questions before work begins.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button onClick={() => onStart(text)} className="btn btn-primary px-5 py-3">
              {t('action.startAnalysis')} <ArrowRight size={16} />
            </button>
            <span className="text-xs" style={{ color: 'var(--fg-muted)' }}>No account. No paid API. Local-first.</span>
          </div>
          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs" style={{ color: 'var(--fg-muted)' }}>
            {['Exact evidence', 'Editable brief', 'Private local storage'].map(x => (
              <span key={x} className="inline-flex items-center gap-1.5"><Check size={14} style={{ color: 'var(--ok)' }} />{x}</span>
            ))}
          </div>
        </div>
        <div className="rounded-xl p-4" style={{ background: 'var(--bg-sunken)' }}>
          <div className="mb-3 flex items-center justify-between gap-3">
            <label htmlFor="home-request" className="text-sm font-semibold">Client request</label>
            <select aria-label={t('overview.sample')} value={sample} onChange={e => choose(Number(e.target.value))}
              className="select max-w-[190px] text-xs">
              {SAMPLE_REQUESTS.map((s, i) => <option key={s.title} value={i}>{s.title}</option>)}
            </select>
          </div>
          <textarea id="home-request" value={text} onChange={e => setText(e.target.value)} rows={9} maxLength={50000}
            placeholder="Paste a client request here, or dictate it…" className="input resize-y leading-6" />
          {/* §5: microphone access on the landing page, not only inside the studio. */}
          <VoiceInput value={text} onChange={next => setText(next)} locale={locale as LocaleCode}
            preferredLocale={inputLocale === 'auto' ? undefined : inputLocale as LocaleCode} />
          <div className="mt-2 flex justify-between text-[11px]" style={{ color: 'var(--fg-muted)' }}>
            <span>{text.length.toLocaleString()} characters</span>
            <span>{text.trim() ? text.trim().split(/\s+/u).length : 0} words</span>
          </div>
        </div>
      </section>

      {/* ── Quick actions ─────────────────────────────────────────── */}
      <section aria-label={t('overview.quickActions')}>
        <h2 className="mb-3">{t('overview.quickActions')}</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <button onClick={() => onStart('')} className="card flex items-center gap-3 p-4 text-left transition-shadow hover:shadow-lg">
            <span className="grid h-9 w-9 place-items-center rounded-lg text-white" style={{ background: 'var(--brand)' }}><Plus size={17} /></span>
            <span><strong className="block text-sm">{t('action.newAnalysis')}</strong>
              <span className="text-xs" style={{ color: 'var(--fg-muted)' }}>Paste a fresh client message</span></span>
          </button>
          <button onClick={() => onNavigate('workspace')} className="card flex items-center gap-3 p-4 text-left transition-shadow hover:shadow-lg">
            <span className="grid h-9 w-9 place-items-center rounded-lg" style={{ background: 'var(--ok-soft)', color: 'var(--ok)' }}><FolderKanban size={17} /></span>
            <span><strong className="block text-sm">{t('nav.projects')}</strong>
              <span className="text-xs" style={{ color: 'var(--fg-muted)' }}>{projects.length} saved locally</span></span>
          </button>
          <button onClick={() => onNavigate('analysis')} className="card flex items-center gap-3 p-4 text-left transition-shadow hover:shadow-lg">
            <span className="grid h-9 w-9 place-items-center rounded-lg" style={{ background: 'var(--warn-soft)', color: 'var(--warn)' }}><ScanText size={17} /></span>
            <span><strong className="block text-sm">{t('nav.analysis')}</strong>
              <span className="text-xs" style={{ color: 'var(--fg-muted)' }}>Open the three-panel studio</span></span>
          </button>
        </div>
      </section>

      {/* ── Real metrics ──────────────────────────────────────────── */}
      {!analyzed.length ? (
        <div className="empty-state">
          <Sparkles className="mx-auto mb-2" size={26} style={{ color: 'var(--brand)' }} />
          <p className="font-semibold" style={{ color: 'var(--fg)' }}>{t('overview.noProjects')}</p>
          <p className="mt-1 text-sm">Your dashboard fills in as soon as you analyze a request — every chart reads real saved data.</p>
        </div>
      ) : (
        <>
          <section aria-label="Project metrics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatTile label={t('overview.stats.requirements')} value={stats.requirements} hint={`across ${analyzed.length} analyzed project(s)`} icon={<FileText size={16} />} />
            <StatTile label={t('overview.stats.confirmed')} value={stats.confirmed} tone="ok" hint="evidence-backed, mandatory" icon={<ShieldCheck size={16} />} />
            <StatTile label={t('overview.stats.unresolved')} value={stats.unresolved} tone="warn" hint="undecided · deferred · conditional" icon={<Sparkles size={16} />} />
            <StatTile label={t('overview.stats.questions')} value={stats.criticalQuestions} tone="danger" hint={`${stats.risks} risk assessment(s)`} icon={<ScanText size={16} />} />
          </section>

          <section className="grid gap-4 lg:grid-cols-2">
            <div className="card p-5">
              <h2 className="mb-4">Requirement categories</h2>
              <DonutChart slices={stats.topCategories} centerValue={String(stats.requirements)} centerLabel="requirements" />
            </div>
            <div className="card p-5">
              <h2 className="mb-4">Confirmed vs. unresolved</h2>
              <StackedBar totalLabel="requirements"
                segments={[
                  { label: 'Confirmed (mandatory)', value: stats.confirmed, color: 'var(--ok)' },
                  { label: 'Unresolved', value: stats.unresolved, color: 'var(--warn)' },
                  { label: 'Other', value: Math.max(0, stats.requirements - stats.confirmed - stats.unresolved), color: 'var(--line-strong)' }
                ]} />
              <div className="mt-5">
                <h3 className="mb-2 text-xs font-bold uppercase" style={{ color: 'var(--fg-faint)' }}>Readiness by project</h3>
                <HBarChart rows={readinessRows} max={100} format={v => `${v}/100`} />
                <p className="mt-2 text-[11px]" style={{ color: 'var(--fg-faint)' }}>{t('common.scoreNote')}</p>
              </div>
            </div>
          </section>

          <section className="grid gap-4 lg:grid-cols-2">
            <div className="card p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2>{t('overview.recent')}</h2>
                <button className="text-xs font-semibold" style={{ color: 'var(--brand)' }} onClick={() => onNavigate('workspace')}>
                  {t('nav.projects')} →
                </button>
              </div>
              <ul className="space-y-2">
                {recent.map(project => (
                  <li key={project.id}>
                    <button className="flex w-full items-center gap-3 rounded-lg border p-3 text-left text-sm transition-colors hover:border-current"
                      style={{ borderColor: 'var(--line)' }}
                      onClick={() => onNavigate(project.analysis ? 'brief' : 'analysis')}>
                      <FolderKanban size={15} style={{ color: 'var(--fg-muted)' }} />
                      <span className="min-w-0 flex-1">
                        <strong className="block truncate">{project.name}</strong>
                        <span className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                          {project.analysis ? `${project.analysis.requirements.length} requirements · readiness ${project.analysis.readiness.score}/100` : 'Not analyzed yet'}
                        </span>
                      </span>
                      <ArrowRight size={14} style={{ color: 'var(--fg-faint)' }} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <div className="card p-5">
              <h2 className="mb-3">{t('overview.activity')}</h2>
              {recent.length ? (
                <ol className="space-y-2 text-sm">
                  {recent.map(project => (
                    <li key={project.id} className="flex items-start gap-2.5">
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: 'var(--brand)' }} aria-hidden="true" />
                      <span>
                        <strong>{project.name}</strong>{' '}
                        <span style={{ color: 'var(--fg-muted)' }}>
                          {project.analysis ? 'analyzed' : 'created'} · {new Date(project.updatedAt).toLocaleString()}
                        </span>
                      </span>
                    </li>
                  ))}
                </ol>
              ) : <p className="text-sm" style={{ color: 'var(--fg-muted)' }}>No activity yet.</p>}
            </div>
          </section>
        </>
      )}

      {/* ── How it works ──────────────────────────────────────────── */}
      <section className="grid gap-4 md:grid-cols-3">
        {[
          { icon: FileText, title: '1. Preserve the request', body: 'The original client message stays visible beside extracted requirements.' },
          { icon: ShieldCheck, title: '2. Separate certainty', body: 'Evidence-backed facts, unclear wording, missing information, and suggestions stay distinct.' },
          { icon: Sparkles, title: '3. Leave with a plan', body: 'Create an editable brief, clarification questionnaire, and practical checklist.' }
        ].map(({ icon: Icon, title, body }) => (
          <article key={title} className="card p-5">
            <Icon size={20} style={{ color: 'var(--brand)' }} />
            <h2 className="mt-3 font-semibold">{title}</h2>
            <p className="mt-1.5 text-sm leading-6" style={{ color: 'var(--fg-muted)' }}>{body}</p>
          </article>
        ))}
      </section>
    </div>
  );
}
