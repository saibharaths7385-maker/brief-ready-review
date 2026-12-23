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
import { detectLanguage, extractionSupported } from '../i18n/detect';
import { translateOr } from '../i18n';
import { makeId } from '../utils/id';

const InputSchema = z.string().min(1, 'Paste a client request before analyzing.').max(50000, 'This request is longer than the supported 50,000-character limit.');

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
  const requirements = extractRequirements(originalText, sourceRef);
  const ambiguities = findAmbiguities(originalText);
  const responsibilities = extractResponsibilities(originalText);
  const stakeholders = extractStakeholders(originalText, responsibilities);
  const missing = findMissingInformation(originalText, projectType, requirements);
  const questions = generateQuestions(missing, ambiguities, requirements, responsibilities, locale);
  const detection = detectLanguage(originalText);
  /* Honest multilingual behaviour: when the request is not in a language the
     extraction rules support, say so with a critical clarification question
     instead of silently returning an empty analysis. */
  if (!extractionSupported(detection.code) && !requirements.some(r => r.source === 'client')) {
    questions.unshift({
      id: makeId('q'),
      text: translateOr(locale, 'i18n.extractionUnavailable',
        'This request is not in English, so automatic requirement extraction is not available for it yet. Translate it to English first, or record requirements manually in the message box.'),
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

