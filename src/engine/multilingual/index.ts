/**
 * Multilingual extraction dispatcher.
 *
 * planExtraction() inspects which scripts/languages the request actually
 * contains and decides what the engine may honestly run:
 *   - English-only           → legacy English rules (byte-stable)
 *   - Devanagari / Kannada / Telugu / Tamil / Malayalam
 *                            → language-specific rule tables
 *                              (hi · kn · mr · te · ta · ml)
 *   - mixed                  → English rules + local rules, merged & deduped
 *   - unsupported            → NO fabricated analysis: no requirements, no
 *                              missing-information spam, no risk assessments,
 *                              one critical clarifying question instead.
 *
 * Evidence always points at the ORIGINAL text with exact UTF-16 offsets, in
 * every language. Amounts, dates and technical identifiers are never rewritten.
 */
import type { Ambiguity, Requirement, Responsibility, Stakeholder } from '../../types';
import { extractRequirements } from '../extraction';
import { extractResponsibilities, extractStakeholders } from '../stakeholders';
import { findAmbiguities } from '../ambiguity';
import { makeEvidence } from '../evidence';
import { makeId } from '../../utils/id';
import { classifyClause, makeLocalRequirement, splitClauses, type Emit, type LocaleRules } from './rules';
import { hi } from './hi';
import { bn } from './bn';
import { gu } from './gu';
import { ar } from './ar';
import { es } from './es';
import { fr } from './fr';
import { de } from './de';
import { kn } from './kn';
import { mr } from './mr';
import { te } from './te';
import { ta } from './ta';
import { ml } from './ml';

export type ExtractionMode = 'english' | 'local' | 'mixed' | 'unsupported';

/** Every language with its own extraction table. */
export const EXTRACTION_LANGUAGES = ['en', 'hi', 'kn', 'mr', 'te', 'ta', 'ml', 'bn', 'gu', 'ar', 'es', 'fr', 'de'] as const;
export type ExtractionLanguage = typeof EXTRACTION_LANGUAGES[number];

export interface ExtractionPlan {
  mode: ExtractionMode;
  /** Extraction languages present: subsets of 'en'|'hi'|'kn'|'mr'|'te'|'ta'|'ml'. */
  supported: string[];
  /** True when non-English scripts exist alongside (or instead of) English. */
  hasDevanagari: boolean;
  hasKannada: boolean;
  hasTelugu: boolean;
  hasTamil: boolean;
  hasMalayalam: boolean;
  hasLatin: boolean;
  /** Latin-script language chosen by detection (es/fr/de) — never English. */
  latinLanguage?: 'es' | 'fr' | 'de';
  /** True when some script has no rules at all (Arabic, Bengali, Gujarati …). */
  hasUnsupportedScript: boolean;
}

const DEVANAGARI = /[\u0900-\u097F]/;
const KANNADA = /[\u0C80-\u0CFF]/;
const TELUGU = /[\u0C00-\u0C7F]/;
const TAMIL = /[\u0B80-\u0BFF]/;
const MALAYALAM = /[\u0D00-\u0D7F]/;
/** Scripts with detection but no extraction rules yet (Arabic, Bengali, Gujarati, Gurmukhi). */
const BENGALI = /[\u0980-\u09FF]/;
const GUJARATI = /[\u0A80-\u0AFF]/;
const ARABIC = /[\u0600-\u06FF]/;
/** Scripts with no extraction rules (Gurmukhi and anything未 listed). */
const OTHER_SCRIPTS = /[\u0A00-\u0A7F]/;
const LATIN_WORD = /[A-Za-z]{3,}/;

/**
 * Decide the extraction plan from the raw text plus document-level detection.
 * `docCode` is the detectLanguage() result: Latin-only European languages
 * (es/fr/de …) are NOT treated as English — they get the honest unsupported path.
 */
