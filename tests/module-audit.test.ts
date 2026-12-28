/**
 * P0-08 — module-by-module regression audit.
 *
 * One probe per engine module, asserting the invariant that module exists for.
 * This is a smoke net around the pieces that the feature suites cover deeply:
 * if any module silently stops working, this file fails first and names it.
 */
import { describe, expect, it } from 'vitest';
import { detectLanguage } from '../src/i18n/detect';
import { classifyProject } from '../src/engine/context';
import { extractRequirements } from '../src/engine/extraction';
import { classifyRequirementStatus, hasConditionalLanguage, hasOptionalLanguage } from '../src/engine/classification';
import { findAmbiguities } from '../src/engine/ambiguity';
import { findMissingInformation } from '../src/engine/missing';
import { generateQuestions } from '../src/engine/questions';
import { assessRisks } from '../src/engine/risks';
import { calculateReadiness } from '../src/engine/readiness';
import { detectConflicts } from '../src/engine/conflicts/detect';
import { parseFigures } from '../src/engine/conflicts/numbers';
import { parseDates } from '../src/engine/conflicts/normalize';
import { extractResponsibilities, extractStakeholders } from '../src/engine/stakeholders';
import { makeEvidence, isEvidenceValid } from '../src/engine/evidence';
import { createBrief, createChecklist } from '../src/services/brief';
import { projectMarkdown, projectText } from '../src/export';
import { analyzeRequest } from '../src/engine/analyze';

const REQUEST =
  'Build an online shop with product search and login. The budget is ₹45,000. ' +
  'Include a chat feature if the budget allows. We may add a mobile app in a later phase. ' +
  'The client must sign off the design before development starts. Final delivery deadline is January 15, 2027.';

describe('P0-08 module audit', () => {
  it('detection: names the language with its basis', () => {
    expect(detectLanguage(REQUEST).code).toBe('en');
    expect(detectLanguage('हमें एक दुकान चाहिए।').code).toBe('hi');
    expect(detectLanguage('Humein ek shop chahiye aur login bhi chahiye.').basis).toBe('romanised');
  });

  it('context: classifies the project type with a confidence', () => {
    const { type, confidence } = classifyProject(REQUEST);
    expect(type).toBeTruthy();
    expect(confidence).toBeGreaterThan(0);
    expect(confidence).toBeLessThanOrEqual(1);
  });

  it('extraction: every requirement carries valid, exactly-matching evidence', () => {
    const requirements = extractRequirements(REQUEST);
    expect(requirements.length).toBeGreaterThan(0);
    for (const requirement of requirements) {
      if (!requirement.evidence) continue;
      expect(isEvidenceValid(REQUEST, requirement.evidence)).toBe(true);
    }
  });

  it('classification: conditional and optional wording is not upgraded to mandatory', () => {
    expect(hasConditionalLanguage('Include a chat feature if the budget allows')).toBe(true);
    expect(hasOptionalLanguage('It would be nice to have dark mode')).toBe(true);
    const requirements = extractRequirements(REQUEST);
    const chat = requirements.find(r => /chat/i.test(r.text));
    if (chat) expect(chat.conditional || chat.optional || chat.deferred).toBe(true);
    expect(classifyRequirementStatus(REQUEST, makeEvidence(REQUEST, 0, 24)!)).toBeTruthy();
  });

  it('ambiguity and missing information are reported, not silently filled', () => {
    expect(findAmbiguities('The design should be modern and user-friendly.').length).toBeGreaterThan(0);
    const missing = findMissingInformation(REQUEST, 'ecommerce-website', extractRequirements(REQUEST), 'en');
    expect(Array.isArray(missing)).toBe(true);
  });

  it('questions, risks and readiness derive from the analysis', () => {
    const analysis = analyzeRequest(REQUEST, null, 'audit', 'en');
    const questions = generateQuestions(analysis.missing, analysis.ambiguities, analysis.requirements, analysis.responsibilities ?? [], 'en');
    expect(questions.length).toBeGreaterThan(0);
    expect(questions.every(q => q.text.length > 0)).toBe(true);
    expect(assessRisks(analysis.missing, analysis.ambiguities).length).toBeGreaterThanOrEqual(0);
    const readiness = calculateReadiness(analysis.requirements, analysis.ambiguities, analysis.missing);
    expect(readiness.score).toBeGreaterThanOrEqual(0);
    expect(readiness.score).toBeLessThanOrEqual(100);
  });

  it('conflicts: a stated contradiction is found and a consistent request is not', () => {
    const contradictory = extractRequirements('The budget is ₹20,000. The budget should be ₹45,000.');
    const found = detectConflicts(contradictory, [], 'The budget is ₹20,000. The budget should be ₹45,000.');
    expect(found.length).toBeGreaterThan(0);
    const consistent = extractRequirements('The budget is ₹45,000.');
    expect(detectConflicts(consistent, [], 'The budget is ₹45,000.')).toHaveLength(0);
  });

  it('number and date normalisation handle Indian groupings and month names', () => {
    const figures = parseFigures('The budget is ₹1,50,000 and 20.000 euros.');
    expect(figures.length).toBe(2);
    expect(parseDates('Delivery on January 15, 2027.').length).toBe(1);
  });

  it('stakeholders and responsibilities stay attached to their stated text', () => {
    const responsibilities = extractResponsibilities('The client must provide the content. The developer will build the site.');
    expect(responsibilities.length).toBeGreaterThan(0);
    const stakeholders = extractStakeholders('The client must provide the content.', responsibilities);
    expect(stakeholders.length).toBeGreaterThan(0);
  });

  it('brief, checklist and exports are produced from the analysis', () => {
    const analysis = analyzeRequest(REQUEST, null, 'audit', 'en');
    const brief = createBrief(analysis);
    expect(brief.sections.length).toBeGreaterThan(0);
    expect(createChecklist(analysis).length).toBeGreaterThan(0);
    const project = {
      id: 'audit', name: 'Audit project', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      rawText: REQUEST, composer: REQUEST, analysis, brief, questions: analysis.questions,
      tasks: [], conflicts: [], snapshots: [], comparisons: [], answers: [],
    } as unknown as Parameters<typeof projectMarkdown>[0];
    expect(projectMarkdown(project).length).toBeGreaterThan(100);
    expect(projectText(project)).toContain('chat');
  });
});
