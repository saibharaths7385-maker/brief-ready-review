import type { Responsibility, Stakeholder } from '../../types';
import { makeEvidence } from '../evidence';
import { makeId } from '../../utils/id';

/**
 * Module 2 + Module 5 — stakeholder and responsibility intelligence.
 *
 * Only what the source states is recorded: roles mentioned become
 * stakeholders; responsibilities and permissions are attached solely when
 * the sentence gives them for that role. Nothing is assumed.
 */

const ROLE_SRC =
  'Administrators?|Admins?|Managers?|Customers?|Clients?|Employees?|Students?|Teachers?|' +
  'Developers?|Suppliers?|Vendors?|Users?|Staff|Owners?|Supervisors?|Agents?|Operators?|' +
  'Designers?|Writers|Authors?|Editors?|Reviewers?|Doctors?|Patients?|Accountants?|' +
  'Directors?|Executives?|Receptionists?|Team members?|End users?|Shopkeepers?|Cashiers?';

const rolePattern = (flags: string) => new RegExp(`\\b(?:${ROLE_SRC})\\b`, flags);

function normalizeTask(text: string): string {
  return text
    .trim()
    .replace(/[.;,]+$/, '')
    /* "who will provide product images yet" → the trailing discourse filler is
       not part of the task and produced a question that read like a typo. */
    .replace(/\s+(?:yet|already|still|now|please|too)$/i, '')
    .replace(/\s+/g, ' ');
}