export function planExtraction(text: string, docCode: string): ExtractionPlan {
  /* The danda (।) lives in the Devanagari block but Kannada/Marathi text
     uses it too — only Devanagari LETTERS count as Hindi presence. */
  const hasDevanagari = DEVANAGARI.test(text.replace(/।/g, ''));
  const hasKannada = KANNADA.test(text);
  const hasTelugu = TELUGU.test(text);
  const hasTamil = TAMIL.test(text);
  const hasMalayalam = MALAYALAM.test(text);
  const hasBengali = BENGALI.test(text);
  const hasGujarati = GUJARATI.test(text);
  const hasArabic = ARABIC.test(text);
  const hasLatin = LATIN_WORD.test(text);
  const hasUnsupportedScript = OTHER_SCRIPTS.test(text);

  const supported: string[] = [];
  if (hasDevanagari) supported.push(docCode === 'mr' ? 'mr' : 'hi');
  if (hasKannada) supported.push('kn');
  if (hasTelugu) supported.push('te');
  if (hasTamil) supported.push('ta');
  if (hasMalayalam) supported.push('ml');
  if (hasBengali) supported.push('bn');
  if (hasGujarati) supported.push('gu');
  if (hasArabic) supported.push('ar');
  /* Latin text: English when the document looks English, or when it sits next to
   * another script (mixed input). A Latin request detected as es/fr/de runs that
   * language's own table instead of pretending to be English. */
  const latinLanguage: 'es' | 'fr' | 'de' | undefined =
    hasLatin && !hasDevanagari && !hasKannada && !hasTelugu && !hasTamil && !hasMalayalam &&
    !hasBengali && !hasGujarati && !hasArabic && (docCode === 'es' || docCode === 'fr' || docCode === 'de')
      ? docCode
      : undefined;
  if (latinLanguage) supported.push(latinLanguage);
  /* Romanised Indian languages (Hinglish, Tanglish, Tenglish) carry Latin
     letters but no Devanagari/Tamil/Telugu script, so the only rule table that
     can match them is English. Detection already reported the language
     honestly; extraction says which rules actually ran. */
  const romanised = docCode === 'hi' || docCode === 'ta' || docCode === 'te' || docCode === 'kn'
    || docCode === 'ml' || docCode === 'mr' || docCode === 'bn' || docCode === 'gu';
  const englishish = docCode === 'en' || docCode === 'unknown' || (romanised && !latinLanguage);
  if (hasLatin && (englishish || (supported.length > 0 && !latinLanguage))) supported.push('en');

  const flags = {
    hasDevanagari, hasKannada, hasTelugu, hasTamil, hasMalayalam, hasLatin, hasUnsupportedScript,
    ...(latinLanguage ? { latinLanguage } : {}),
  };
  if (supported.length === 0) return { mode: 'unsupported', supported, ...flags };
  const nonEnglish = supported.filter(l => l !== 'en');
  if (nonEnglish.length === 0) return { mode: 'english', supported, ...flags };
  if (supported.length === 1) return { mode: 'local', supported, ...flags };
  return { mode: 'mixed', supported, ...flags };
}

/** Local (hi/kn) extraction over the full text with exact global offsets. */
export function extractLocal(text: string, rules: LocaleRules, sourceRef: string): {
  requirements: Requirement[];
  ambiguities: Ambiguity[];
  responsibilities: Responsibility[];
  stakeholders: Stakeholder[];
} {
  const requirements: Requirement[] = [];
  const ambiguities: Ambiguity[] = [];
  const responsibilities: Responsibility[] = [];
  const stakeholderByName = new Map<string, Stakeholder>();
  const seenReq = new Set<string>();
  const seen = { objective: false };

  const emit: Emit = {
    requirement: (partial) => {
      const { text: reqText, category, clauseStart, clauseEnd, status, stakeholder, excluded, ...rest } = partial;
      const req = makeLocalRequirement(text, clauseStart, clauseEnd, reqText, category, status ?? 'confirmed', sourceRef, {
        ...(stakeholder ? { stakeholder } : {}),
        ...(excluded ? { excluded: true } : {}),
        ...rest
      });
      if (!req) return;
      const key = req.category + '|' + req.text.toLowerCase();
      if (seenReq.has(key)) return;
      seenReq.add(key);
      requirements.push(req);
    },
    ambiguity: (phrase, start, end) => {
      if (start < 0 || end > text.length || end <= start) return;
      const key = phrase + '|' + start;
      if (ambiguities.some(a => a.id === key)) return;
      ambiguities.push({
        id: key,
        phrase,
        start,
        end,
        explanation: `"${phrase}" — ${rules.label} vague wording with no measurable criterion stated.`,
        consequence: 'The delivered result may not match the client’s expectations.',
        question: `For "${phrase}", clarify what concrete result is expected.`
      });
    },
    responsibility: (task, owner, start, end) => {
      /* Strip the owner name (plus plural suffixes) from the task text. */
      const ownerPattern = owner.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const cleanTask = task
        .replace(new RegExp(ownerPattern + '(?:ರು|ಗಳು|ों|ों|ो|ी|े|ें|ां|े)?'), '')
        .replace(/^[\s,]+/, '')
        .trim() || task.trim();
      if (!cleanTask) return;
      if (responsibilities.some(r => r.task === cleanTask && r.owner === owner)) return;
      responsibilities.push({
        id: makeId('resp'),
        task: cleanTask,
        owner,
        status: 'confirmed',
        stakeholder: owner,
        evidence: makeEvidence(text, start, end, sourceRef)
      });
      const key = owner.toLowerCase();
      if (!stakeholderByName.has(key)) {
        stakeholderByName.set(key, {
          id: makeId('stakeholder'),
          name: owner,
          evidence: makeEvidence(text, start, end, sourceRef),
          responsibilities: [],
          permissions: []
        });
      }
      const st = stakeholderByName.get(key)!;
      const resp = responsibilities[responsibilities.length - 1];
      if (!st.responsibilities.some(r => r.id === resp.id)) st.responsibilities.push(resp);
    },
    stakeholder: (name, permission, start, end) => {
      const key = name.toLowerCase();
      if (!stakeholderByName.has(key)) {
        stakeholderByName.set(key, {
          id: makeId('stakeholder'),
          name,
          evidence: start !== undefined && end !== undefined ? makeEvidence(text, start, end, sourceRef) : undefined,
          responsibilities: [],
          permissions: []
        });
      }
      const st = stakeholderByName.get(key)!;
      if (permission && !st.permissions.includes(permission)) st.permissions.push(permission);
      if (!st.evidence && start !== undefined && end !== undefined) {
        st.evidence = makeEvidence(text, start, end, sourceRef);
      }
    }
  };

  for (const lineMatch of text.matchAll(/[^\r\n]+/g)) {
    const line = lineMatch[0];
    const lineStart = lineMatch.index ?? 0;
    for (const clause of splitClauses(line, lineStart)) {
      classifyClause(clause, rules, text, emit, seen);
    }
  }

  return { requirements, ambiguities, responsibilities, stakeholders: [...stakeholderByName.values()] };
}

