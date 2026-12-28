import type { Analysis, Brief, BriefSection, ChecklistItem, Requirement } from '../types';
import { makeId } from '../utils/id';
import { translateOr } from '../i18n';

function listRequirements(
  analysis: Analysis,
  categories: Requirement['category'][],
  lang: string,
  status?: Requirement['status']
): string {
  const tt = (key: string, fallback: string) => translateOr(lang, key, fallback);
  const items = analysis.requirements.filter(r =>
    categories.includes(r.category) &&
    r.source === 'client' &&
    (status === undefined || r.status === status)
  );
  if (!items.length) return status === 'unclear' ? tt('brief.label.none', 'None detected') : tt('brief.label.notProvided', 'Not Provided');
  return items.map(r => {
    const state = r.status === 'unclear' ? tt('brief.label.unclear', ' [Unclear — needs clarification]') : '';
    const optional = r.optional ? tt('brief.label.optional', ' [Optional — not a commitment]') : '';
    const conditional = r.conditional ? tt('brief.label.conditional', ' [Conditional]') : '';
    /* A ruling-out must never read like a request. */
    const excluded = r.excluded ? tt('brief.label.excluded', ' [Excluded — the client ruled this out]') : '';
    /* A spoken figure ("twenty thousand") is shown with what it was read as,
       beside the untouched wording. */
    const amount = r.interpretedAmount
      ? `\n    ${tt('brief.label.readAs', 'Read as')} ${r.interpretedAmount.display}`
        + (r.interpretedAmount.assumed ? tt('brief.label.assumedCurrency', ' (no currency was spoken — rupees assumed; confirm with the client)') : '')
      : '';
    const evidence = r.evidence ? `${tt('brief.label.source', ' — Source: ')}“${r.evidence.quote}”` : '';
    return `- ${r.text}${excluded}${state}${optional}${conditional}${amount}${evidence}`;
  }).join('\n');
}

/**
 * Brief generation (Fix K):
 *  - confirmed and unclear requirements are listed in separate sections;
 *  - optional items are labelled as non-commitments, never as mandatory;
 *  - unspecified fields remain honestly marked "Not Provided".
 */
export function createBrief(analysis: Analysis, suggestedTitle = 'Project Brief', lang: string = 'en'): Brief {
  const tt = (key: string, fallback: string) => translateOr(lang, key, fallback);
  const objective = analysis.requirements.find(r => r.category === 'objective' && r.source === 'client' && r.status === 'confirmed')?.text
    ?? analysis.requirements.find(r => r.category === 'objective' && r.source === 'client')?.text
    ?? tt('brief.label.notProvided', 'Not Provided');
  const budget = listRequirements(analysis, ['budget'], lang, 'confirmed') === tt('brief.label.notProvided', 'Not Provided') && !analysis.requirements.some(r => r.category === 'budget' && r.source === 'client')
    ? 'Not Provided'
    : listRequirements(analysis, ['budget'], lang);
  const timeline = !analysis.requirements.some(r => r.category === 'timeline' && r.source === 'client')
    ? 'Not Provided'
    : listRequirements(analysis, ['timeline'], lang);
  const audience = listRequirements(analysis, ['audience'], lang);
  const questions = analysis.questions.length ? analysis.questions.map(q => `- [${q.priority}${q.kind ? ` · ${q.kind}` : ''}] ${q.text}`).join('\n') : tt('brief.label.none', 'None detected');
  const risks = analysis.risks.length ? analysis.risks.map(r => `- ${r.title} (${r.severity}): ${r.mitigation}`).join('\n') : 'No risks detected by the supported rules';
  const suggestions = analysis.suggestions.map(s => `- ${s}`).join('\n');
  const deliverables = listRequirements(analysis, ['deliverables'], lang);
  const scope = listRequirements(analysis, ['features', 'pages', 'functional', 'constraints'], lang);
  const confirmedAll = listRequirements(analysis, ['objective', 'features', 'pages', 'functional', 'nonfunctional', 'technology', 'platform', 'design', 'content', 'integrations', 'constraints', 'acceptance', 'budget', 'timeline', 'deliverables', 'commercial', 'responsibility'], lang, 'confirmed');
  const unclearAll = listRequirements(analysis, ['objective', 'features', 'pages', 'functional', 'nonfunctional', 'technology', 'platform', 'design', 'content', 'integrations', 'constraints', 'acceptance', 'budget', 'timeline', 'deliverables', 'audience', 'commercial', 'responsibility'], lang, 'unclear');
  const commercial = listRequirements(analysis, ['commercial'], lang);
  const stakeholderLines = (analysis.stakeholders ?? []).length
    ? (analysis.stakeholders ?? []).map(s => {
        const resp = s.responsibilities.map(r => `    — ${r.task} (${r.status})`).join('\n');
        const perms = s.permissions.length ? `\n    Permissions: ${s.permissions.join('; ')}` : '';
        return `- ${s.name}${resp ? `\n  Responsibilities:${resp}` : ''}${perms}`;
      }).join('\n')
    : tt('brief.label.none', 'None detected');
  const responsibilityLines = (analysis.responsibilities ?? []).length
    ? (analysis.responsibilities ?? []).map(r =>
        `- ${r.task} → ${r.owner ?? tt('brief.label.undecided', 'UNDECIDED')}${r.status === 'unresolved' ? tt('brief.label.unresolved', ' [Unresolved — needs a decision]') : ''}`).join('\n')
    : tt('brief.label.none', 'None detected');

  const sections: BriefSection[] = [
    { id: makeId('section'), title: tt('brief.section.objective', 'Objective'), content: objective },
    { id: makeId('section'), title: tt('brief.section.audience', 'Target audience'), content: audience },
    { id: makeId('section'), title: tt('brief.section.confirmed', 'Confirmed requirements'), content: confirmedAll },
    { id: makeId('section'), title: tt('brief.section.unclear', 'Unclear requirements'), content: unclearAll },
    { id: makeId('section'), title: tt('brief.section.functional', 'Functional requirements'), content: listRequirements(analysis, ['features', 'pages', 'functional'], lang) },
    { id: makeId('section'), title: tt('brief.section.nonfunctional', 'Nonfunctional requirements'), content: listRequirements(analysis, ['nonfunctional'], lang) },
    { id: makeId('section'), title: tt('brief.section.scope', 'Scope'), content: scope },
    { id: makeId('section'), title: tt('brief.section.constraints', 'Constraints'), content: listRequirements(analysis, ['constraints'], lang) },
    { id: makeId('section'), title: tt('brief.section.deliverables', 'Deliverables'), content: deliverables },
    { id: makeId('section'), title: tt('brief.section.budget', 'Budget'), content: budget },
    { id: makeId('section'), title: tt('brief.section.commercial', 'Commercial terms'), content: commercial },
    { id: makeId('section'), title: tt('brief.section.stakeholders', 'Stakeholders'), content: stakeholderLines },
    { id: makeId('section'), title: tt('brief.section.responsibilities', 'Responsibilities'), content: responsibilityLines },
    { id: makeId('section'), title: tt('brief.section.timeline', 'Timeline'), content: timeline },
    { id: makeId('section'), title: tt('brief.section.questions', 'Unresolved questions'), content: questions },
    { id: makeId('section'), title: tt('brief.section.acceptance', 'Acceptance criteria'), content: listRequirements(analysis, ['acceptance'], lang) },
    { id: makeId('section'), title: tt('brief.section.risks', 'Risks (assessments)'), content: risks },
    { id: makeId('section'), title: tt('brief.section.suggestions', 'Suggestions (not client-approved)'), content: suggestions }
  ];
  return {
    title: suggestedTitle || 'Project Brief',
    language: lang,
    dir: lang === 'ar' ? 'rtl' : 'ltr',
    overview: objective === tt('brief.label.notProvided', 'Not Provided') ? tt('brief.label.notProvided', 'Not Provided') : objective,
    sections
  };
}

