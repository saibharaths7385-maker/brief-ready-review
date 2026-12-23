import { z } from 'zod';
import type { Analysis, ProjectType } from '../types';
import { classifyProject } from './context';
import { extractRequirements } from './extraction';
import { findAmbiguities } from './ambiguity';
import { findMissingInformation } from './missing';
import { generateQuestions } from './questions';
import { calculateReadiness } from './readiness';
import { assessRisks } from './risks';
import { extractResponsibilities, extractStakeholders } from './stakeholders';
import { detectLanguage } from '../i18n/detect';
import { translateOr } from '../i18n';
import { planExtraction, runExtraction, inputMentionLocale } from './multilingual';
import { makeId } from '../utils/id';

const InputSchema = z.string().min(1, 'Paste a client request before analyzing.').max(50000, 'This request is longer than the supported 50,000-character limit.');

const SUPPORTED_LIST = 'English, हिन्दी (Hindi), ಕನ್ನಡ (Kannada)';

export function analyzeRequest(
  originalText: string,
  projectTypeOverride?: ProjectType | null,
  sourceRef = 'original-client-message',
  locale: string = 'en'
): Analysis {
  const parsed = InputSchema.safeParse(originalText.trim());
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? 'Please enter a request.');
  const inferred = classifyProject(originalText);
  const projectType = projectTypeOverride ?? inferred.type;
  const detection = detectLanguage(originalText);
  const plan = planExtraction(originalText, detection.code);

  /* ── Unsupported language: never fabricate an analysis ───────────────
     No requirements, no missing-information spam, no risk assessments —
     one critical question that says exactly what happened. */
  if (plan.mode === 'unsupported') {
    return {
      projectType,
      detectedLanguage: detection,
      extractionLanguage: 'unsupported',
      confidence: projectTypeOverride ? 1 : inferred.confidence,
      requirements: [],
      ambiguities: [],
      missing: [],
      questions: [{
        id: makeId('q'),
        text: translateOr(locale, 'i18n.extractionUnavailable',
          `This request is not in a supported extraction language (supported: ${SUPPORTED_LIST}). Nothing was extracted — add requirements manually or paste a supported-language translation.`),
        priority: 'critical',
        kind: 'missing'
      }],
      risks: [],
      readiness: {
        score: 0,
        criteria: [],
        deductions: [],
        disclaimer: `Analysis unavailable: unsupported input language. Supported extraction languages: ${SUPPORTED_LIST}.`
      },
      suggestions: [],
      stakeholders: [],
      responsibilities: []
    };
  }

  /* ── Planned extraction: English legacy path stays byte-stable; hi/kn
     (and mixed input) run the language rule tables and merge results. ── */
  let requirements: Analysis['requirements'];
  let ambiguities: Analysis['ambiguities'];
  let responsibilities: Analysis['responsibilities'];
  let stakeholders: Analysis['stakeholders'];

  if (plan.mode === 'english') {
    requirements = extractRequirements(originalText, sourceRef);
    ambiguities = findAmbiguities(originalText);
    responsibilities = extractResponsibilities(originalText);
    stakeholders = extractStakeholders(originalText, responsibilities);
  } else {
    const merged = runExtraction(originalText, plan, sourceRef);
    requirements = merged.requirements;
    ambiguities = merged.ambiguities;
    responsibilities = merged.responsibilities;
    stakeholders = merged.stakeholders;
  }

  /* Missing-info "mentioned?" checks follow the INPUT language so a Hindi
     budget mention is not reported as missing just because it is not English. */
  const missing = findMissingInformation(originalText, projectType, requirements, inputMentionLocale(plan));
  const questions = generateQuestions(missing, ambiguities, requirements, responsibilities, locale);

  /* Supported language, but no rule matched: say so instead of pretending
     the request has no requirements. */
  if (!requirements.some(r => r.source === 'client')) {
    questions.unshift({
      id: makeId('q'),
      text: translateOr(locale, 'i18n.nothingExtracted',
        'No requirements could be extracted from this text yet — add them manually or add more detail to the request.'),
      priority: 'critical',
      kind: 'missing'
    });
  }

  const readiness = calculateReadiness(requirements, ambiguities, missing);
  const risks = assessRisks(missing, ambiguities);
  const suggestions = [
    'Suggestion — agree on measurable acceptance criteria for the most important features.',
    'Suggestion — record scope exclusions and how new requests will be approved.',
    'Suggestion — identify who supplies content, reviews work, and approves delivery.'
  ];
  return {
    projectType,
    detectedLanguage: detection,
    extractionLanguage: plan.supported.join('+'),
    confidence: projectTypeOverride ? 1 : inferred.confidence,
    requirements,
    ambiguities,
    missing,
    questions,
    risks,
    readiness,
    suggestions,
    stakeholders,
    responsibilities
  };
}
