/**
 * CSV export (UTF-8 with BOM).
 *
 * The BOM is not decoration: without it Excel reads Devanagari, Bengali,
 * Gujarati and Arabic as mojibake. Quoting follows RFC 4180 — a field
 * containing a comma, quote or newline is quoted and its quotes doubled — so a
 * client's own wording survives the round trip unchanged.
 */
import type { Project } from '../types';

export function csvField(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function csvRow(values: string[]): string {
  return values.map(csvField).join(',');
}

/** Requirements, evidence and dispositions in one flat table. */
export function projectCsv(project: Project): string {
  const header = [
    'id', 'text', 'category', 'status', 'source', 'optional', 'conditional', 'condition',
    'deferred', 'excluded', 'evidence_quote', 'evidence_start', 'evidence_end',
  ];
  const rows = [csvRow(header)];
  for (const requirement of project.analysis?.requirements ?? []) {
    rows.push(csvRow([
      requirement.id,
      requirement.text,
      requirement.category,
      requirement.status,
      requirement.source,
      String(Boolean(requirement.optional)),
      String(Boolean(requirement.conditional)),
      requirement.condition ?? '',
      String(Boolean(requirement.deferred)),
      String(Boolean(requirement.excluded)),
      requirement.evidence?.sourceText ?? '',
      requirement.evidence ? String(requirement.evidence.start) : '',
      requirement.evidence ? String(requirement.evidence.end) : '',
    ]));
  }
  return `\uFEFF${rows.join('\r\n')}\r\n`;
}
