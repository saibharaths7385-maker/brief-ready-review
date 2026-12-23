/**
 * Multilingual extraction dispatcher.
 *
 * planExtraction() inspects which scripts/languages the request actually
 * contains and decides what the engine may honestly run:
 *   - English-only           → legacy English rules (byte-stable)
 *   - Devanagari / Kannada   → language-specific rule tables (hi.ts / kn.ts)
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
import { kn } from './kn';

export type ExtractionMode = 'english' | 'local' | 'mixed' | 'unsupported';

export interface ExtractionPlan {
  mode: ExtractionMode;
  /** Extraction languages present: subsets of 'en' | 'hi' | 'kn' | 'mr'. */
  supported: string[];
  /** True when non-English scripts exist alongside (or instead of) English. */
  hasDevanagari: boolean;
  hasKannada: boolean;
  hasLatin: boolean;
  /** True when some script has no rules at all (Tamil, Arabic, Bengali …). */
  hasUnsupportedScript: boolean;
}

const DEVANAGARI = /[\u0900-\u097F]/;
const KANNADA = /[\u0C80-\u0CFF]/;
/** Scripts with detection but no extraction rules this round. */
const OTHER_SCRIPTS = /[\u0600-\u06FF\u0B80-\u0BFF\u0D00-\u0D7F\u0980-\u09FF\u0A80-\u0AFF\u0A00-\u0A7F]/;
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
  const hasLatin = LATIN_WORD.test(text);
  const hasUnsupportedScript = OTHER_SCRIPTS.test(text);

  const supported: string[] = [];
  if (hasDevanagari) supported.push(docCode === 'mr' ? 'mr' : 'hi');
  if (hasKannada) supported.push('kn');
  const englishish = docCode === 'en' || docCode === 'unknown';
  if (hasLatin && (englishish || hasDevanagari || hasKannada)) supported.push('en');

  if (supported.length === 0) {
    return { mode: 'unsupported', supported, hasDevanagari, hasKannada, hasLatin, hasUnsupportedScript };
  }
  const nonEnglish = supported.filter(l => l !== 'en');
  if (nonEnglish.length === 0) {
    return { mode: 'english', supported, hasDevanagari, hasKannada, hasLatin, hasUnsupportedScript };
  }
  if (supported.length === 1) {
    return { mode: 'local', supported, hasDevanagari, hasKannada, hasLatin, hasUnsupportedScript };
  }
  return { mode: 'mixed', supported, hasDevanagari, hasKannada, hasLatin, hasUnsupportedScript };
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
  if (plan.supported.includes('hi') || plan.supported.includes('mr')) {
    const local = extractLocal(text, hi, sourceRef);
    dedupeMerge(requirements, local.requirements);
    ambiguities.push(...local.ambiguities);
    responsibilities.push(...local.responsibilities);
    mergeStakeholders(stakeholders, local.stakeholders);
  }
  if (plan.supported.includes('kn')) {
    const local = extractLocal(text, kn, sourceRef);
    dedupeMerge(requirements, local.requirements);
    ambiguities.push(...local.ambiguities);
    responsibilities.push(...local.responsibilities);
    mergeStakeholders(stakeholders, local.stakeholders);
  }
  return { requirements, ambiguities, responsibilities, stakeholders };
}

/** Locale used for "was this topic mentioned?" checks — follows the INPUT. */
export function inputMentionLocale(plan: ExtractionPlan): 'en' | 'hi' | 'kn' | 'mixed' {
  const nonEn = plan.supported.filter(l => l !== 'en');
  if (plan.supported.includes('en') && nonEn.length > 0) return 'mixed';
  if (nonEn.includes('kn') && nonEn.length === 1) return 'kn';
  if (nonEn.length > 0) return 'hi'; // hi or mr (Devanagari)
  return 'en';
}