function dedupeMerge(target: Requirement[], incoming: Requirement[]): void {
  const seen = new Set(target.map(r => r.category + '|' + r.text.toLowerCase()));
  for (const r of incoming) {
    const key = r.category + '|' + r.text.toLowerCase();
    if (r.category === 'technology' && r.excluded) {
      const existingIndex = target.findIndex(existing =>
        existing.category === 'technology'
        && !existing.excluded
        && existing.text.toLowerCase() === r.text.toLowerCase()
        && Boolean(existing.evidence && r.evidence
          && existing.evidence.start < r.evidence.end
          && r.evidence.start < existing.evidence.end),
      );
      if (existingIndex >= 0) {
        target[existingIndex] = r;
        seen.add(key);
        continue;
      }
    }
    if (seen.has(key)) continue;
    seen.add(key);
    target.push(r);
  }
}

function mergeStakeholders(target: Stakeholder[], incoming: Stakeholder[]): void {
  for (const s of incoming) {
    const key = s.name.toLowerCase();
    const existing = target.find(t => t.name.toLowerCase() === key);
    if (!existing) { target.push(s); continue; }
    for (const r of s.responsibilities) {
      if (!existing.responsibilities.some(x => x.id === r.id)) existing.responsibilities.push(r);
    }
    for (const p of s.permissions) {
      if (!existing.permissions.includes(p)) existing.permissions.push(p);
    }
    if (!existing.evidence) existing.evidence = s.evidence;
  }
}

/** Run the planned extraction over the full original text. */
export function runExtraction(text: string, plan: ExtractionPlan, sourceRef: string): {
  requirements: Requirement[];
  ambiguities: Ambiguity[];
  responsibilities: Responsibility[];
  stakeholders: Stakeholder[];
} {
  const requirements: Requirement[] = [];
  const ambiguities: Ambiguity[] = [];
  const responsibilities: Responsibility[] = [];
  const stakeholders: Stakeholder[] = [];

  if (plan.supported.includes('en')) {
    requirements.push(...extractRequirements(text, sourceRef));
    ambiguities.push(...findAmbiguities(text));
    const resp = extractResponsibilities(text);
    responsibilities.push(...resp);
    mergeStakeholders(stakeholders, extractStakeholders(text, resp));
  }
  /* One table per language — Hindi rules are never applied to Marathi text. */
  const tables: Array<[string, LocaleRules]> = [
    ['hi', hi], ['mr', mr], ['kn', kn], ['te', te], ['ta', ta], ['ml', ml],
    ['bn', bn], ['gu', gu], ['ar', ar], ['es', es], ['fr', fr], ['de', de],
  ];
  for (const [code, rules] of tables) {
    if (!plan.supported.includes(code)) continue;
    const local = extractLocal(text, rules, sourceRef);
    dedupeMerge(requirements, local.requirements);
    ambiguities.push(...local.ambiguities);
    responsibilities.push(...local.responsibilities);
    mergeStakeholders(stakeholders, local.stakeholders);
  }
  return { requirements, ambiguities, responsibilities, stakeholders };
}

/** Locale used for "was this topic mentioned?" checks — follows the INPUT. */
export function inputMentionLocale(plan: ExtractionPlan): string {
  const nonEn = plan.supported.filter(l => l !== 'en');
  if (plan.supported.includes('en') && nonEn.length > 0) return 'mixed';
  if (nonEn.length === 1) return nonEn[0];
  if (nonEn.length > 1) return 'mixed';
  return 'en';
}
