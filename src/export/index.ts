import type { Project } from '../types';

export function projectMarkdown(project: Project): string {
  const brief = project.brief;
  if (!brief) return '# ' + project.name + '\n\nAnalysis has not been completed.';
  const sections = brief.sections.map(section => `## ${section.title}\n\n${section.content || 'Not Provided'}`).join('\n\n');
  const tasks = project.tasks.length
    ? project.tasks.map(t => `- [${t.done ? 'x' : ' '}] ${t.title} — ${t.classification.replaceAll('-', ' ')}`).join('\n')
    : 'No checklist items.';
  const questions = project.questions.length
    ? project.questions.map(q => `- [${q.priority}] ${q.text}`).join('\n')
    : 'No unresolved questions.';
  return `# ${brief.title}\n\n${brief.overview}\n\n${sections}\n\n## Deliverables checklist\n\n${tasks}\n\n## Clarification questionnaire\n\n${questions}\n`;
}
export function projectText(project: Project): string {
  return projectMarkdown(project).replace(/^#{1,6}\s/gm, '').replace(/`/g, '');
}
export function questionnaireText(project: Project): string {
  return `Clarification questions — ${project.brief?.title ?? project.name}\n\n` +
    (project.questions.length ? project.questions.map((q, i) => `${i + 1}. ${q.text}`).join('\n') : 'No unresolved questions.');
}
export function checklistText(project: Project): string {
  return `Deliverables checklist — ${project.brief?.title ?? project.name}\n\n` +
    (project.tasks.length ? project.tasks.map(t => `- [${t.done ? 'x' : ' '}] ${t.title}\n  ${t.description}\n  Verification: ${t.verificationCondition}`).join('\n') : 'No checklist items.');
}
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* fall back to a temporary text field */ }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.left = '-9999px';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch { return false; }
}
export function downloadText(filename: string, content: string, type = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
export function downloadProjectJson(project: Project): void {
  downloadText(`${safeFilename(project.name)}.json`, JSON.stringify(project, null, 2), 'application/json;charset=utf-8');
}
export function safeFilename(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'briefready-project';
}

