import type {
  Ambiguity, AnswerRecord, AnswerStatus, ChecklistItem, ClarificationQuestion,
  ConflictRecord, MissingItem, Project, ProposedUpdate, Readiness,
  Requirement, RequirementCategory, Risk,
} from '../../types';
import { analyzeRequest } from '../analyze';
import { interpretMixedRequest } from '../../voice/mixed-language';
import {
  contentHash, contentTokens, detectConflicts, parseNumbers, stableRequirementKey,
} from '../conflicts';
import { calculateReadiness } from '../readiness';
import { assessRisks } from '../risks';
import { createBrief, createChecklist } from '../../services/brief';
import type { Brief } from '../../types';

/* ═══════════ Interactive Clarification & Brief Regeneration.
 *  Recorded answers keep their exact text as evidence. Vague, unsupported,
 *  duplicate, contradictory or unverifiable answers are never confirmed and
 *  never produce a proposal. Proposed updates are preview-only until the
 *  user approves them explicitly. ═══════════ */

const VAGUE_RE = new RegExp(
  String.raw`^(?:yes|yep|yeah|no|nope|ok|okay|sure|maybe|perhaps|idk|tbd|none|n/?a|nothing|whatever|any|same|as before|fine|good|thanks|thx|\.+)$` +
  '|हाँ|हां|नहीं|ठीक|कुछ नहीं|सही|सर' +
  '|ಸರಿ|ಹೌದು|ಇಲ್ಲ|ಸರಿಯಾಗಿದೆ',
  'iu',
);

/**
 * An answer that admits the value is still open states nothing the engine can
 * apply. A figure or date carried along with “not decided yet” is an
 * estimate, not an approved value, so it is stopped before extraction and can
 * never become a confirmed requirement.
 */
const UNDECIDED_RE = new RegExp(
  String.raw`\b(?:not|n't|never)\s+(?:yet\s+)?(?:decided|determined|finali[sz]ed|confirmed|sure|known)\b`
  + String.raw`|\b(?:tbd|tbc|to be (?:decided|determined|confirmed)|undecided|undetermined|still deciding)\b`
  + String.raw`|\b(?:do not|don't|dont)\s+know\b|\bno idea\b|\bnot sure\b|\bwill (?:decide|confirm) later\b`
  + '|तय नहीं|तय नहीं हुआ|निर्धारित नहीं|निश्चित नहीं|पता नहीं|अभी तय नहीं|बाद में तय'
  + '|ನಿರ್ಧಾರ ಆಗಿಲ್ಲ|ನಿರ್ಧರಿಸಿಲ್ಲ|ಗೊತ್ತಿಲ್ಲ|ಖಚಿತವಿಲ್ಲ|ಇನ್ನೂ ನಿರ್ಧಾರ|ನಂತರ ನಿರ್ಧರಿಸುತ್ತೇವೆ'
  + '|ठरवलेले नाही|ठरले नाही|माहीत नाही|निश्चित नाही|नंतर ठरवू'
  + '|నిర్ణయించలేదు|తెలియదు|ఖచ్చితంగా లేదు|తర్వాత నిర్ణయిస్తాం'
  + '|முடிவு செய்யவில்லை|தெரியவில்லை|உறுதி செய்யவில்லை|பிறகு முடிவு செய்வோம்'
  + '|തീരുമാനിച്ചിട്ടില്ല|അറിയില്ല|ഉറപ്പില്ല|പിന്നീട് തീരുമാനിക്കാം',
  'iu',
);

/** Which missing-gap keys a confirmed requirement of each category answers. */
const CATEGORY_MISSING_KEYS: Record<RequirementCategory, string[]> = {
  objective: ['objective'],
  features: ['features', 'catalog', 'metrics', 'offline', 'ai-behavior'],
  pages: ['features'],
  functional: ['features'],
  nonfunctional: ['security'],
  technology: ['platform'],
  platform: ['platform'],
  budget: ['budget'],
  timeline: ['timeline'],
  audience: ['audience'],
  deliverables: ['scope'],
  design: ['design'],
  content: ['content'],
  integrations: ['data-source'],
  constraints: ['scope'],
  acceptance: ['acceptance'],
  commercial: ['checkout'],
  responsibility: ['roles'],
};

