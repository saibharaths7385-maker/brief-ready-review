/**
 * Shared matcher for the per-language extraction suites (Hindi, Kannada).
 *
 * Every case is independently specified: a request text, the requirements
 * that must appear (category + verbatim fragment), optional flags,
 * stakeholders, responsibilities, ambiguities, and the expected extraction
 * language. Evidence is verified globally for every requirement in every
 * case: `quote` must equal `original.slice(start, end)` byte-for-byte in
 * UTF-16 (original-language quotation preserved with exact offsets).
 */
import { describe, expect, it } from 'vitest';
import { analyzeRequest } from '../../src/engine/analyze';
import type { Analysis, RequirementFlag } from '../../src/types';

export interface ExtractCase {
  /** Human-readable case name (independently specified scenario). */
  name: string;
  /** Original request text — stays untouched by the engine. */
  text: string;
  /** Required: category + verbatim fragment that must appear. */
  contains: { category: string; text: string }[];
  /** Fragments that must NOT appear in any requirement of the category. */
  notContains?: { category?: string; text: string }[];
  /** Flags that must be set on some requirement. */
  expectFlag?: RequirementFlag[];
  /** Status that must appear on some requirement. */
  expectStatus?: 'unclear';
  /** Recurring field must contain this fragment. */
  expectRecurring?: string;
  /** Minimum clarification questions (locale templates). */
  minQuestions?: number;
  /** Stakeholder names (fragment match). */
  stakeholders?: string[];
  /** Responsibility task fragments. */
  responsibilities?: string[];
  /** Ambiguity phrase fragments. */
  ambiguities?: string[];
  /** Expected Analysis.extractionLanguage. */
  extractionLanguage: string;
}

export function runExtractSuite(
  suiteName: string,
  locale: 'hi' | 'kn',
  cases: ExtractCase[]
): void {
  describe(suiteName, () => {
    for (const c of cases) {
      it(c.name, () => {
        const analysis: Analysis = analyzeRequest(
          c.text,
          undefined,
          'source',
          locale
        );

        expect(analysis.extractionLanguage).toBe(c.extractionLanguage);

        /* Global evidence contract: exact original-language quotations.
           (A case may legitimately emit zero requirements — a pure
           responsibility or permission statement — so no global count.) */
        for (const req of analysis.requirements) {
          expect(req.evidence.quote.length).toBeGreaterThan(0);
          expect(req.evidence.start).toBeGreaterThanOrEqual(0);
          expect(req.evidence.end).toBeLessThanOrEqual(c.text.length);
          expect(c.text.slice(req.evidence.start, req.evidence.end)).toBe(
            req.evidence.quote
          );
          expect(req.evidence.sourceRef).toBe('source');
        }

        /* required requirements */
        for (const want of c.contains) {
          const hit = analysis.requirements.find(
            (r) => r.category === want.category && r.text.includes(want.text)
          );
          expect(
            hit,
            `missing ${want.category} containing "${want.text}" — got: ` +
              analysis.requirements.map((r) => `${r.category}:${r.text}`).join(' | ')
          ).toBeTruthy();
        }

        /* forbidden fragments */
        for (const ban of c.notContains ?? []) {
          /* Excluded requirements legitimately quote the excluded item —
             the ban applies only to requirements still in scope. */
          const offenders = analysis.requirements.filter(
            (r) =>
              !r.excluded &&
              (!ban.category || r.category === ban.category) &&
              r.text.includes(ban.text)
          );
          expect(
            offenders,
            `forbidden "${ban.text}" found in: ${offenders.map((r) => r.text).join(' | ')}`
          ).toHaveLength(0);
        }

        /* flags / status / recurring */
        for (const flag of c.expectFlag ?? []) {
          expect(
            analysis.requirements.some((r) => r[flag]),
            `flag ${flag} not set`
          ).toBe(true);
        }
        if (c.expectStatus) {
          expect(
            analysis.requirements.some((r) => r.status === c.expectStatus),
            `status ${c.expectStatus} not found`
          ).toBe(true);
        }
        if (c.expectRecurring) {
          expect(
            analysis.requirements.some(
              (r) => r.recurring && r.recurring.includes(c.expectRecurring!)
            ),
            `recurring "${c.expectRecurring}" not found`
          ).toBe(true);
        }

        /* questions, stakeholders, responsibilities, ambiguities */
        expect(analysis.missing.length).toBeGreaterThanOrEqual(c.minQuestions ?? 1);
        for (const name of c.stakeholders ?? []) {
          expect(
            analysis.stakeholders.some((s) => s.name.includes(name)),
            `stakeholder "${name}" missing — got: ${analysis.stakeholders.map((s) => s.name).join(', ')}`
          ).toBe(true);
        }
        for (const task of c.responsibilities ?? []) {
          expect(
            analysis.responsibilities.some(
              (r) => r.task.includes(task) || r.owner.includes(task)
            ),
            `responsibility "${task}" missing — got: ${analysis.responsibilities.map((r) => `${r.owner}/${r.task}`).join(' | ')}`
          ).toBe(true);
        }
        for (const phrase of c.ambiguities ?? []) {
          expect(
            analysis.ambiguities.some(
              (a) => a.phrase.includes(phrase) || phrase.includes(a.phrase)
            ),
            `ambiguity "${phrase}" missing — got: ${analysis.ambiguities.map((a) => a.phrase).join(', ')}`
          ).toBe(true);
        }

        /* no fabricated risks for a well-specified short request is NOT
           asserted here — risk content is spec-driven; we only require the
           unsupported-language suite to have zero risks (see multilingual). */
      });
    }
  });
}
