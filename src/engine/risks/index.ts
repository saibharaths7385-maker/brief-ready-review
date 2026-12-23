import type { Ambiguity, MissingItem, Risk } from '../../types';
import { makeId } from '../../utils/id';

const MITIGATIONS: Record<string, { title: string; explanation: string; mitigation: string }> = {
  objective: { title: 'Unclear project outcome', explanation: 'Without an agreed outcome, design and scope decisions may be inconsistent.', mitigation: 'Agree on one primary outcome and how it will be reviewed.' },
  scope: { title: 'Scope uncertainty', explanation: 'Missing boundaries can create scope creep or disagreements about included work.', mitigation: 'Record explicit inclusions, exclusions, and change approval steps.' },
  features: { title: 'Feature rework risk', explanation: 'Broad or incomplete feature descriptions can produce different interpretations.', mitigation: 'Break essential features into observable behaviors and review examples.' },
  budget: { title: 'Commercial uncertainty', explanation: 'An unspecified budget makes prioritization and commercial planning difficult.', mitigation: 'Agree on a budget range and a process for changes.' },
  timeline: { title: 'Scheduling uncertainty', explanation: 'Without a specific deadline or window, delivery planning is unreliable.', mitigation: 'Agree on a target date, dependencies, and review turnaround.' },
  acceptance: { title: 'Acceptance dispute risk', explanation: 'Without completion criteria, approval may depend on subjective expectations.', mitigation: 'Write testable acceptance criteria for each major deliverable.' },
  audience: { title: 'User-fit uncertainty', explanation: 'Unspecified users make workflow and content decisions harder to validate.', mitigation: 'Name primary users and the key tasks they need to complete.' },
  content: { title: 'Content delivery delay risk', explanation: 'Unclear content ownership can delay design, build, or final approval.', mitigation: 'Assign owners and due dates for copy, images, and approvals.' },
  platform: { title: 'Platform scope risk', explanation: 'Unclear device or browser targets can cause unplanned implementation and testing work.', mitigation: 'Confirm operating systems, devices, browsers, and supported versions.' },
  'data-source': { title: 'Data dependency risk', explanation: 'Unspecified data sources can block dashboard implementation or produce incorrect metrics.', mitigation: 'Confirm source systems, access, data definitions, and refresh needs.' },
  'ai-behavior': { title: 'AI behavior uncertainty', explanation: 'Unclear AI boundaries make safe behavior and evaluation difficult to verify.', mitigation: 'Define supported tasks, prohibited behavior, and escalation rules.' },
  'formats': { title: 'Handover format risk', explanation: 'Unspecified output formats may make the final design difficult to use.', mitigation: 'Agree on dimensions, formats, source files, and licensing.' }
};

export function assessRisks(missing: MissingItem[], ambiguities: Ambiguity[]): Risk[] {
  const results: Risk[] = [];
  for (const item of missing) {
    const mapping = MITIGATIONS[item.key];
    if (!mapping) continue;
    results.push({
      id: makeId('risk'),
      title: mapping.title,
      severity: item.importance === 'critical' ? 'high' : item.importance === 'important' ? 'medium' : 'low',
      explanation: mapping.explanation,
      mitigation: mapping.mitigation,
      assessment: true
    });
  }
  if (ambiguities.length) {
    results.push({
      id: makeId('risk'),
      title: 'Interpretation and rework risk',
      severity: ambiguities.length > 2 ? 'high' : 'medium',
      explanation: `${ambiguities.length} vague phrase(s) could be interpreted differently during design, estimation, or review.`,
      mitigation: 'Answer the linked clarification questions and record measurable examples.',
      assessment: true
    });
  }
  return results;
}

