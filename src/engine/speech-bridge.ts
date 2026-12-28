/**
 * Speech reading → requirement engine bridge.
 *
 * The mixed-language interpreter (`src/voice/mixed-language.ts`) understands a
 * code-switched sentence: the project, the budget, what is wanted, what is
 * explicitly ruled out. The extraction rules understand plain prose. When a
 * client *speaks*, both are needed, and before this bridge existed the panel was
 * right while the analysis was wrong:
 *
 *   "I need an attendance website, budget twenty thousand hai, Kannada support
 *    ಬೇಕು, but payment gateway nahi chahiye."
 *
 * produced no budget, a feature called "ಬೇಕು", and "payment gateway" recorded as
 * something the client wanted.
 *
 * Rules, in order of authority:
 *  1. An exclusion wins over an inclusion. Requirements that sit inside an
 *     exclusion's clause are removed, and one `excluded` requirement replaces
 *     them, quoting the client's own clause.
 *  2. A marker on its own is not a requirement ("ಬೇಕು", "chahiye", "hai").
 *  3. A spoken budget the extractor missed becomes a budget requirement with the
 *     interpreted amount attached and the wording untouched.
 *  4. A wanted feature the extractor missed becomes a feature requirement.
 *  5. A stated condition makes the requirement in its clause conditional.
 *
 * The transcript is never edited. Every added requirement quotes an exact span of
 * it, so evidence highlighting and offset display stay truthful.
 */
import type { Requirement } from '../types';
import { makeId } from '../utils/id';
import {
  interpretMixedRequest, isMarkerOnly,
  type MixedRequestInterpretation, type MixedSpan,
} from '../voice/mixed-language';

export interface SpeechBridgeNotes {
  /** Plain-language record of what the bridge changed, for the analysis notice. */
  changed: string[];
  /** Removed requirement texts. */
  removed: string[];
  /** Added requirement texts. */
  added: string[];
}

/**
 * Matching is done on normalised *text*, not on offsets.
 *
 * The merged multilingual extraction path emits clause-sized spans that can cover
 * the whole request, so offset containment says almost nothing there: a
 * requirement quoted from the whole sentence "contains" every clause. Text
 * containment is unambiguous — "but payment gateway nahi chahiye" is inside the
 * clause, the objective (the whole request) is not.
 */
const norm = (value: string): string =>
  value.toLowerCase().replace(/\s+/g, ' ').replace(/^[\s,;:.!?—-]+|[\s,;:.!?—-]+$/g, '').trim();

const containsText = (haystack: string, needle: string): boolean => {
  const hay = norm(haystack);
  const pin = norm(needle);
  return pin.length > 0 && hay.includes(pin);
};

/** Drop a leading conjunction so "but payment gateway nahi chahiye" matches. */
const comparable = (value: string): string =>
  norm(value).replace(/^(?:but|and|however|also|plus|so)\s+/, '');

function evidenceFor(transcript: string, span: { start: number; end: number }, sourceRef: string) {
  const quote = transcript.slice(span.start, span.end);
  return { quote, start: span.start, end: span.end, sourceRef };
}

/** Trim a clause down to the words a reader would quote. */
function clauseText(transcript: string, span: { start: number; end: number }): string {
  return transcript
    .slice(span.start, span.end)
    .replace(/^[\s,;:.!?—-]+|[\s,;:.!?]+$/g, '')
    .replace(/^(?:but|and|however|also|plus|so)\s+/i, '')
    .trim();
}

