/**
 * Standalone HTML export.
 *
 * One file, no network, UTF-8 declared, and the document direction follows the
 * detected language so Arabic is not rendered left-to-right. Print-to-PDF from
 * this page is the supported PDF path: the browser's own text shaper draws the
 * Devanagari/Bengali/Gujarati/Arabic glyphs, so no shaping library is bundled
 * and nothing is claimed about shaping the browser did not do.
 */
import type { Project } from '../types';

const RTL_LANGUAGES = new Set(['ar', 'he', 'fa', 'ur']);

export function documentDirection(languageCode: string | undefined): 'rtl' | 'ltr' {
  return languageCode && RTL_LANGUAGES.has(languageCode) ? 'rtl' : 'ltr';
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function projectHtml(project: Project): string {
  const language = project.analysis?.detectedLanguage?.code ?? 'en';
  const direction = documentDirection(language);
  const requirements = project.analysis?.requirements ?? [];
  const sections = project.brief?.sections ?? [];
  const items = requirements.map((requirement) => {
    const quote = requirement.evidence?.sourceText;
    /* A ruling-out printed without its mark reads exactly like a request, and
       this file is the PDF path — so the excluded flag is carried as a class, a
       label and a meta token rather than left to the brief prose. */
    const excluded = requirement.excluded === true;
    return `      <li${excluded ? ' class="excluded"' : ''}>
        <p class="text">${excluded ? '<span class="tag">Excluded</span> ' : ''}${escapeHtml(requirement.text)}</p>
        <p class="meta">${escapeHtml(requirement.category)} · ${escapeHtml(requirement.status)} · ${escapeHtml(requirement.source)}${excluded ? ' · excluded' : ''}${requirement.conditional ? ' · conditional' : ''}${requirement.optional ? ' · optional' : ''}${requirement.deferred ? ' · deferred' : ''}</p>
        ${quote ? `<blockquote>${escapeHtml(quote)}</blockquote>` : ''}
      </li>`;
  }).join('\n');
  const brief = sections.map((section) => `    <section>
      <h2>${escapeHtml(section.title)}</h2>
      <pre>${escapeHtml(section.content)}</pre>
    </section>`).join('\n');

  return `<!doctype html>
<html lang="${escapeHtml(language)}" dir="${direction}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(project.name)} — BriefReady</title>
<style>
  :root { color-scheme: light; }
  body { font-family: system-ui, "Noto Sans", sans-serif; margin: 2rem auto; max-width: 52rem; line-height: 1.55; color: #14202b; }
  h1 { font-size: 1.6rem; margin-bottom: .25rem; }
  .sub { color: #5b6b7c; font-size: .85rem; margin-bottom: 1.5rem; }
  ul { padding-inline-start: 1.1rem; }
  li { margin-bottom: .9rem; }
  .meta { color: #5b6b7c; font-size: .78rem; margin: .15rem 0; }
  li.excluded .text { color: #7a2e2e; }
  .tag { display: inline-block; padding: 0 .35rem; border-radius: .25rem; background: #fde8e8; color: #7a2e2e; font-size: .72rem; text-transform: uppercase; letter-spacing: .04em; vertical-align: .1em; }
  blockquote { margin: .35rem 0 0; padding-inline-start: .7rem; border-inline-start: 3px solid #cbd5e1; color: #33475b; font-size: .85rem; }
  pre { white-space: pre-wrap; font-family: inherit; }
  section { margin-top: 1.4rem; }
  @media print { body { margin: 0.75in; } }
</style>
</head>
<body>
  <h1>${escapeHtml(project.name)}</h1>
  <p class="sub">BriefReady export · language: ${escapeHtml(language)} · direction: ${direction} · ${requirements.length} requirement(s)</p>
  <section>
    <h2>Requirements and evidence</h2>
    <ul>
${items}
    </ul>
  </section>
${brief}
</body>
</html>
`;
}
