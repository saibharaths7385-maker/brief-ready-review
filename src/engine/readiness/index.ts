import type { Ambiguity, MissingItem, Readiness, Requirement } from '../../types';

/**
 * Readiness = information completeness, never a success probability.
 *
 * Scoring rules (documented in docs/scoring-rules.md):
 *
 * Criteria (100 possible points):
 *   1. Objective clarity ............ 15 pts — confirmed, non-optional objective
 *   2. Scope clarity ................ 20 pts — confirmed constraint/deliverable = 20;
 *                                      else ≥3 confirmed features = 10; else 0
 *   3. Feature detail ............... 15 pts — ≥3 confirmed features = 15;
 *                                      1–2 = 8; 0 = 0
 *   4. Budget availability .......... 10 pts — confirmed, non-optional budget
 *   5. Timeline clarity ............. 10 pts — confirmed, non-optional timeline
 *   6. Acceptance criteria .......... 15 pts — confirmed, non-optional acceptance
 *   7. Ambiguity .................... 10 pts — 0 when no requirements exist at all
 *                                      (empty input must score 0); otherwise
 *                                      10 − 2 per vague phrase, floored at 0
 *   8. Project context ............... 5 pts — confirmed audience or platform
 *
 * Penalties (subtracted after the criteria total):
 *   • −3 pts per unresolved critical information gap (context-specific
 *     essential requirements included), capped at 15.
 *   • −2 pts per unclear client requirement, capped at 10.
 *
 * Optional requirements never earn points. Final score is clamped to 0–100.
 */
export function calculateReadiness(
  requirements: Requirement[],
  ambiguities: Ambiguity[],
  missing: MissingItem[]
): Readiness {
  const confirmed = (category: Requirement['category']) =>
    requirements.some(r => r.category === category && r.status === 'confirmed' && r.source === 'client' && !r.optional);
  const featureCount = requirements.filter(r =>
    ['features', 'pages', 'functional'].includes(r.category) && r.status === 'confirmed' && r.source === 'client' && !r.optional
  ).length;
  const hasAnyRequirement = requirements.length > 0;
  const constraints = confirmed('constraints') || confirmed('deliverables');

  const criteria = [
    {
      name: 'Objective clarity', possible: 15,
      earned: confirmed('objective') ? 15 : 0,
      explanation: confirmed('objective') ? 'An explicit objective was found.' : 'State the intended project outcome.'
    },
    {
      name: 'Scope clarity', possible: 20,
      earned: constraints ? 20 : featureCount >= 3 ? 10 : 0,
      explanation: constraints ? 'A scope constraint or deliverable is stated.' : featureCount >= 3 ? 'Several features are named, but scope boundaries are not explicit.' : 'Define inclusions, exclusions, or concrete deliverables.'
    },
    {
      name: 'Feature detail', possible: 15,
      earned: featureCount >= 3 ? 15 : featureCount > 0 ? 8 : 0,
      explanation: featureCount >= 3 ? 'Multiple features or pages are stated.' : featureCount > 0 ? 'Some features are stated; list remaining essential behavior.' : 'List the essential features.'
    },
    {
      name: 'Budget availability', possible: 10,
      earned: confirmed('budget') ? 10 : 0,
      explanation: confirmed('budget') ? 'A budget amount or range is stated.' : 'Add a budget range or maximum.'
    },
    {
      name: 'Timeline clarity', possible: 10,
      earned: confirmed('timeline') ? 10 : 0,
      explanation: confirmed('timeline') ? 'A date or duration is stated.' : 'Add a delivery date or window.'
    },
    {
      name: 'Acceptance criteria', possible: 15,
      earned: confirmed('acceptance') ? 15 : 0,
      explanation: confirmed('acceptance') ? 'Completion criteria are stated.' : 'Define how completion will be reviewed.'
    },
    {
      name: 'Ambiguity', possible: 10,
      earned: hasAnyRequirement ? Math.max(0, 10 - Math.min(10, ambiguities.length * 2)) : 0,
      explanation: !hasAnyRequirement
        ? 'No requirements were extracted, so no ambiguity credit applies.'
        : ambiguities.length ? `${ambiguities.length} vague phrase(s) need clarification.` : 'No detected vague phrases in the supported vocabulary.'
    },
    {
      name: 'Project context', possible: 5,
      earned: confirmed('audience') || confirmed('platform') ? 5 : 0,
      explanation: confirmed('audience') || confirmed('platform') ? 'Audience or platform context is stated.' : 'Specify target users or platform.'
    }
  ];

  const criticalMissing = missing.filter(m => m.importance === 'critical').length;
  const unclearCount = requirements.filter(r => r.status === 'unclear' && r.source === 'client').length;
  const criticalPenalty = Math.min(15, criticalMissing * 3);
  const unclearPenalty = Math.min(10, unclearCount * 2);

  const raw = criteria.reduce((sum, item) => sum + item.earned, 0) - criticalPenalty - unclearPenalty;
  const score = Math.max(0, Math.min(100, raw));

  const deductions = [
    ...criteria.filter(item => item.earned < item.possible)
      .map(item => `${item.possible - item.earned} points: ${item.explanation}`),
    ...(criticalMissing ? [`${criticalPenalty} points: ${criticalMissing} critical information gap(s) remain, including context-specific essentials.`] : []),
    ...(unclearCount ? [`${unclearPenalty} points: ${unclearCount} unclear requirement(s) still need clarification.`] : [])
  ];

  return {
    score,
    criteria,
    deductions,
    disclaimer: 'This score measures information completeness using the documented rules. It is not a probability of project success.'
  };
}