/** Question source (missing item id) → requirement category. */
const MISSING_KEY_CATEGORY: Record<string, RequirementCategory> = {
  objective: 'objective',
  audience: 'audience',
  scope: 'constraints',
  features: 'features',
  budget: 'budget',
  timeline: 'timeline',
  acceptance: 'acceptance',
  platform: 'platform',
  content: 'content',
  design: 'design',
  catalog: 'features',
  checkout: 'commercial',
  roles: 'responsibility',
  security: 'nonfunctional',
  offline: 'features',
  'data-source': 'integrations',
  metrics: 'features',
  'ai-behavior': 'features',
};

function scanCategory(text: string): RequirementCategory | undefined {
  const t = text.toLowerCase();
  if (/\b(budget|cost|price|spend|afford|rupees|inr|usd|dollars?)\b|₹|\$|बजट|बजेट|कीमत|दाम|बಜೆಟ್|ಕಿಮ್ಮತ್ತು/.test(t)) return 'budget';
  if (/\b(deadline|due|date|days?|weeks?|months?|schedule|timeline|launch)\b|तिथि|समय|सप्ताह|दिन|देय|ದಿನಾಂಕ|ವಾರ|ವೇಳಾಪಟ್ಟಿ/.test(t)) return 'timeline';
  if (/\b(accept|accepted|done when|complete when|success criteria|sign-?off|criteria)\b|स्वीकार|स्वीकृत|मंज़ूरी|ಮಂಜೂರು|ಸ್ವೀಕಾರ/.test(t)) return 'acceptance';
  if (/\b(audience|users?|customers?|visitors?|readers?)\b|उपयोगकर्ता|दर्शक|ग्राहक|ಬಳಕೆದಾರ|ಗ್ರಾಹಕ/.test(t)) return 'audience';
  if (/\b(content|copy|images?|text|logo|descriptions?)\b|सामग्री|कॉपी|चित्र|ಸಾಮಗ್ರಿ|ಪಠ್ಯ|ಲೋಗೋ/.test(t)) return 'content';
  if (/\b(design|reference|colou?rs?|style|brand|font|red|blue|green|white|black|orange|purple|yellow|grey|gray|pink|teal)\b|डिज़ाइन|रंग|ब्रांड|ಲಾಲ್|नीला|हरा|ಸಫೇದ್|ಕೆಂಪು|ನೀಲಿ|ಹಸಿರು|ಬಿಳಿ|ವಿನ್ಯಾಸ|ಬಣ್ಣ|ಶೈಲಿ/iu.test(t)) return 'design';
  if (/\b(browsers?|devices?|ios|android|responsive|mobile|desktop|platform)\b|ब्राउज़र|डिवाइस|मोबाइल|ಬ್ರೌಸರ್|ಡಿವೈಸ್/.test(t)) return 'platform';
  if (/\b(security|privacy|secure|gdpr|permissions?)\b|सुरक्षा|गोपनीयता|ಸುರಕ್ಷತಾ|ಗೌಪ್ಯತೆ/.test(t)) return 'nonfunctional';
  if (/\b(exclude|excluding|without|must not|not include|remove)\b|बिना|छोड़|अपवाद|ರಹಿತ|ಹೊರತು|ತೆಗೆದು/.test(t)) return 'constraints';
  if (/\b(feature|include|add|support|allow|search|login|cart|checkout|payment|report|filter)\b|विशेषता|फ़ीचर|खोज|पेमेंट|ವೈಶಿಷ್ಟ್ಯ|ಹುಡುಕಾಟ|ಪಾವತಿ/.test(t)) return 'features';
  if (/\b(objective|goal|aim|purpose|so that|in order to)\b|उद्देश्य|लक्ष्य|ಉದ್ದೇಶ|ಗುರಿ/.test(t)) return 'objective';
  if (/\b(integrat\w*|connect(?:ed|ion)? (?:to|with)|sync(?:s|ed)? with|api)\b|इंटीग्रेशन|एपीआई|ಇಂಟಿಗ್ರೇಶನ್/.test(t)) return 'integrations';
  if (hasOwnerSignal(t)) return 'responsibility';
  return undefined;
}

