import type { Analysis, Brief, BriefSection, ChecklistItem, Requirement } from '../types';
import { makeId } from '../utils/id';

function listRequirements(
  analysis: Analysis,
  categories: Requirement['category'][],
  status?: Requirement['status']
): string {
  const items = analysis.requirements.filter(r =>
    categories.includes(r.category) &&
    r.source === 'client' &&
    (status === undefined || r.status === status)
  );
  if (!items.length) return status === 'unclear' ? 'None detected' : 'Not Provided';
  return items.map(r => {
    const state = r.status === 'unclear' ? ' [Unclear — needs clarification]' : '';
    const optional = r.optional ? ' [Optional — not a commitment]' : '';
    const conditional = r.conditional ? ' [Conditional]' : '';
    const evidence = r.evidence ? ` — Source: “${r.evidence.quote}”` : '';
    return `- ${r.text}${state}${optional}${conditional}${evidence}`;
  }).join('\n');
}

/**
 * Brief generation (Fix K):
 *  - confirmed and unclear requirements are listed in separate sections;
 *  - optional items are labelled as non-commitments, never as mandatory;
 *  - unspecified fields remain honestly marked "Not Provided".
 */
export function createBrief(analysis: Analysis, suggestedTitle = 'Project Brief'): Brief {
  const objective = analysis.requirements.find(r => r.category === 'objective' && r.source === 'client' && r.status === 'confirmed')?.text
    ?? analysis.requirements.find(r => r.category === 'objective' && r.source === 'client')?.text
    ?? 'Not Provided';
  const budget = listRequirements(analysis, ['budget'], 'confirmed') === 'Not Provided' && !analysis.requirements.some(r => r.category === 'budget' && r.source === 'client')
    ? 'Not Provided'
    : listRequirements(analysis, ['budget']);
  const timeline = !analysis.requirements.some(r => r.category === 'timeline' && r.source === 'client')
    ? 'Not Provided'
    : listRequirements(analysis, ['timeline']);
  const audience = listRequirements(analysis, ['audience']);
  const questions = analysis.questions.length ? analysis.questions.map(q => `- [${q.priority}${q.kind ? ` · ${q.kind}` : ''}] ${q.text}`).join('\n') : 'None detected';
  const risks = analysis.risks.length ? analysis.risks.map(r => `- ${r.title} (${r.severity}): ${r.mitigation}`).join('\n') : 'No risks detected by the supported rules';
  const suggestions = analysis.suggestions.map(s => `- ${s}`).join('\n');
  const deliverables = listRequirements(analysis, ['deliverables']);
  const scope = listRequirements(analysis, ['features', 'pages', 'functional', 'constraints']);
  const confirmedAll = listRequirements(analysis, ['objective', 'features', 'pages', 'functional', 'nonfunctional', 'technology', 'platform', 'design', 'content', 'integrations', 'constraints', 'acceptance', 'budget', 'timeline', 'deliverables'], 'confirmed');
  const unclearAll = listRequirements(analysis, ['objective', 'features', 'pages', 'functional', 'nonfunctional', 'technology', 'platform', 'design', 'content', 'integrations', 'constraints', 'acceptance', 'budget', 'timeline', 'deliverables', 'audience'], 'unclear');

  const sections: BriefSection[] = [
    { id: makeId('section'), title: 'Objective', content: objective },
    { id: makeId('section'), title: 'Target audience', content: audience },
    { id: makeId('section'), title: 'Confirmed requirements', content: confirmedAll },
    { id: makeId('section'), title: 'Unclear requirements', content: unclearAll },
    { id: makeId('section'), title: 'Functional requirements', content: listRequirements(analysis, ['features', 'pages', 'functional']) },
    { id: makeId('section'), title: 'Nonfunctional requirements', content: listRequirements(analysis, ['nonfunctional']) },
    { id: makeId('section'), title: 'Scope', content: scope },
    { id: makeId('section'), title: 'Constraints', content: listRequirements(analysis, ['constraints']) },
    { id: makeId('section'), title: 'Deliverables', content: deliverables },
    { id: makeId('section'), title: 'Budget', content: budget },
    { id: makeId('section'), title: 'Timeline', content: timeline },
    { id: makeId('section'), title: 'Unresolved questions', content: questions },
    { id: makeId('section'), title: 'Acceptance criteria', content: listRequirements(analysis, ['acceptance']) },
    { id: makeId('section'), title: 'Risks (assessments)', content: risks },
    { id: makeId('section'), title: 'Suggestions (not client-approved)', content: suggestions }
  ];
  return {
    title: suggestedTitle || 'Project Brief',
    overview: objective === 'Not Provided' ? 'Not Provided' : objective,
    sections
  };
}

/**
 * Checklist rules (Fix K):
 *  - optional requirements never enter the mandatory checklist;
 *  - conditional requirements appear only as low-priority suggestions;
 *  - explicit client deliverables stay distinguishable from derived tasks.
 */
export function createChecklist(analysis: Analysis): ChecklistItem[] {
  return analysis.requirements
    .filter(r => r.source === 'client' && r.status === 'confirmed' && !r.optional &&
      ['features', 'pages', 'functional', 'deliverables', 'acceptance'].includes(r.category))
    .map(r => {
      if (r.conditional) {
        return {
          id: makeId('task'),
          title: r.text,
          description: 'Conditional requirement — confirm the triggering condition with the client before scheduling this work. Not a mandatory commitment.',
          sourceRequirementId: r.id,
          classification: 'suggested' as const,
          priority: 'low' as const,
          verificationCondition: 'Confirm the condition with the client',
          done: false
        };
      }
      return {
        id: makeId('task'),
        title: r.text,
        description: r.category === 'deliverables'
          ? 'Explicitly named by the client. Confirm the original evidence before treating this as a contractual handover.'
          : 'Internal tracking item derived from a confirmed requirement; this task is not an additional contractual commitment.',
        sourceRequirementId: r.id,
        classification: r.category === 'deliverables' ? 'confirmed-deliverable' as const : 'derived-requirement' as const,
        priority: r.category === 'deliverables' || r.category === 'acceptance' ? 'high' as const : 'medium' as const,
        verificationCondition: r.category === 'acceptance' ? r.text : 'Not specified by the client',
        done: false
      };
    });
}