export function applySpeechReading(
  requirements: Requirement[],
  transcript: string,
  sourceRef: string,
  reading: MixedRequestInterpretation = interpretMixedRequest(transcript),
): { requirements: Requirement[]; notes: SpeechBridgeNotes } {
  const notes: SpeechBridgeNotes = { changed: [], removed: [], added: [] };
  let current = [...requirements];

  /* If the interpreter understood nothing — an Arabic, Spanish, French or German
     request, for example — the requirements are left exactly as the extractor
     produced them. Tidying rules must never run on a reading that does not exist,
     or a dictated request in a language we do not interpret would silently lose
     requirements of its own. */
  const understood = Boolean(reading.project || reading.budget)
    || reading.features.length > 0
    || reading.exclusions.length > 0
    || reading.conditions.length > 0;
  if (!understood) {
    notes.changed.push('The interpretation found no project, budget, feature, exclusion or condition — the extracted requirements are unchanged.');
    return { requirements: current, notes };
  }

  /**
   * The merged extraction path can quote the entire request as one requirement.
   * Such a requirement is not evidence that a particular clause was understood —
   * it literally contains every clause — so it is never used to decide coverage.
   */
  const requestLength = norm(transcript).length;
  const isWholeRequest = (text: string): boolean => {
    const length = norm(text).length;
    if (!requestLength) return false;
    return length >= requestLength * 0.9 || norm(text) === norm(transcript);
  };

  /* ---- 1. Exclusions ---------------------------------------------------- */
  for (const exclusion of reading.exclusions) {
    const scope = exclusion.scope ?? { start: exclusion.start, end: exclusion.end };
    /* Removal looks at the whole clause; a requirement must sit *inside* it to be
       re-read. A statement about the entire request (the objective) is wider than
       the clause and is therefore kept. */
    const clause = exclusion.clause ?? scope;
    const clauseWords = clauseText(transcript, clause);
    const removed = current.filter((requirement) => {
      if (!norm(requirement.text)) return false;
      /* Never remove a statement about the whole request. */
      if (isWholeRequest(requirement.text)) return false;
      return containsText(comparable(clauseWords), comparable(requirement.text));
    });
    const alreadyExcluded = removed.length === 1
      && removed[0]!.excluded
      && removed[0]!.text.trim().toLowerCase().includes(exclusion.text.toLowerCase());
    if (removed.length) {
      current = current.filter((requirement) => !removed.includes(requirement));
      notes.removed.push(...removed.map((requirement) => requirement.text));
      notes.changed.push(
        `Removed ${removed.length} requirement${removed.length === 1 ? '' : 's'} read from "${clauseText(transcript, scope)}" — the client ruled this out.`,
      );
    }
    if (alreadyExcluded) continue;

    const text = exclusion.text.trim() || clauseText(transcript, scope);
    if (!text) continue;
    /* Exclusions are always constraints, whatever category the clause produced —
       this is how the English rules record a ruling-out too. */
    const category = 'constraints' as const;
    current.push({
      id: makeId('req'),
      text,
      category,
      status: 'confirmed',
      evidence: evidenceFor(transcript, scope, sourceRef),
      explanation:
        `The client explicitly ruled this out ("${exclusion.marker.trim()}"). Recorded as an exclusion, never as a feature to build.`,
      optional: false,
      conditional: false,
      excluded: true,
      source: 'client',
    });
    notes.added.push(text);
    notes.changed.push(`"${text}" recorded as an exclusion, not as a requirement.`);
  }

  /* ---- 1b. A non-objective requirement quoting the whole request ---------
     When a clause-level rule cannot isolate a phrase it falls back to the whole
     sentence. That is not a requirement, it is a failed match, and it would sit
     in the brief claiming the client asked for everything at once. */
  const quotingEverything = current.filter((requirement) =>
    requirement.category !== 'objective' && isWholeRequest(requirement.text));
  if (quotingEverything.length) {
    current = current.filter((requirement) => !quotingEverything.includes(requirement));
    notes.removed.push(...quotingEverything.map((requirement) => requirement.text));
    notes.changed.push(
      `Dropped ${quotingEverything.length} requirement${quotingEverything.length === 1 ? '' : 's'} that quoted the entire request instead of a phrase.`,
    );
  }

  /* ---- 2. Marker-only requirements are not requirements ------------------ */
  const markerOnly = current.filter((requirement) => isMarkerOnly(requirement.text));
  if (markerOnly.length) {
    current = current.filter((requirement) => !markerOnly.includes(requirement));
    notes.removed.push(...markerOnly.map((requirement) => requirement.text));
    notes.changed.push(
      `Dropped ${markerOnly.length} entry that was only a language marker (${markerOnly.map((requirement) => `"${requirement.text}"`).join(', ')}), not a requirement.`,
    );
  }

  /* ---- 3. Budget --------------------------------------------------------- */
  if (reading.budget) {
    const budget = reading.budget;
    const scope = budget.scope ?? { start: budget.start, end: budget.end };
    const interpreted = {
      amount: budget.amount,
      currency: budget.currency,
      assumed: budget.assumed,
      display: budget.display,
    };
    const existing = current.find((requirement) => requirement.category === 'budget');
    if (!existing) {
      const text = clauseText(transcript, scope) || budget.spoken;
      current.push({
        id: makeId('req'),
        text,
        category: 'budget',
        status: 'confirmed',
        evidence: evidenceFor(transcript, scope, sourceRef),
        explanation:
          `Spoken amount read as ${budget.display}.`
          + (budget.assumed ? ' No currency was spoken, so rupees are assumed from the language mix — confirm with the client.' : '')
          + ' The wording is kept exactly as the client said it.',
        optional: false,
        conditional: false,
        source: 'client',
        interpretedAmount: interpreted,
      });
      notes.added.push(text);
      notes.changed.push(`Budget read as ${budget.display}${budget.assumed ? ' (currency assumed)' : ''}.`);
    } else if (!existing.interpretedAmount) {
      /* The extractor found a figure but not what it means; keep its wording and
         attach the interpretation. */
      const index = current.indexOf(existing);
      current[index] = {
        ...existing,
        interpretedAmount: interpreted,
        explanation: `${existing.explanation} Interpreted as ${budget.display}${budget.assumed ? ' (currency assumed — confirm)' : ''}.`,
      };
      notes.changed.push(`Budget interpreted as ${budget.display}${budget.assumed ? ' (currency assumed)' : ''}.`);
    }
  }

  /* ---- 3b. The budget clause is a budget, not a feature -------------------
     The per-language rules can read the same clause into two categories
     ("budget thirty thousand hai" arrived as a feature as well as a budget).
     Whatever else quotes the budget clause is dropped; the budget requirement
     above carries it. */
  if (reading.budget) {
    const budgetClause = clauseText(transcript, reading.budget.clause ?? reading.budget.scope ?? reading.budget);
    const duplicated = current.filter((requirement) =>
      requirement.category !== 'budget'
      && !requirement.excluded
      && !isWholeRequest(requirement.text)
      && containsText(comparable(budgetClause), comparable(requirement.text)));
    if (duplicated.length) {
      current = current.filter((requirement) => !duplicated.includes(requirement));
      notes.removed.push(...duplicated.map((requirement) => requirement.text));
      notes.changed.push(`Read “${budgetClause}” once, as the budget — not again as a feature.`);
    }
  }

  /* ---- 4. Wanted features ------------------------------------------------ */
  for (const feature of reading.features) {
    const scope = feature.scope ?? { start: feature.start, end: feature.end };
    const text = feature.text.trim();
    if (!text || isMarkerOnly(text)) continue;
    /* A statement about the whole request quotes every clause and therefore
       "contains" every feature; it cannot stand in for one. */
    const covered = current.some((requirement) =>
      !isWholeRequest(requirement.text) && containsText(requirement.text, text));
    if (covered) continue;
    current.push({
      id: makeId('req'),
      text,
      category: 'features',
      status: 'confirmed',
      evidence: evidenceFor(transcript, { start: feature.start, end: feature.end }, sourceRef),
      explanation: 'A need stated inside a code-switched clause; the wording is the client’s own.',
      optional: false,
      conditional: false,
      source: 'client',
    });
    notes.added.push(text);
    notes.changed.push(`"${text}" recorded as a wanted feature.`);
  }

  /* ---- 5. Conditions ----------------------------------------------------- */
  for (const condition of reading.conditions) {
    const scope = condition.scope ?? { start: condition.start, end: condition.end };
    const clauseWords = clauseText(transcript, condition.clause ?? scope);
    const index = current.findIndex((requirement) =>
      !isWholeRequest(requirement.text) && containsText(comparable(clauseWords), comparable(requirement.text)));
    if (index < 0) continue;
    const requirement = current[index]!;
    if (requirement.conditional && requirement.condition === condition.text) continue;
    current[index] = {
      ...requirement,
      conditional: true,
      condition: condition.text,
      explanation: `${requirement.explanation} Conditional on "${condition.text}" as stated by the client.`,
    };
    notes.changed.push(`"${requirement.text}" is conditional on "${condition.text}".`);
  }

  /* ---- 6. Objective ------------------------------------------------------
     A dictation arrives as one long sentence, so the objective rule quotes the
     whole thing — including the parts the client ruled out. On the speech path
     the objective is the project the client actually described, quoted from the
     words that name it. */
  const objectiveIndex = current.findIndex((requirement) =>
    requirement.category === 'objective' && isWholeRequest(requirement.text));
  if (objectiveIndex >= 0) {
    const project = reading.project;
    if (project) {
      current[objectiveIndex] = {
        ...current[objectiveIndex]!,
        text: project.text.trim(),
        evidence: evidenceFor(transcript, { start: project.start, end: project.end }, sourceRef),
        explanation: 'The client named this as the thing to build. The rest of the sentence is read requirement by requirement below.',
      };
      notes.changed.push(`Objective read as "${project.text.trim()}".`);
    } else {
      /* No project was named, so the "objective" is just the whole sentence
         repeated. Kept, it would read as a requirement in its own right and the
         conflict engine would compare it against the clauses inside it. */
      current = current.filter((requirement) => requirement !== current[objectiveIndex]);
      notes.removed.push(current[objectiveIndex]?.text ?? '');
      notes.changed.push('No project was named, so no objective was invented — the requirements below carry the statement.');
    }
  }

  return { requirements: current, notes };
}

/** Convenience wrapper used by the analysis pipeline. */
export function bridgeSpeechReading(
  requirements: Requirement[],
  transcript: string,
  sourceRef: string,
): { requirements: Requirement[]; notes: SpeechBridgeNotes } {
  return applySpeechReading(requirements, transcript, sourceRef);
}

export type { MixedSpan };