/** A stated owner or duty ("the client provides content", “admin owns refunds”). */
function hasOwnerSignal(text: string): boolean {
  return /\b(?:will|shall|must|should|to)\s+(?:own|manage|handle|provide|send|write|approve|review|deliver|maintain|update)\b|\bowned by\b|\bresponsible for\b|\b(?:the )?(?:client|vendor|agency|team|admin|manager|teacher|student)\s+(?:provides?|sends?|writes?|approves?|reviews?|owns?)\b|ज़िम्मेदार|द्वारा (?:किया|भेजा|लिखा|दिया)|ಜವಾಬ್ದಾರ|ಮಾಡುತ್ತಾರೆ|ಮಾಡುತ್ತಾನೆ/iu.test(text);
}

/** Content words the project already uses — the answer must be about this project. */
function sharesProjectVocabulary(project: Project, question: ClarificationQuestion, text: string): boolean {
  const vocab = contentTokens([
    project.rawText,
    question.text,
    ...(project.analysis?.requirements ?? []).map((r) => r.text),
  ].join(' \n '));
  if (!vocab.length) return false;
  const known = new Set(vocab);
  return contentTokens(text).some((t) => known.has(t));
}

function contextCategory(
  question: ClarificationQuestion, project: Project,
): RequirementCategory | undefined {
  if (question.sourceId && project.analysis) {
    const missing = project.analysis.missing.find((m: MissingItem) => m.id === question.sourceId);
    if (missing) {
      const mapped = MISSING_KEY_CATEGORY[missing.key];
      if (mapped) return mapped;
      const scanned = scanCategory(`${missing.key} ${missing.label} ${question.text}`);
      if (scanned) return scanned;
    }
  }
  return scanCategory(question.text);
}

