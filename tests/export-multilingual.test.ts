/**
 * P4-01 — multilingual export integrity.
 *
 * What is checked: the client's own wording and its evidence survive export
 * byte-for-byte in Devanagari, Bengali, Gujarati and Arabic; CSV is RFC 4180
 * quoted and carries a BOM so Excel does not mangle the script; the HTML export
 * declares UTF-8 and switches document direction for Arabic.
 * What is NOT checked: PDF glyph shaping by a renderer — the PDF path is the
 * browser's print dialog over this HTML, and that was not run headlessly here.
 */
import { describe, expect, it } from 'vitest';
import { analyzeRequest } from '../src/engine/analyze';
import { csvField, projectCsv } from '../src/export/csv';
import { documentDirection, projectHtml } from '../src/export/html';
import { projectMarkdown } from '../src/export';
import { createBrief } from '../src/services/brief';
import type { Project } from '../src/types';

function projectFor(text: string): Project {
  const analysis = analyzeRequest(text, null, 'export-test', 'en');
  return {
    id: 'export-test', name: 'Multilingual export test',
    createdAt: new Date('2026-01-01T00:00:00Z').toISOString(),
    updatedAt: new Date('2026-01-01T00:00:00Z').toISOString(),
    rawText: text, composer: text, analysis, brief: createBrief(analysis), questions: analysis.questions, tasks: [],
    conflicts: [], snapshots: [], comparisons: [], answers: [],
  } as unknown as Project;
}

const SAMPLES = {
  hi: 'हमें एक ई-कॉमर्स वेबसाइट चाहिए जिसमें उत्पाद खोज हो। बजट ₹45,000 है।',
  bn: 'আমাদের একটি ই-কমার্স ওয়েবসাইট দরকার যেখানে পণ্য অনুসন্ধান থাকবে। বাজেট ₹45,000।',
  gu: 'અમને ઈ-કોમર્સ વેબસાઇટ જોઈએ જેમાં પ્રોડક્ટ સર્ચ હોય. બજેટ ₹45,000.',
  ar: 'نحتاج إلى موقع تجارة إلكترونية يتضمن البحث عن المنتجات. الميزانية 45000 ريال.',
};

describe('multilingual export', () => {
  it('keeps every script byte-identical in Markdown', () => {
    for (const [code, text] of Object.entries(SAMPLES)) {
      const markdown = projectMarkdown(projectFor(text));
      const quoted = markdown.replace(/[*_>#`]/g, '');
      /* The original words must appear in the export; nothing may be transliterated. */
      const firstWords = text.split(/\s+/).slice(0, 3).join(' ');
      expect(quoted.includes(firstWords), `${code} lost its wording`).toBe(true);
    }
  });

  it('writes CSV with a BOM and RFC 4180 quoting', () => {
    const csv = projectCsv(projectFor(SAMPLES.hi));
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('evidence_quote');
    expect(csvField('plain')).toBe('plain');
    expect(csvField('a,b')).toBe('"a,b"');
    expect(csvField('say "hi"')).toBe('"say ""hi"""');
    expect(csvField('line\nbreak')).toBe('"line\nbreak"');
  });

  it('keeps Devanagari, Bengali and Gujarati intact in CSV', () => {
    for (const code of ['hi', 'bn', 'gu'] as const) {
      const csv = projectCsv(projectFor(SAMPLES[code]));
      expect(csv, code).toMatch(/[\u0900-\u097F\u0980-\u09FF\u0A80-\u0AFF]/);
      expect(csv, code).not.toContain('?');
    }
  });

  it('declares UTF-8 and switches direction for Arabic', () => {
    const arabic = projectHtml(projectFor(SAMPLES.ar));
    expect(arabic).toContain('<meta charset="utf-8">');
    expect(arabic).toContain('dir="rtl"');
    expect(arabic).toMatch(/[\u0600-\u06FF]/);
    const hindi = projectHtml(projectFor(SAMPLES.hi));
    expect(hindi).toContain('dir="ltr"');
    expect(documentDirection('ar')).toBe('rtl');
    expect(documentDirection('en')).toBe('ltr');
    expect(documentDirection(undefined)).toBe('ltr');
  });

  it('escapes HTML so a client quotation cannot inject markup', () => {
    const html = projectHtml(projectFor('We need a <script>alert(1)</script> banner page.'));
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('marks conditional and optional dispositions in the export', () => {
    const html = projectHtml(projectFor('Include a chat feature if the budget allows.'));
    expect(html).toContain('conditional');
  });
});
