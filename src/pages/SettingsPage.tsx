import { useRef } from 'react';
import { Download, Moon, Sun, Upload } from 'lucide-react';
import type { Project } from '../types';
import { downloadText } from '../export';
import { parseProjectImport } from '../storage/projectStore';

export default function SettingsPage({
  theme, onTheme, projects, onImport, onClear, onNotice
}: {
  theme: 'light'|'dark'; onTheme: (t: 'light'|'dark') => void;
  projects: Project[]; onImport: (p: Project[]) => void; onClear: () => void; onNotice: (s: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const exportAll = () => {
    downloadText('briefready-projects-backup.json', JSON.stringify(projects, null, 2), 'application/json;charset=utf-8');
    onNotice('Local project backup downloaded.');
  };
  const importFile = async (file?: File) => {
    if (!file) return;
    try {
      const data = parseProjectImport(await file.text());
      onImport(data);
      onNotice(`Imported ${data.length} project(s). Review the projects before sharing them.`);
    } catch (error) {
      onNotice(error instanceof Error ? error.message : 'Import failed.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };
  return <div className="mx-auto max-w-4xl space-y-5">
    <div><p className="text-sm text-muted dark:text-slate-400">Preferences, privacy, and documentation</p><h1 className="text-3xl font-bold">Settings & help</h1></div>
    <section className="surface rounded-2xl border border-line bg-white p-5 shadow-card dark:border-slate-700 dark:bg-[#172230]">
      <h2 className="text-lg font-semibold">Appearance</h2><div className="mt-3 flex gap-2"><button onClick={() => onTheme('light')} aria-pressed={theme === 'light'} className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${theme === 'light' ? 'border-brand text-brand' : 'border-line dark:border-slate-600'}`}><Sun size={16}/> Light</button><button onClick={() => onTheme('dark')} aria-pressed={theme === 'dark'} className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${theme === 'dark' ? 'border-brand text-brand' : 'border-line dark:border-slate-600'}`}><Moon size={16}/> Dark</button></div>
    </section>
    <section className="surface rounded-2xl border border-line bg-white p-5 shadow-card dark:border-slate-700 dark:bg-[#172230]">
      <h2 className="text-lg font-semibold">Local project data</h2><p className="mt-2 text-sm leading-6 text-muted dark:text-slate-300">Projects are stored in this browser’s LocalStorage. They are not sent to BriefReady or an external AI provider. LocalStorage is not encrypted and can be cleared by browser settings; do not treat it as a secure vault. Export backups regularly.</p>
      <div className="mt-4 flex flex-wrap gap-2"><button onClick={exportAll} className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm dark:border-slate-600"><Download size={15}/> Export all projects</button><button onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm dark:border-slate-600"><Upload size={15}/> Import JSON</button><input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={e => void importFile(e.target.files?.[0])}/><button onClick={onClear} className="rounded-lg border border-red-300 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:text-red-300">Delete all local projects</button></div>
    </section>
    <section className="surface rounded-2xl border border-line bg-white p-5 shadow-card dark:border-slate-700 dark:bg-[#172230]">
      <h2 className="text-lg font-semibold">Analysis methodology and limitations</h2><div className="mt-3 space-y-3 text-sm leading-6 text-muted dark:text-slate-300">
        <p>BriefReady uses deterministic regular expressions, context templates, and explicit scoring rules. It is not an LLM and makes no external network requests. A detected phrase is not proof that the client’s intent is complete.</p>
        <p>Confirmed requirements retain an exact source quotation and character offsets. If evidence cannot be validated, the requirement is not displayed as client-confirmed. Edited interpretations are marked user-edited; they do not overwrite the original message.</p>
        <p>Language coverage is intentionally limited. Rules may miss paraphrases, misclassify context, or fail to understand complex grammar. Always review the source and edit the brief. The readiness score is information completeness, not project-success probability.</p>
        <p>Contradiction detection, scope-change tracking, and processing client answers to regenerate the brief are reserved for Round 3.</p>
      </div>
    </section>
    <section className="surface rounded-2xl border border-line bg-white p-5 shadow-card dark:border-slate-700 dark:bg-[#172230]">
      <h2 className="text-lg font-semibold">Competition entry</h2><p className="mt-2 text-sm text-muted dark:text-slate-300">CodeUnited India · Team M.S · Participant Sai Bharath S</p>
      <p className="mt-2 text-sm text-muted dark:text-slate-300">Round 2 focuses on evidence-backed analysis and editable project briefs. Round 3 architecture is documented in the repository.</p>
    </section>
  </div>;
}
