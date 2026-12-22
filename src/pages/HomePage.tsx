import { useState } from 'react';
import { ArrowRight, Check, FileText, ShieldCheck, Sparkles } from 'lucide-react';
import { SAMPLE_REQUESTS } from '../templates/samples';

export default function HomePage({ onStart }: { onStart: (text: string) => void }) {
  const [text, setText] = useState('');
  const [sample, setSample] = useState(0);
  const choose = (index: number) => { setSample(index); setText(SAMPLE_REQUESTS[index].text); };
  return (
    <div className="space-y-8">
      <section className="grid gap-8 rounded-3xl border border-line bg-white p-6 shadow-card dark:border-slate-700 dark:bg-[#172230] lg:grid-cols-[1.15fr_.85fr] lg:p-10">
        <div className="flex flex-col justify-center">
          <div className="mb-4 inline-flex w-fit items-center gap-2 rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-brand dark:bg-slate-800 dark:text-blue-300"><Sparkles size={14} /> Deterministic analysis. Traceable evidence.</div>
          <h1 className="max-w-2xl text-4xl font-bold leading-tight tracking-tight sm:text-5xl">Turn vague requests into <span className="text-brand dark:text-blue-300">clear project briefs.</span></h1>
          <p className="mt-4 max-w-xl text-base leading-7 text-muted dark:text-slate-300">BriefReady separates what a client actually said from what is unclear or missing—so you can ask better questions before work begins.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button onClick={() => onStart(text)} className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 font-semibold text-white hover:bg-brand-dark">Start analysis <ArrowRight size={17} /></button>
            <span className="self-center text-sm text-muted dark:text-slate-400">No account. No paid API. Local-first.</span>
          </div>
          <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600 dark:text-slate-300">
            {['Exact evidence', 'Editable brief', 'Private local storage'].map(x => <span key={x} className="inline-flex items-center gap-1.5"><Check size={15} className="text-emerald-700" />{x}</span>)}
          </div>
        </div>
        <div className="rounded-2xl bg-slate-50 p-4 dark:bg-[#111b28] sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <label htmlFor="home-request" className="font-semibold">Try a sample request</label>
            <select aria-label="Choose sample request" value={sample} onChange={e => choose(Number(e.target.value))} className="max-w-48 rounded-lg border border-line bg-white px-2 py-1.5 text-xs dark:border-slate-600 dark:bg-[#172230]">
              {SAMPLE_REQUESTS.map((s, i) => <option key={s.title} value={i}>{s.title}</option>)}
            </select>
          </div>
          <textarea id="home-request" value={text} onChange={e => setText(e.target.value)} rows={10} maxLength={50000}
            placeholder="Paste a client request here…" className="w-full resize-y rounded-xl border border-line bg-white p-4 text-sm leading-6 dark:border-slate-600 dark:bg-[#172230]" />
          <div className="mt-2 flex justify-between text-xs text-muted dark:text-slate-400"><span>{text.length.toLocaleString()} characters</span><span>{text.trim() ? text.trim().split(/\s+/).length : 0} words</span></div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {[
          { icon: FileText, title: '1. Preserve the request', body: 'The original client message stays visible beside extracted requirements.' },
          { icon: ShieldCheck, title: '2. Separate certainty', body: 'Evidence-backed facts, unclear wording, missing information, and suggestions stay distinct.' },
          { icon: Sparkles, title: '3. Leave with a plan', body: 'Create an editable brief, clarification questionnaire, and practical checklist.' }
        ].map(({ icon: Icon, title, body }) => <article key={title} className="surface rounded-2xl border border-line bg-white p-5 shadow-card dark:border-slate-700 dark:bg-[#172230]">
          <Icon className="mb-3 text-brand dark:text-blue-300" size={21} /><h2 className="font-semibold">{title}</h2><p className="mt-2 text-sm leading-6 text-muted dark:text-slate-300">{body}</p>
        </article>)}
      </section>

      <section className="surface rounded-2xl border border-line bg-white p-5 dark:border-slate-700 dark:bg-[#172230]">
        <h2 className="text-lg font-semibold">Built for realistic project requests</h2>
        <p className="mt-1 text-sm text-muted dark:text-slate-300">Examples are analyzed by the same deterministic rules as your own message; their analysis is not hardcoded.</p>
        <div className="mt-4 flex flex-wrap gap-2">{SAMPLE_REQUESTS.map((s, i) => <button key={s.title} onClick={() => choose(i)} className="rounded-full border border-line px-3 py-1.5 text-xs hover:border-brand hover:text-brand dark:border-slate-600 dark:hover:text-blue-300">{s.title} · {s.completeness}</button>)}</div>
      </section>
    </div>
  );
}