function normKey(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/** Extracts confirmed and unresolved ownership records from the source. */
export function extractResponsibilities(original: string): Responsibility[] {
  const out: Responsibility[] = [];
  const seen = new Set<string>();

  const push = (
    taskRaw: string,
    owner: string | null,
    status: Responsibility['status'],
    stakeholder: string | undefined,
    start: number,
    end: number,
    question?: string
  ): void => {
    const task = normalizeTask(taskRaw);
    if (!task || task.length > 160) return;
    const key = normKey(task) + '|' + (owner ?? '?');
    if (seen.has(key)) return;
    seen.add(key);
    out.push({
      id: makeId('resp'),
      task,
      owner,
      status,
      stakeholder,
      evidence: makeEvidence(original, start, end, 'original-client-message'),
      question: status === 'unresolved' ? question : undefined
    });
  };

  /* 1. Passive provision: "Product images will be provided by us." */
  for (const m of original.matchAll(
    /\b([A-Za-z][\w\s]{0,60}?)\s+(?:will|shall)\s+be\s+(?:provided|supplied|delivered|written|created|uploaded|furnished)\s+by\s+([a-z][a-z\s]{0,30}?)\b/gi
  )) {
    push(m[1], m[2].trim(), 'confirmed', undefined, m.index ?? 0, (m.index ?? 0) + m[0].length);
  }

  /* 2. First-person provision: "I will provide product photos." */
  for (const m of original.matchAll(
    /\b(we|i|they|the client|you)\s+(?:will|shall|can|should|must)\s+(?:provide|supply|send|share|upload|write|create|deliver|handle|maintain|update|approve|review)\s+([^.!?;]+)/gi
  )) {
    push(m[2], m[1], 'confirmed', undefined, m.index ?? 0, (m.index ?? 0) + m[0].length);
  }

  /* 3. Role as supplier: "The clinic supplies approved copy and photographs."
        The verb is part of the responsibility text ("publish lessons"). */
  for (const m of original.matchAll(new RegExp(
    `\\b(${ROLE_SRC})\\s+((?:supplies|provides|owns|handles|manages|writes|creates|uploads|approves|reviews|maintains|updates|delivers|publish(?:es)?|submit(?:s)?|record(?:s)?|grade(?:s)?|track(?:s)?|process(?:es)?|receive(?:s)?|mark(?:s)?|correct(?:s)?)\\s+[^.!?;]+)`,
    'gi'
  ))) {
    const role = m[1];
    push(m[2], role, 'confirmed', role, m.index ?? 0, (m.index ?? 0) + m[0].length);
  }

  /* 4. Role need: "Admins need inventory management." */
  for (const m of original.matchAll(new RegExp(
    `\\b(${ROLE_SRC})\\s+(?:needs?|require|must have|wants?)\\s+([^.!?;]+)`,
    'gi'
  ))) {
    const role = m[1];
    push(m[2], role, 'confirmed', role, m.index ?? 0, (m.index ?? 0) + m[0].length);
  }

  /* 5. Unresolved ownership: "We haven't decided who will write descriptions." */
  for (const m of original.matchAll(
    /\b(?:haven't decided|hasn't decided|not decided|undecided|not sure|do not know|don't know|yet to decide|unsure)\s+who\s+(?:will|should|must|would)\s+([^,.;!?]+)/gi
  )) {
    const task = normalizeTask(m[1]);
    push(task, null, 'unresolved', undefined, m.index ?? 0, (m.index ?? 0) + m[0].length,
      `Who will ${task}?`);
  }

  /* 5b. Named ownership with an undecided verdict:
         "Ownership of the confirmation email copy is TBD." */
  for (const m of original.matchAll(
    /\b(?:ownership|owner|responsibility|responsibilities)\s+(?:of|for)\s+(?:the\s+)?([^.;,]{2,70}?)\s+(?:is|are|remains|is still)\s+(?:tbd|undecided|not decided|unclear|to be (?:decided|confirmed|determined)|still open)\b/gi
  )) {
    const task = normalizeTask(m[1]);
    push(task, null, 'unresolved', undefined, m.index ?? 0, (m.index ?? 0) + m[0].length,
      `Who owns ${task}?`);
  }

  /* 5c. A bare undecided list: "Not yet decided: who approves the final text." */
  for (const m of original.matchAll(
    /\b(?:not yet decided|undecided|tbd|open question)\b\s*[:,-]?\s*([^.;!?]{3,80})/gi
  )) {
    const task = normalizeTask(m[1]).replace(/^who\s+/i, '');
    push(task, null, 'unresolved', undefined, m.index ?? 0, (m.index ?? 0) + m[0].length,
      `Who is responsible for ${task}?`);
  }

  /* 5d. Uncertain supplier: "The vendor might supply the stock spreadsheet." */
  for (const m of original.matchAll(
    /\b(?:the\s+|our\s+)?(vendor|supplier|agency|team|designer|developer|freelancer|partner|client)\s+(?:might|may|could|possibly)\s+(?:supply|provide|send|share|deliver|write|create|upload)\s+([^.;!?]{3,90})/gi
  )) {
    const task = normalizeTask(m[2]);
    push(task, null, 'unresolved', m[1].toLowerCase(), m.index ?? 0, (m.index ?? 0) + m[0].length,
      `Will ${m[1].toLowerCase()} provide ${task}, and who confirms it?`);
  }

  /* 6. Open question without a marker nearby is still unresolved when the
        sentence itself asks who: "We need to know who will write the copy." */
  for (const m of original.matchAll(
    /\b(?:who|whom)\s+will\s+(write|provide|supply|upload|create|handle|manage|approve|maintain|update|deliver|own|author|update)\s+([^.!?;]+)/gi
  )) {
    const start = m.index ?? 0;
    const window = original.slice(Math.max(0, start - 80), Math.min(original.length, start + m[0].length + 40));
    if (!/\b(?:need to know|unsure|unknown|TBD|not decided|undecided|haven't decided|hasn't decided|not sure|don't know|do not know)\b/i.test(window)) continue;
    const task = normalizeTask(`${m[1]} ${m[2]}`);
    push(task, null, 'unresolved', undefined, start, start + m[0].length, `Who will ${task}?`);
  }

  return out;
}

/** Permissions are only recorded where the source says a role "can/may …". */
function extractPermissions(original: string, stakeholder: Stakeholder): void {
  const pattern = new RegExp(
    `\\b(${ROLE_SRC})\\s+(?:can|may|could|should be able to|is allowed to|are allowed to|must be able to)\\s+([^.!?;]+)`,
    'gi'
  );
  for (const m of original.matchAll(pattern)) {
    if (m[1].toLowerCase() !== stakeholder.name.toLowerCase()) continue;
    let permission = m[2].trim();
    /* Stop at " and <other role>" so permissions never bleed across roles. */
    const cut = permission.search(new RegExp(`\\s+and\\s+(?:${ROLE_SRC})\\b`, 'i'));
    if (cut > 0) permission = permission.slice(0, cut).trim();
    permission = normalizeTask(permission);
    if (!permission) continue;
    if (!stakeholder.permissions.some(p => normKey(p) === normKey(permission))) {
      stakeholder.permissions.push(permission);
    }
  }
}

/**
 * Explicitly named parties, each with only its stated responsibilities and
 * permissions. A role mentioned in passing still counts as a stakeholder;
 * unattributed responsibilities are left with `stakeholder: undefined`.
 */
export function extractStakeholders(original: string, responsibilities: Responsibility[] = []): Stakeholder[] {
  const found = new Map<string, Stakeholder>();
  for (const m of original.matchAll(rolePattern('gi'))) {
    const name = m[0];
    const key = name.toLowerCase();
    if (!found.has(key)) {
      found.set(key, {
        id: makeId('stake'),
        name,
        evidence: makeEvidence(original, m.index ?? 0, (m.index ?? 0) + name.length, 'original-client-message'),
        responsibilities: [],
        permissions: []
      });
    }
  }
  for (const stakeholder of found.values()) {
    extractPermissions(original, stakeholder);
    for (const r of responsibilities) {
      if (r.stakeholder && r.stakeholder.toLowerCase() === stakeholder.name.toLowerCase()) {
        stakeholder.responsibilities.push(r);
      }
    }
  }
  return [...found.values()];
}
