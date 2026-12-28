import { useRef } from 'react';
import { Download, Moon, Sun, Upload, Globe, Type, Contrast, Sunrise } from 'lucide-react';
import type { Project } from '../types';
import { downloadText } from '../export';
import { parseProjectImport } from '../storage/projectStore';
import { LOCALES, useT } from '../i18n';
import { COVERAGE_MATRIX, coverageDisclosure, coverageSummary, interfaceBadge } from '../i18n/coverage';
import { formattingPreview, groupingStyle } from '../i18n/format';
import { INPUT_LOCALE_AUTO, type AppSettings, type ThemeChoice, type FontSize, type FontStyle } from '../settings';

const THEMES: Array<{ value: ThemeChoice; labelKey: string }> = [
  { value: 'light', labelKey: 'theme.light' },
  { value: 'dark', labelKey: 'theme.dark' },
  { value: 'midnight', labelKey: 'theme.midnight' },
  { value: 'warm', labelKey: 'theme.warm' },
  { value: 'contrast', labelKey: 'theme.contrast' },
  { value: 'system', labelKey: 'theme.system' }
];

const FONT_SIZES: Array<{ value: FontSize; label: string }> = [
  { value: 'sm', label: 'Small' }, { value: 'md', label: 'Medium' }, { value: 'lg', label: 'Large' }
];
const FONT_STYLES: Array<{ value: FontStyle; labelKey: string }> = [
  { value: 'sans', labelKey: 'font.sans' }, { value: 'serif', labelKey: 'font.serif' }, { value: 'mono', labelKey: 'font.mono' }
];