function normalizeForCompare(text: string): string {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function synthesizeCandidate(
  answerText: string, trimmed: string, category: RequirementCategory, sourceRef: string,
): Requirement {
  const start = answerText.indexOf(trimmed);
  const offset = start >= 0 ? start : 0;
  return {
    id: `cand-${contentHash(`${sourceRef}|${category}|${trimmed}`)}`,
    text: trimmed,
    category,
    status: 'confirmed',
    explanation: `Answered directly by the client: “${trimmed}”.`,
    optional: false,
    conditional: false,
    source: 'client',
    evidence: { quote: trimmed, start: offset, end: offset + trimmed.length, sourceRef },
  };
}

function hasPositiveNumber(text: string): boolean {
  return parseNumbers(text).some((n) => n.value > 0);
}
/**
 * A budget answer must state MONEY, not merely a number.
 *
 * Accepted: a currency mark/word (₹ 45,000 · 45,000 rupees · Rs. 45000 · INR),
 * a magnitude suffix (45k · 3 lakh · 2 crore), or a plain amount paired with a
 * budget word (“budget 50000”). Rejected: counts that have nothing to do with
 * money — “I have 5000 followers”, “3 dogs”, “2000 users” — however large.
 */
function hasBudgetFigure(text: string): boolean {
  /* A figure said out loud is a figure: "budget twenty thousand" is 20,000, and
     the clarification validator must not mark a clear spoken answer as vague just
     because it contains no digits. */
  if (interpretMixedRequest(text).budget) return true;
  const numbers = parseNumbers(text).filter((n) => n.value > 0);
  if (!numbers.length) return false;
  const currency = /(?:₹|[$€£]|\b(?:inr|usd|eur|rs\.?)\b|रुपये|रुपया|₹|ರೂಪಾಯಿ|రూపాయ|ரூபாய்|രൂപ)/iu.test(text);
  const magnitude = /\b\d[\d,.]*\s*(?:k|lakh|lac|crore|thousand|million|हज़ार|हजार|लाख|ಕೋಟಿ|ಲಕ್ಷ|వేల|లక్ష|ஆயிர|லட்ச|ആയിര|ലക്ഷ)\b/iu.test(text);
  if (currency || magnitude) return true;
  const budgetWord = /\b(?:budget|cost|price|spend|afford|quote|fee|pricing|estimate)\b|बजट|बजेट|ಬಜೆಟ್|బడ్జెట్|பட்ஜெட்|ബജറ്റ്|खर्च|ఖర్చు|செலவு|ചെലവ്/iu.test(text);
  return budgetWord && numbers.some((n) => n.value >= 1000);
}
function hasDateSignal(text: string): boolean {
  if (/\d/.test(text)) return true;
  return /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\b|तिथि|सप्ताह|दिन|देय|ದಿನಾಂಕ|ವಾರ/iu.test(text);
}

export interface ProcessAnswerResult {
  answer: AnswerRecord;
  conflicts: ConflictRecord[];
  proposal: ProposedUpdate | null;
}

export function processAnswer(
  project: Project,
  question: ClarificationQuestion,
  answerText: string,
  now = new Date().toISOString(),
  fromSpeech = false,
): ProcessAnswerResult {
  const answerId = `ans-${contentHash(`${project.id}|${question.id}|${answerText}|${now}`)}`;
  const sourceRef = `answer:${answerId}`;
  const trimmed = answerText.trim();
  const issues: string[] = [];

  const finish = (
    status: AnswerStatus,
    ok: boolean,
    candidates: Requirement[],
    proposal: ProposedUpdate | null,
    extraConflicts: ConflictRecord[] = [],
  ): ProcessAnswerResult => {
    const answer: AnswerRecord = {
      id: answerId,
      projectId: project.id,
      questionId: question.id,
      questionText: question.text,
      answerText,
      sourceRef,
      createdAt: now,
      status,
      validation: { ok, issues },
      candidates,
      conflictIds: extraConflicts
        .filter((c) => candidates.some((cand) => cand.id === c.first.requirementId || cand.id === c.second.requirementId))
        .map((c) => c.id),
      proposalId: proposal?.id,
    };
    return { answer, conflicts: extraConflicts, proposal };
  };

  /* The workflow only exists after an analysis. */
  if (!project.analysis) {
    issues.push('Run the analysis before recording answers.');
    return finish('unanswered', false, [], null);
  }

  /* Empty answer */
  if (!trimmed) {
    issues.push('Write an answer before recording it.');
    return finish('unanswered', false, [], null);
  }

  /* An undecided value is not a requirement — even when a figure rides along. */
  if (UNDECIDED_RE.test(trimmed)) {
    issues.push('This answer says the value is not decided yet, so there is nothing concrete to apply. Record the answer once the client fixes the value.');
    return finish('needs-clarification', false, [], null);
  }

  /* Vague answers are never confirmed. */
  if (VAGUE_RE.test(trimmed) || trimmed.length < 4) {
    issues.push('This answer is too vague to map to a requirement — it restates nothing concrete from the request.');
    return finish('needs-clarification', false, [], null);
  }

  /* Unsupported language: honest refusal, no fabricated extraction. */
  const extracted = analyzeRequest(trimmed, null, sourceRef, 'en', { fromSpeech });
  if (extracted.extractionLanguage === 'unsupported') {
    issues.push('This answer uses a language the extractor does not support yet. Record the answer in a supported extraction language.');
    return finish('needs-clarification', false, [], null);
  }

  let candidates = extracted.requirements.filter((r) => r.source === 'client');

  /* No extraction: synthesise only when the answer is *grounded*.
   *
   * A category taken from the question alone used to be enough, so any
   * non-empty sentence (“I like pizza.”) became a confirmed constraint for
   * whatever gap was being asked about. Grounding now demands evidence in the
   * answer itself: wording that names a category, a verifiable figure for a
   * budget gap, a date for a deadline gap, a named owner/duty, or vocabulary
   * the project already uses. Anything else is flagged, never confirmed. */
  if (!candidates.length) {
    const ctx = contextCategory(question, project);
    const scanned = scanCategory(trimmed);
    const category = scanned ?? ctx;
    const grounded = Boolean(category) && (
      scanned !== undefined
      || (ctx === 'budget' && hasBudgetFigure(trimmed))
      || (ctx === 'timeline' && hasDateSignal(trimmed))
      || hasOwnerSignal(trimmed)
      || sharesProjectVocabulary(project, question, trimmed)
    );
    if (!grounded || !category) {
      if (ctx === 'budget') issues.push('This budget answer states no positive figure the engine can verify.');
      else if (ctx === 'timeline') issues.push('This deadline answer states no date or duration the engine can verify.');
      else issues.push('Could not map this answer to a concrete requirement — state the specific value (a figure, date, feature or owner).');
      return finish('needs-clarification', false, [], null);
    }
    candidates = [synthesizeCandidate(answerText, trimmed, category, sourceRef)];
  }

  /* Contextual validation for budget / timeline answers. */
  const contextCat = contextCategory(question, project) ?? candidates[0].category;
  if (contextCat === 'budget' && !hasBudgetFigure(trimmed)) {
    issues.push('This budget answer states no positive figure the engine can verify.');
    return finish('needs-clarification', false, candidates, null);
  }
  if (contextCat === 'timeline' && !hasDateSignal(trimmed)) {
    issues.push('This deadline answer states no date or duration the engine can verify.');
    return finish('needs-clarification', false, candidates, null);
  }

  /* Duplicate answers are explained, never re-proposed. */
  const norm = normalizeForCompare(trimmed);
  const earlierAnswer = (project.answers ?? []).find((a) =>
    a.questionId === question.id
    && a.status !== 'rejected'
    && normalizeForCompare(a.answerText) === norm);
  if (earlierAnswer) {
    issues.push('Duplicate answer: you already recorded this response for this question.');
    return finish('needs-clarification', false, candidates, null);
  }
  const acceptedDuplicate = project.analysis.requirements.some((r) =>
    normalizeForCompare(r.text) === norm
    || candidates.some((c) => normalizeForCompare(c.text) === normalizeForCompare(r.text)));
  if (acceptedDuplicate) {
    issues.push('This answer matches an accepted requirement — nothing new to apply.');
    return finish('recorded', true, candidates, null);
  }

  /* Contradictory answers: detect against accepted requirements with exact
   * evidence; never auto-confirmed, routed to the Conflict Center. */
  const combined = `${project.rawText}\n${answerText}`;
  const allRequirements = [...project.analysis.requirements, ...candidates];
  const found = detectConflicts(allRequirements, project.analysis.responsibilities ?? [], combined);
  const knownIds = new Set((project.conflicts ?? []).map((c) => c.id));
  const fresh = found.filter((c) => !knownIds.has(c.id));
  const involvesCandidate = fresh.filter((c) =>
    candidates.some((cand) => cand.id === c.first.requirementId || cand.id === c.second.requirementId));
  if (involvesCandidate.length) {
    issues.push('This answer contradicts an accepted requirement — review it in the Conflict Center; it will not be proposed until resolved.');
    return finish('needs-clarification', false, candidates, null, fresh);
  }

  /* Build the preview-only proposal. */
  const proposal = buildProposal(project, answerId, candidates, now,
    { id: question.id, text: question.text, sourceId: question.sourceId });
  if (!proposal) {
    return finish('recorded', true, candidates, null, fresh);
  }
  return finish('proposed', true, candidates, proposal, fresh);
}

/* ─────────── proposal construction ─────────── */

function simulateRequirements(
  project: Project,
  candidates: Requirement[],
): { requirements: Requirement[]; added: Requirement[]; replaced: Array<{ id: string; change: Requirement }> } {
  if (!project.analysis) return { requirements: [], added: [], replaced: [] };
  const requirements = project.analysis.requirements.map((r) => ({ ...r }));
  const added: Requirement[] = [];
  const replaced: Array<{ id: string; change: Requirement }> = [];
  for (const cand of candidates) {
    const key = stableRequirementKey(cand);
    const existing = requirements.find((r) => stableRequirementKey(r) === key);
    if (!existing) {
      requirements.push(cand);
      added.push(cand);
    } else if (existing.text.trim() !== cand.text.trim()) {
      // Equal figures (budget/timeline restated the same way) are no-ops.
      const a = parseNumbers(existing.text)[0];
      const b = parseNumbers(cand.text)[0];
      if (a && b && a.value === b.value && a.unit === b.unit && a.kind === b.kind) continue;
      const idx = requirements.indexOf(existing);
      requirements[idx] = {
        ...existing, text: cand.text, category: cand.category,
        evidence: cand.evidence, status: 'confirmed', userEdited: false,
      };
      replaced.push({ id: existing.id, change: requirements[idx] });
    }
  }
  return { requirements, added, replaced };
}

function buildProposal(
  project: Project,
  answerId: string,
  candidates: Requirement[],
  now: string,
  answered?: { id: string; text: string; sourceId?: string },
): ProposedUpdate | null {
  if (!project.analysis) return null;
  const sim = simulateRequirements(project, candidates);
  if (!sim.added.length && !sim.replaced.length) return null;

  /* Which missing gaps does this answer close? */
  const touchedCategories = new Set<RequirementCategory>([
    ...sim.added.map((r) => r.category),
    ...sim.replaced.map((r) => r.change.category),
  ]);
  const removeMissing: MissingItem[] = [];
  for (const category of Object.keys(CATEGORY_MISSING_KEYS) as RequirementCategory[]) {
    if (!touchedCategories.has(category)) continue;
    for (const missingKey of CATEGORY_MISSING_KEYS[category]) {
      const item = project.analysis.missing.find((m) => m.key === missingKey);
      if (item && !removeMissing.some((x) => x.id === item.id)) removeMissing.push(item);
    }
  }
  const removeMissingIds = new Set(removeMissing.map((m) => m.id));

  const missing = project.analysis.missing.filter((m) => !removeMissingIds.has(m.id));
  /* Remove questions sourced from gaps this answer closes (the answered
   * question itself is always sourced from such a gap, or matched by text). */
  const answeredQuestion = (project.answers ?? []).find((a) => a.id === answerId);
  const removeQuestionIds = new Set<string>();
  const questions = project.questions.filter((q) => {
    if (q.sourceId && removeMissingIds.has(q.sourceId)) {
      removeQuestionIds.add(q.id);
      return false;
    }
    /* The question being answered is removed by id — the answer record does
       not exist yet while this preview is built, so a project.answers lookup
       alone would leave vague (source-less) questions behind forever. */
    if (answered && (q.id === answered.id || normalizeForCompare(q.text) === normalizeForCompare(answered.text))) {
      removeQuestionIds.add(q.id);
      return false;
    }
    if (answeredQuestion && normalizeForCompare(q.text) === normalizeForCompare(answeredQuestion.questionText)) {
      removeQuestionIds.add(q.id);
      return false;
    }
    return true;
  });

  /* The ambiguity the answered question was generated from is resolved by the
   * answer itself — keeping it would leave a “vague detail” warning (and its
   * readiness deduction) pointing at text the client has now specified. */
  const removeAmbiguityIds = new Set<string>(
    [answered?.sourceId].filter((id): id is string => Boolean(id)),
  );
  const ambiguities = (project.analysis.ambiguities ?? [])
    .filter((a) => !removeAmbiguityIds.has(a.id));

  const before = {
    readiness: project.analysis.readiness.score,
    requirements: project.analysis.requirements.length,
    missing: project.analysis.missing.length,
    questions: project.questions.length,
  };
  const readiness = calculateReadiness(sim.requirements, ambiguities, missing);
  const after = {
    readiness: readiness.score,
    requirements: sim.requirements.length,
    missing: missing.length,
    questions: questions.length,
  };

  const summary: string[] = [];
  for (const r of sim.added) {
    /* A ruling-out is never described as a requirement: the reviewer reads this
       summary before approving, and “adds login as a confirmed requirement” for
       an exclusion is exactly the wrong sentence. */
    if (r.excluded) {
      summary.push(`Records “${r.text}” as excluded — the client ruled it out.`);
      continue;
    }
    const amount = r.interpretedAmount
      ? ` (read as ${r.interpretedAmount.display}${r.interpretedAmount.assumed ? '; no currency was spoken, rupees assumed' : ''})`
      : '';
    summary.push(`Adds “${r.text}” as a confirmed requirement${amount}.`);
  }
  for (const r of sim.replaced) summary.push(`Updates the ${r.change.category} requirement to “${r.change.text}”.`);
  if (removeMissing.length) {
    summary.push(`Answers ${removeMissing.length === 1 ? `the “${removeMissing[0].label}” gap` : `${removeMissing.length} information gaps`}.`);
  }
  if (after.readiness !== before.readiness) {
    summary.push(`Readiness changes from ${before.readiness} to ${after.readiness}.`);
  }
  if (removeQuestionIds.size) {
    summary.push(`Removes ${removeQuestionIds.size} answered question${removeQuestionIds.size === 1 ? '' : 's'}.`);
  }

  if (removeAmbiguityIds.size) {
    summary.push(`Resolves ${removeAmbiguityIds.size} vague detail${removeAmbiguityIds.size === 1 ? '' : 's'} the answer now specifies.`);
  }
  const mergedAnalysis = {
    ...project.analysis,
    requirements: sim.requirements,
    ambiguities,
    missing,
    questions,
    readiness,
  };
  /* Preview only — never computed over a user-authored brief. */
  const briefPreview = project.brief?.userEdited
    ? null
    : createBrief(mergedAnalysis, project.name || 'Project Brief', project.brief?.language ?? 'en');

  return {
    id: `prop-${contentHash(`${project.id}|${answerId}|${now}`)}`,
    projectId: project.id,
    answerId,
    createdAt: now,
    basedOnUpdatedAt: project.updatedAt,
    summary,
    requirementChanges: [
      ...sim.added.map((r) => ({
        kind: 'add' as const,
        stableKey: stableRequirementKey(r),
        category: r.category,
        text: r.text,
      })),
      ...sim.replaced.map(({ change, id }) => ({
        kind: 'modify' as const,
        stableKey: stableRequirementKey(change),
        category: change.category,
        text: change.text,
        before: project.analysis!.requirements.find((r) => r.id === id)?.text,
      })),
    ],
    addRequirements: sim.added,
    replaceRequirementIds: sim.replaced.map((r) => r.id),
    removeMissingKeys: removeMissing.map((m) => m.key),
    removeQuestionIds: Array.from(removeQuestionIds),
    ...(removeAmbiguityIds.size ? { removeAmbiguityIds: Array.from(removeAmbiguityIds) } : {}),
    before,
    after,
    briefPreview,
    review: 'pending',
  };
}

/** Rebuild a proposal against the current project state (stale recovery). */
export function rebuildProposal(
  project: Project,
  answer: AnswerRecord,
  now = new Date().toISOString(),
): ProposedUpdate | null {
  if (!project.analysis || !answer.candidates.length) return null;
  const question = project.questions.find((q) => q.id === answer.questionId);
  return buildProposal(project, answer.id, answer.candidates, now,
    answer.questionId ? { id: answer.questionId, text: answer.questionText, sourceId: question?.sourceId } : undefined);
}

/* ─────────── approval (centralized: preview → applied state) ─────────── */

export interface ApprovalState {
  ok: boolean;
  error?: 'not-found' | 'stale' | 'already-reviewed' | 'conflicts-open';
  requirements?: Requirement[];
  ambiguities?: Ambiguity[];
  missing?: MissingItem[];
  questions?: ClarificationQuestion[];
  risks?: Risk[];
  readiness?: Readiness;
  brief?: Brief | null;
  checklist?: ChecklistItem[];
  answerId?: string;
  summary?: string[];
}

export interface ApprovalOptions {
  /** Explicit user opt-in to replace a user-authored brief. */
  replaceBrief?: boolean;
  briefLocale?: string;
}

export function computeApproval(
  project: Project,
  proposalId: string,
  options: ApprovalOptions = {},
): ApprovalState {
  if (!project.analysis) return { ok: false, error: 'not-found' };
  const proposal = (project.proposals ?? []).find((p) => p.id === proposalId);
  if (!proposal) return { ok: false, error: 'not-found' };
  if (proposal.review !== 'pending') return { ok: false, error: 'already-reviewed' };
  /* Stale detection: the project moved on since this preview was built. */
  if (proposal.basedOnUpdatedAt !== project.updatedAt) return { ok: false, error: 'stale' };

  const answer = (project.answers ?? []).find((a) => a.id === proposal.answerId);
  if (answer?.conflictIds.length) {
    const openConflict = answer.conflictIds.some((id) =>
      (project.conflicts ?? []).some((c) => c.id === id && (c.status === 'open' || c.status === 'acknowledged')));
    if (openConflict) return { ok: false, error: 'conflicts-open' };
  }

  /* Apply the previewed changes to fresh copies. */
  const requirements = project.analysis.requirements.map((r) => ({ ...r }));
  for (const id of proposal.replaceRequirementIds) {
    const idx = requirements.findIndex((r) => r.id === id);
    if (idx < 0) continue;
    const change = proposal.requirementChanges.find((c) => c.kind === 'modify'
      && c.stableKey === stableRequirementKey(requirements[idx]));
    if (!change) continue;
    const candidate = proposal.addRequirements.find((r) => r.text === change.text);
    requirements[idx] = candidate
      ? {
          ...requirements[idx], text: candidate.text, category: candidate.category,
          evidence: candidate.evidence, status: 'confirmed', userEdited: false,
        }
      : { ...requirements[idx], text: change.text, category: change.category, userEdited: false };
  }
  for (const add of proposal.addRequirements) {
    const isModify = proposal.requirementChanges.some(
      (c) => c.kind === 'modify' && c.stableKey === stableRequirementKey(add),
    );
    if (isModify) continue;
    if (!requirements.some((r) => r.id === add.id)) requirements.push(add);
  }

  const removeMissingIds = new Set(
    project.analysis.missing
      .filter((m) => proposal.removeMissingKeys.includes(m.key))
      .map((m) => m.id),
  );
  const missing = project.analysis.missing.filter((m) => !removeMissingIds.has(m.id));
  const removeQuestionIds = new Set(proposal.removeQuestionIds);
  const questions = project.analysis.questions.filter((q) => !removeQuestionIds.has(q.id));
  const removedAmbiguityIds = new Set(proposal.removeAmbiguityIds ?? []);
  const ambiguities = (project.analysis.ambiguities ?? [])
    .filter((a) => !removedAmbiguityIds.has(a.id));

  const readiness = calculateReadiness(requirements, ambiguities, missing);
  const risks = assessRisks(missing, ambiguities);
  const mergedAnalysis = { ...project.analysis, requirements, ambiguities, missing, questions, readiness, risks };

  const userEdited = Boolean(project.brief?.userEdited);
  const brief = (!userEdited || options.replaceBrief)
    ? createBrief(mergedAnalysis, project.name || 'Project Brief', options.briefLocale ?? project.brief?.language ?? 'en')
    : project.brief ?? null;

  const checklist = createChecklist(mergedAnalysis);

  return {
    ok: true,
    requirements,
    ambiguities,
    missing,
    questions,
    risks,
    readiness,
    brief,
    checklist,
    answerId: proposal.answerId,
    summary: proposal.summary,
  };
}
