import { describe, expect, it } from 'vitest';
import { analyzeRequest } from '../src/engine/analyze';
import { detectConflicts, applyConflictResolution, restoreConflictResolution } from '../src/engine/conflicts';
import type { Analysis, ConflictRecord } from '../src/types';

const HOSPITAL = 'Build a hospital appointment booking website using React. The budget must not exceed ₹50,000. Patients must register before booking appointments. However, patients must also be allowed to book appointments without registering. The website must not store patient medical records. Include permanent storage of patient medical records. Deliver the project within 15 days. The final delivery deadline is 30 days after project commencement.';
const analyze = (message: string) => analyzeRequest(message, null, 'hospital-regression');
const detect = (analysis: Analysis, source: string) => detectConflicts(analysis.requirements, analysis.responsibilities ?? [], source);
const sides = (conflict: ConflictRecord) => [conflict.first.text, conflict.second.text].sort();
const storage = (conflict: ConflictRecord) => sides(conflict).every(text => /stor(?:e|age)/i.test(text) && /medical records/i.test(text));
const registration = (conflict: ConflictRecord) => sides(conflict).every(text => /register/i.test(text));

describe('full hospital request conflict detection', () => {
  it('finds exactly two confirmed action contradictions and one potential deadline conflict', () => {
    const analysis = analyze(HOSPITAL);
    const conflicts = detect(analysis, HOSPITAL);
    expect(conflicts).toHaveLength(3);
    const confirmed = conflicts.filter(c => c.certainty === 'confirmed');
    expect(confirmed).toHaveLength(2);
    expect(confirmed.filter(storage)).toHaveLength(1);
    expect(confirmed.filter(registration)).toHaveLength(1);
    expect(conflicts.filter(c => c.type === 'timeline' && c.certainty === 'potential')).toHaveLength(1);
    const data = confirmed.find(storage)!;
    expect(sides(data)).toEqual(['must not store patient medical records', 'permanent storage of patient medical records'].sort());
    for (const c of conflicts) {
      for (const side of [c.first, c.second]) {
        expect(side.evidence).toBeDefined();
        expect(HOSPITAL.slice(side.evidence!.start, side.evidence!.end)).toBe(side.evidence!.quote);
        expect(side.text).not.toMatch(/^(Patients|The website)$/i);
        expect(analysis.requirements.some(r => r.id === side.requirementId)).toBe(true);
      }
    }
  });

  it.each([storage, registration])('resolves, restores and resolves again without removing unrelated requirements (%#)', matcher => {
    const analysis = analyze(HOSPITAL);
    const conflict = detect(analysis, HOSPITAL).find(matcher)!;
    expect(conflict).toBeDefined();
    for (const choice of ['first', 'second'] as const) {
      const losing = choice === 'first' ? conflict.second : conflict.first;
      const accepted = applyConflictResolution(analysis, conflict, choice);
      expect(accepted.needsManualReview).toBe(false);
      expect(accepted.removed).toEqual([losing.requirementId]);
      const remaining = analysis.requirements.filter(r => r.id !== losing.requirementId).map(r => r.id).sort();
      expect(accepted.requirements.map(r => r.id).sort()).toEqual(remaining);
      const resolved: ConflictRecord = {
        ...conflict, status: 'resolved',
        resolution: { choice, at: '2026-12-29T00:00:00Z', removedRequirements: accepted.removedRequirements, removedResponsibilities: accepted.removedResponsibilities },
      };
      const acceptedState = { ...analysis, requirements: accepted.requirements, responsibilities: accepted.responsibilities };
      const restored = restoreConflictResolution(acceptedState, resolved);
      expect(restored.needsManualReview).toBe(false);
      expect(restored.changed).toBe(true);
      expect(restored.requirements.map(r => r.id).sort()).toEqual(analysis.requirements.map(r => r.id).sort());
      const reapplied = applyConflictResolution({ ...analysis, requirements: restored.requirements, responsibilities: restored.responsibilities }, resolved, choice);
      expect(reapplied.needsManualReview).toBe(false);
      expect(reapplied.removed).toEqual([losing.requirementId]);
      expect(reapplied.requirements.map(r => r.id).sort()).toEqual(remaining);
    }
  });

  it.each([
    'Build a website for patients. The website must not store patient medical records.',
    'Build a website for patients. Do not store patient medical records. Include booking data storage.',
    'Do not store customer data. Include permanent storage of payment records.',
  ])('does not confuse unrelated audiences, platforms or data subjects: %s', input => {
    expect(detect(analyze(input), input)).toHaveLength(0);
  });
});