export default function SettingsPage({
  settings, onSettings, projects, onImport, onClear, onNotice
}: {
  settings: AppSettings;
  onSettings: (patch: Partial<AppSettings>) => void;
  projects: Project[]; onImport: (p: Project[]) => void; onClear: () => void; onNotice: (s: string) => void;
}) {
  const t = useT();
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

  const chip = (active: boolean) =>
    `inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium ${
      active ? 'border-current' : ''
    }`;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <p className="text-sm" style={{ color: 'var(--fg-muted)' }}>Preferences, privacy, and documentation</p>
        <h1>{t('nav.settings')}</h1>
      </div>

      {/* ── Themes ─────────────────────────────────────────────── */}
      <section className="card p-5">
        <h2 className="flex items-center gap-2"><Sun size={17} style={{ color: 'var(--brand)' }} /> {t('theme.label')}</h2>
        <p className="mt-1 text-xs" style={{ color: 'var(--fg-muted)' }}>
          Six themes — pick the one you need. Contrast stays accessible in every mode.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {THEMES.map(({ value, labelKey }) => (
            <button key={value} onClick={() => onSettings({ theme: value })}
              aria-pressed={settings.theme === value}
              className={chip(settings.theme === value)}
              style={settings.theme === value
                ? { color: 'var(--brand)', background: 'var(--brand-soft)', borderColor: 'var(--brand)' }
                : { borderColor: 'var(--line)', color: 'var(--fg-muted)' }}>
              {value === 'light' ? <Sun size={15} /> : value === 'dark' ? <Moon size={15} />
                : value === 'contrast' ? <Contrast size={15} /> : value === 'warm' ? <Sunrise size={15} />
                : <span aria-hidden="true">◆</span>}
              {t(labelKey)}
            </button>
          ))}
        </div>
      </section>

      {/* ── Typography ─────────────────────────────────────────── */}
      <section className="card p-5">
        <h2 className="flex items-center gap-2"><Type size={17} style={{ color: 'var(--brand)' }} /> Typography</h2>
        <p className="mt-1 text-xs" style={{ color: 'var(--fg-muted)' }}>Choose your text size and style — applied everywhere instantly.</p>
        <div className="mt-3 grid gap-4 sm:grid-cols-3">
          <div>
            <p className="mb-1.5 text-xs font-bold uppercase" style={{ color: 'var(--fg-faint)' }}>{t('font.size')}</p>
            <div className="flex gap-2">
              {FONT_SIZES.map(({ value, label }) => (
                <button key={value} onClick={() => onSettings({ fontSize: value })}
                  aria-pressed={settings.fontSize === value}
                  className={chip(settings.fontSize === value)}
                  style={settings.fontSize === value
                    ? { color: 'var(--brand)', background: 'var(--brand-soft)', borderColor: 'var(--brand)' }
                    : { borderColor: 'var(--line)', color: 'var(--fg-muted)' }}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-xs font-bold uppercase" style={{ color: 'var(--fg-faint)' }}>{t('font.style')}</p>
            <div className="flex gap-2">
              {FONT_STYLES.map(({ value, labelKey }) => (
                <button key={value} onClick={() => onSettings({ fontStyle: value })}
                  aria-pressed={settings.fontStyle === value}
                  className={chip(settings.fontStyle === value)}
                  style={settings.fontStyle === value
                    ? { color: 'var(--brand)', background: 'var(--brand-soft)', borderColor: 'var(--brand)' }
                    : { borderColor: 'var(--line)', color: 'var(--fg-muted)' }}>
                  {t(labelKey)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Languages ──────────────────────────────────────────── */}
      <section className="card p-5">
        <h2 className="flex items-center gap-2"><Globe size={17} style={{ color: 'var(--brand)' }} /> Languages</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1.5 block text-xs font-bold uppercase" style={{ color: 'var(--fg-faint)' }}>{t('language.interface')}</span>
            <select id="settings-locale" className="select" value={settings.locale} onChange={e => onSettings({ locale: e.target.value })}>
              {LOCALES.map(l => <option key={l.code} value={l.code}>{l.native} — {l.label}</option>)}
            </select>
          </label>
          <label className="block text-sm">
            <span className="mb-1.5 block text-xs font-bold uppercase" style={{ color: 'var(--fg-faint)' }}>{t('language.input')}</span>
            <select id="settings-input-locale" className="select" value={settings.inputLocale} onChange={e => onSettings({ inputLocale: e.target.value })}
              aria-describedby="settings-input-locale-hint">
              <option value={INPUT_LOCALE_AUTO}>{t('language.auto')}</option>
              {LOCALES.map(l => <option key={l.code} value={l.code}>{l.native} — {l.label}</option>)}
            </select>
            <span id="settings-input-locale-hint" className="mt-1 block text-[11px]" style={{ color: 'var(--fg-faint)' }}>
              Client input language — seeds the microphone language and the expected script. It never overrides what the client actually wrote.
            </span>
          </label>
          <label className="block text-sm">
            <span className="mb-1.5 block text-xs font-bold uppercase" style={{ color: 'var(--fg-faint)' }}>{t('language.brief')}</span>
            <select id="settings-brief-locale" className="select" value={settings.briefLocale} onChange={e => onSettings({ briefLocale: e.target.value })}>
              {LOCALES.map(l => <option key={l.code} value={l.code}>{l.native} — {l.label}</option>)}
            </select>
          </label>
        </div>
        <p className="mt-2 text-[11px]" style={{ color: 'var(--fg-faint)' }} id="settings-languages-summary" data-testid="language-coverage-summary">
          {coverageSummary()}
        </p>
        <p className="mt-3 text-xs" style={{ color: 'var(--fg-muted)' }}>
          {t('language.capability')} — measured from the shipped catalogs, never a translated interface pretending to be a multilingual engine:
        </p>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left text-xs" id="language-coverage-table">
            <thead>
              <tr style={{ color: 'var(--fg-faint)' }}>
                <th className="py-1 pr-3 font-bold uppercase">Language</th>
                <th className="py-1 pr-3 font-bold uppercase">Interface</th>
                <th className="py-1 pr-3 font-bold uppercase">Input detection</th>
                <th className="py-1 pr-3 font-bold uppercase">Extraction</th>
                <th className="py-1 pr-3 font-bold uppercase">Voice</th>
                <th className="py-1 font-bold uppercase">Numbers</th>
              </tr>
            </thead>
            <tbody>
              {COVERAGE_MATRIX.map(row => (
                <tr key={row.code} style={{ borderColor: 'var(--line)' }} data-testid={`coverage-${row.code}`}>
                  <td className="py-1.5 pr-3 font-medium" dir={row.dir}>{row.native} <span style={{ color: 'var(--fg-faint)' }}>{row.label}</span></td>
                  <td className="py-1.5 pr-3" style={{ color: row.interfaceLevel === 'full' ? 'var(--ok)' : 'var(--fg-muted)' }}>
                    {interfaceBadge(row.code)} · {row.translatedKeys}/{row.totalKeys} ({row.interfacePercent}%)
                  </td>
                  <td className="py-1.5 pr-3" style={{ color: 'var(--ok)' }}>✓</td>
                  <td className="py-1.5 pr-3" style={{ color: row.extraction ? 'var(--ok)' : 'var(--fg-faint)' }}>
                    {row.extraction ? '✓ rules' : '— verbatim only'}
                  </td>
                  <td className="py-1.5 pr-3" style={{ color: row.interpreter ? 'var(--ok)' : 'var(--fg-faint)' }}>
                    {row.interpreter ? '✓ reads' : '— not claimed'}
                  </td>
                  <td className="py-1.5" style={{ color: 'var(--fg-muted)' }}>{groupingStyle(row.code)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-[11px]" style={{ color: 'var(--fg-faint)' }} data-testid="language-coverage-disclosure">
          {coverageDisclosure(settings.locale)}
        </p>
        <p className="mt-1 text-[11px]" style={{ color: 'var(--fg-faint)' }} dir={settings.locale === 'ar' ? 'rtl' : 'ltr'}>
          Preview: {formattingPreview(settings.locale)}
        </p>
        <p className="mt-2 text-[11px]" style={{ color: 'var(--fg-faint)' }}>
          Original client quotations are always preserved in their source language and never machine-translated silently.
        </p>
      </section>

      {/* ── Local data ─────────────────────────────────────────── */}
      <section className="card p-5">
        <h2>Local project data</h2>
        <p className="mt-2 text-sm leading-6" style={{ color: 'var(--fg-muted)' }}>
          Projects are stored in this browser’s LocalStorage. They are not sent to BriefReady or an external AI provider.
          LocalStorage is not encrypted and can be cleared by browser settings; do not treat it as a secure vault. Export backups regularly.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button onClick={exportAll} className="btn btn-ghost"><Download size={15} /> Export all projects</button>
          <button onClick={() => fileRef.current?.click()} className="btn btn-ghost"><Upload size={15} /> Import JSON</button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden"
            onChange={e => void importFile(e.target.files?.[0])} />
          <button onClick={onClear} className="btn btn-ghost" style={{ color: 'var(--danger)', borderColor: 'var(--danger)' }}>
            Delete all local projects
          </button>
        </div>
      </section>

      {/* ── Methodology ────────────────────────────────────────── */}
      <section className="card p-5">
        <h2>Analysis methodology and limitations</h2>
        <div className="mt-3 space-y-3 text-sm leading-6" style={{ color: 'var(--fg-muted)' }}>
          <p>BriefReady uses deterministic regular expressions, context templates, and explicit scoring rules. It is not an LLM and makes no external network requests. A detected phrase is not proof that the client’s intent is complete.</p>
          <p>Confirmed requirements retain an exact source quotation and character offsets. If evidence cannot be validated, the requirement is not displayed as client-confirmed. Edited interpretations are marked user-edited; they do not overwrite the original message.</p>
          <p>Language coverage is intentionally limited and labelled per language above. Rules may miss paraphrases or misclassify context. Always review the source and edit the brief. The readiness score is information completeness, not project-success probability.</p>
          <p>Requirement Conflict Intelligence (Conflict Center), the Scope Change Tracker (version snapshots and comparisons) and answer-driven brief regeneration are built in and covered by docs/round3-implementation.md. Review each conflict, change and proposal before sharing the brief — nothing is applied automatically.</p>
        </div>
      </section>

      <section className="card p-5">
        <h2>Competition entry</h2>
        <p className="mt-2 text-sm" style={{ color: 'var(--fg-muted)' }}>CodeUnited India · Team M.S · Participant Sai Bharath S</p>
        <p className="mt-2 text-sm" style={{ color: 'var(--fg-muted)' }}>
          Round 4 delivers requirement intelligence, a professional workspace, and honest multilingual capability indicators.
        </p>
      </section>
    </div>
  );
}