/**
 * Checklist rules (Fix K):
 *  - optional requirements never enter the mandatory checklist;
 *  - conditional requirements appear only as low-priority suggestions;
 *  - explicit client deliverables stay distinguishable from derived tasks.
 */
/** Normalised requirement text used for stable task identity. */
export function normalizeKeyText(text: string): string {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

/** Category + normalised text: the identity of "the same requirement". */
export function requirementKey(category: string, text: string): string {
  return `${category}|${normalizeKeyText(text)}`;
}

/** Token overlap (0–1) used to recognise a requirement that was reworded. */
export function tokenOverlap(a: string, b: string): number {
  const ta = new Set(normalizeKeyText(a).split(' ').filter(Boolean));
  const tb = new Set(normalizeKeyText(b).split(' ').filter(Boolean));
  if (!ta.size || !tb.size) return 0;
  let shared = 0;
  for (const token of ta) if (tb.has(token)) shared++;
  return shared / Math.max(ta.size, tb.size);
}

/** Stable, short fingerprint of what a checklist task actually asserts. */
export function taskContentHash(title: string, verificationCondition: string, description: string): string {
  const text = `${title}\u0000${verificationCondition}\u0000${description}`;
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 + c, 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(36)}${h2.toString(36)}`;
}

export function createChecklist(analysis: Analysis): ChecklistItem[] {
  return analysis.requirements
    .filter(r => r.source === 'client' && r.status === 'confirmed' && !r.optional &&
      ['features', 'pages', 'functional', 'nonfunctional', 'deliverables', 'acceptance'].includes(r.category))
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
          done: false,
          requirementKey: requirementKey(r.category, r.text),
          contentHash: taskContentHash(r.text, 'Confirm the condition with the client', 'Conditional requirement — confirm the triggering condition with the client before scheduling this work. Not a mandatory commitment.')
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
        done: false,
        requirementKey: requirementKey(r.category, r.text),
        contentHash: taskContentHash(
          r.text,
          r.category === 'acceptance' ? r.text : 'Not specified by the client',
          r.category === 'deliverables'
            ? 'Explicitly named by the client. Confirm the original evidence before treating this as a contractual handover.'
            : 'Internal tracking item derived from a confirmed requirement; this task is not an additional contractual commitment.',
        )
      };
    });
}
