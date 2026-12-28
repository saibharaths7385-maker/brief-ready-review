import { describe, expect, it } from 'vitest';
import { analyzeRequest } from '../src/engine/analyze';
import {
  applyConflictResolution, detectConflicts, mergeConflictRecords,
  replayConflictResolutions, restoreConflictResolution,
} from '../src/engine/conflicts';
import { ConflictRecordSchema } from '../src/storage/schema';
import { createChecklist } from '../src/services/brief';
import type { Requirement } from '../src/types';

const analyze = (text: string, locale = 'en') =>
  analyzeRequest(text, null, 'round3-regression', locale);

const has = (items: Requirement[], category: Requirement['category'], re: RegExp) =>
  items.some((item) => item.category === category && re.test(item.text));

describe('Round 3 submission regressions', () => {
  it.each([
    ['English maximum', 'The budget must not exceed ₹25,000 including hosting.', '25,000'],
    ['Hindi maximum', 'Budget ₹10,000 से ज्यादा नहीं होना चाहिए, hosting सहित।', '10,000'],
    ['Kannada maximum', 'ಬಜೆಟ್ ₹15,000 ಮೀರಬಾರದು, hosting ಸೇರಿ.', '15,000'],
  ])('%s is a confirmed maximum budget with source-faithful evidence', (_name, input, amount) => {
    const result = analyze(input);
    const budgets = result.requirements.filter((r) => r.category === 'budget');
    expect(budgets.some((r) => r.status === 'confirmed' && r.text.includes(amount))).toBe(true);
    expect(result.requirements.some((r) => r.excluded && r.text.includes(amount))).toBe(false);
    expect(result.requirements.some((r) => r.category === 'features' && r.text.includes(amount))).toBe(false);
    expect(result.requirements.some((r) => r.category === 'features' && /hosting/i.test(r.text))).toBe(false);
    for (const requirement of budgets) {
      const evidence = requirement.evidence;
      if (evidence) {
        expect(input.slice(evidence.start, evidence.end)).toBe(evidence.quote);
      }
    }
  });

  it.each([
    ['English', 'Use React, not Angular.'],
    ['Hindi', 'React इस्तेमाल करो, Angular नहीं।'],
    ['Kannada', 'React ಬಳಸಬೇಕು, Angular ಬಳಸಬಾರದು.'],
  ])('%s mixed-language technology polarity keeps React and excludes Angular', (_name, input) => {
    const { requirements } = analyze(input);
    expect(requirements.some((r) => r.category === 'technology' && /React/i.test(r.text) && r.status === 'confirmed')).toBe(true);
    expect(requirements.some((r) => r.excluded && /Angular/i.test(r.text) && !/React/i.test(r.text))).toBe(true);
    expect(requirements.some((r) => r.category === 'technology' && /Angular/i.test(r.text) && !r.excluded)).toBe(false);
  });

  it('records explicit audiences and identifies a website as a web platform only', () => {
    const input = 'Build a website for patients. Admins manage appointments; college students browse available clinics.';
    const result = analyze(input);
    const { requirements } = result;
    for (const audience of ['patients', 'Admins', 'college students']) {
      expect(requirements.some((r) => r.category === 'audience' && new RegExp(audience, 'i').test(r.text))).toBe(true);
    }
    expect(requirements.some((r) => r.category === 'platform' && /web/i.test(r.text))).toBe(true);
    expect(requirements.some((r) => r.category === 'platform' && /browser|mobile|desktop|device/i.test(r.text))).toBe(false);
    expect(result.missing.some((item) => item.key === 'platform')).toBe(true);
    expect(analyze('Build a website for patients. The site must support Chrome and Safari.').missing.some((item) => item.key === 'platform')).toBe(false);
  });

  it('keeps an audience-linked action as functional behavior', () => {
    const { requirements } = analyze('Customers can track their orders in the portal.');
    expect(requirements.some((item) => item.category === 'audience' && /customers/i.test(item.text))).toBe(true);
    expect(requirements.some((item) => item.category === 'functional' && /track their orders/i.test(item.text))).toBe(true);
  });

  it.each([
    ['Marathi', 'हे संकेतस्थळ रुग्णांसाठी आहे.', 'रुग्ण'],
    ['Telugu', 'ఈ వెబ్‌సైట్ రోగుల కోసం.', 'రోగుల'],
    ['Tamil', 'இந்த தளம் நோயாளிகளுக்காக.', 'நோயாளி'],
    ['Malayalam', 'ഈ വെബ്സൈറ്റ് രോഗികൾക്ക് വേണ്ടി.', 'രോഗി'],
    ['Bengali', 'এই ওয়েবসাইট রোগীদের জন্য।', 'রোগী'],
    ['Gujarati', 'આ વેબસાઇટ દર્દી માટે છે.', 'દર્દી'],
    ['Arabic', 'هذا الموقع للمرضى.', 'للمرضى'],
    ['Spanish', 'La aplicación es para pacientes.', 'pacientes'],
    ['French', 'Application pour les patients.', 'patients'],
    ['German', 'Die App ist für Patienten.', 'Patienten'],
  ])('extracts an explicit %s audience using source-language evidence', (_language, input, audience) => {
    const result = analyze(input);
    const requirement = result.requirements.find((item) =>
      item.category === 'audience' && item.text.includes(audience)
    );
    expect(requirement, `${result.extractionLanguage}: ${JSON.stringify(result.requirements.map(({ category, text }) => ({ category, text })))}`).toBeDefined();
    expect(requirement?.evidence).toBeDefined();
    expect(input.slice(requirement!.evidence!.start, requirement!.evidence!.end)).toBe(requirement!.evidence!.quote);
  });

  it.each([
    ['English', 'Attendance falls below 75%, send an alert.'],
    ['Hindi', 'Attendance 75% से कम होने पर alert मिलना चाहिए।'],
    ['Kannada', 'Attendance 75% ಕ್ಕಿಂತ ಕಡಿಮೆಯಾದಾಗ notification ಕಳುಹಿಸಬೇಕು.'],
  ])('%s attendance threshold remains a measurable functional action', (_name, input) => {
    const { requirements } = analyze(input);
    expect(requirements.some((r) =>
      r.category === 'functional'
      && /75\s*%/.test(r.text)
      && /alert|notification/i.test(r.text)
      && /below|less|कम|ಕ್ಕಿಂತ ಕಡಿಮೆ/i.test(r.text)
    )).toBe(true);
    expect(requirements.some((r) => r.category === 'objective' && /attendance/i.test(r.text))).toBe(false);
  });

  it('classifies a two-second load target as performance, not a project objective', () => {
    const analysis = analyze('The page must load within 1 second.');
    const { requirements } = analysis;
    expect(requirements.some((r) => r.category === 'nonfunctional' && /1 second/i.test(r.text))).toBe(true);
    expect(requirements.some((r) => r.category === 'objective' && /1 second/i.test(r.text))).toBe(false);
    expect(createChecklist(analysis).some((item) => /1 second/i.test(item.title))).toBe(true);
  });

  it('separates approval dependencies from operational triggers', () => {
    const { requirements } = analyze('Import records after management approval. Send an alert when attendance drops below 75%.');
    const approval = requirements.find((r) => /management approval/i.test(r.text));
    const trigger = requirements.find((r) => /75%/i.test(r.text));
    expect(approval?.conditionKind).toBe('approval');
    expect(trigger?.conditionKind).toBe('operational');
  });

  it('deduplicates repeated scope without dropping complementary relationship details', () => {
    const { requirements } = analyze('Patients can book appointments. Patients must register before booking appointments. Patients can book appointments.');
    expect(requirements.filter((r) => /book appointments/i.test(r.text))).toHaveLength(1);
    expect(requirements.some((r) => /register before booking/i.test(r.text))).toBe(true);
    expect(requirements.some((r) => r.category === 'audience' && /patients/i.test(r.text))).toBe(true);
  });

  it('does not award readiness twice for repeated budget or audience statements', () => {
    const once = analyze('A booking website for patients. Budget must not exceed ₹25,000.');
    const repeated = analyze('A booking website for patients. A booking website for patients. Budget must not exceed ₹25,000. Budget must not exceed ₹25,000.');
    expect(repeated.readiness.score).toBe(once.readiness.score);
  });

  it.each([
    ['registration before booking', 'Patients must register before booking appointments. Patients can book appointments without registering.'],
    ['prohibited vs required storage', 'Do not store patient records. Patient records must be stored for booking history.'],
  ])('detects an explicit %s contradiction with exact evidence', (_name, input) => {
    const result = analyze(input);
    const conflicts = detectConflicts(result.requirements, result.responsibilities ?? [], input);
    expect(conflicts.length).toBeGreaterThan(0);
    for (const conflict of conflicts) {
      expect(conflict.explanation).toBeTruthy();
      expect(conflict.question).toBeTruthy();
      expect(conflict.severity).toMatch(/high|medium|low/);
      for (const side of [conflict.first, conflict.second]) {
        expect(side.evidence).toBeDefined();
        expect(input.slice(side.evidence!.start, side.evidence!.end)).toBe(side.evidence!.quote);
      }
    }
  });

  it('does not report a second registration conflict from a partial permission requirement', () => {
    const input = 'Patients must register before booking appointments. Patients must also be allowed to book without registering.';
    const result = analyze(input);
    const conflicts = detectConflicts(result.requirements, result.responsibilities ?? [], input);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].certainty).toBe('confirmed');
    for (const side of [conflicts[0].first, conflicts[0].second]) {
      expect(side.evidence).toBeDefined();
      expect(input.slice(side.evidence!.start, side.evidence!.end)).toBe(side.evidence!.quote);
    }
  });

  it('does not label a possible earlier milestone and later final deadline as definite contradiction', () => {
    const input = 'Deliver within 15 days. The final deadline is 30 days.';
    const result = analyze(input);
    const conflicts = detectConflicts(result.requirements, result.responsibilities ?? [], input);
    expect(conflicts.some((conflict) =>
      conflict.type === 'timeline' && conflict.certainty !== 'confirmed'
    )).toBe(true);
  });

  it('keeps requirement IDs stable for the same project and source statement', () => {
    const input = 'A booking website for patients. Budget must not exceed ₹25,000.';
    const first = analyze(input).requirements.map((r) => r.id).sort();
    const second = analyze(input).requirements.map((r) => r.id).sort();
    expect(second).toEqual(first);
  });

  it('resolves, persists, reopens, restores, and safely resolves the same conflict again', () => {
    const input = 'Patients must register before booking appointments. Patients can book appointments without registering.';
    const analysis = analyze(input);
    const conflict = detectConflicts(analysis.requirements, analysis.responsibilities ?? [], input)
      .find((item) => /register|registration/i.test(`${item.first.text} ${item.second.text}`));
    expect(conflict).toBeDefined();
    const both = applyConflictResolution(analysis, conflict!, 'both');
    expect(both.needsManualReview).toBe(true);
    expect(both.changed).toBe(false);
    const applied = applyConflictResolution(analysis, conflict!, 'first');
    expect(applied.needsManualReview).toBe(false);
    expect(applied.removedRequirements).toHaveLength(1);
    const persistedConflict = {
      ...conflict!,
      status: 'resolved' as const,
      resolution: {
        choice: 'first' as const,
        at: new Date().toISOString(),
        removedRequirements: applied.removedRequirements,
        removedResponsibilities: applied.removedResponsibilities,
      },
      history: [{ at: new Date().toISOString(), status: 'resolved' as const, choice: 'first' as const }],
    };
    expect(ConflictRecordSchema.safeParse(persistedConflict).success).toBe(true);
    expect(mergeConflictRecords([persistedConflict], [conflict!])[0].resolution).toEqual(persistedConflict.resolution);

    const accepted = { ...analysis, requirements: applied.requirements, responsibilities: applied.responsibilities };
    const reopened = restoreConflictResolution(accepted, persistedConflict);
    expect(reopened.needsManualReview).toBe(false);
    expect(reopened.changed).toBe(true);
    expect(reopened.requirements.some((item) => item.id === applied.removed[0])).toBe(true);

    const replayed = replayConflictResolutions(
      { ...analysis, requirements: reopened.requirements, responsibilities: reopened.responsibilities },
      [persistedConflict],
    );
    expect(replayed.conflicts[0].status).toBe('resolved');
    expect(replayed.analysis.requirements.some((item) => item.id === applied.removed[0])).toBe(false);
    const repeated = applyConflictResolution(
      { ...analysis, requirements: replayed.analysis.requirements, responsibilities: replayed.analysis.responsibilities },
      persistedConflict,
      'first',
    );
    expect(repeated.needsManualReview).toBe(false);
    expect(repeated.changed).toBe(false);
  });
});
