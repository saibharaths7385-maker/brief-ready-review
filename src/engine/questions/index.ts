import type { Ambiguity, ClarificationQuestion, MissingItem, Requirement, Responsibility } from '../../types';
import { makeId } from '../../utils/id';
import { translateOr } from '../../i18n';

/** Topics used to detect semantic redundancy between questions. */
type Topic = 'scope' | 'timeline' | 'budget' | 'acceptance' | 'audience' | 'features' | 'design' | 'content' | 'platform' | 'security' | 'process' | 'other';

const TOPIC_BY_MISSING_KEY: Record<string, Topic> = {
  objective: 'scope', scope: 'scope', features: 'features', budget: 'budget',
  timeline: 'timeline', acceptance: 'acceptance', audience: 'audience',
  platform: 'platform', content: 'content', design: 'design', catalog: 'features',
  checkout: 'features', offline: 'platform', roles: 'security', security: 'security',
  'data-source': 'features', metrics: 'features', 'ai-behavior': 'features',
  'ai-data': 'security', 'portfolio-content': 'content', formats: 'content',
  'brand-assets': 'design', trigger: 'process', systems: 'process',
  exceptions: 'process'
};

function topicOfQuestion(text: string): Topic {
  const t = text.toLowerCase();
  if (/budget|price|cost|maximum spend|price range/.test(t)) return 'budget';
  if (/date|deadline|delivery window|calendar|days|weeks|schedule/.test(t)) return 'timeline';
  if (/complete|acceptable|acceptance|done when|reviewed/.test(t)) return 'acceptance';
  if (/scope|excluded|excluded|in scope|out of scope/.test(t)) return 'scope';
  if (/who will use|users|audience|main needs/.test(t)) return 'audience';
  if (/features?|essential|behaviou?r|tasks must/.test(t)) return 'features';
  if (/visual|reference|style|brand asset|design/.test(t)) return 'design';
  if (/copy|images|photos|content|catalogue data/.test(t)) return 'content';
  if (/devices|browsers|operating systems|ios|android|platform/.test(t)) return 'platform';
  if (/security|privacy|encryption|data will be stored|sensitive/.test(t)) return 'security';
  if (/trigger|systems|approval|retry|fail/.test(t)) return 'process';
  return 'other';
}

/** Impact ranking: scope, cost and timeline questions come first. */
const IMPACT_RANK: Record<Topic, number> = {
  scope: 0, timeline: 0, budget: 0, acceptance: 1, features: 2, platform: 2,
  security: 2, audience: 3, content: 3, design: 3, process: 2, other: 4
};

const PRIORITY_RANK: Record<ClarificationQuestion['priority'], number> = {
  critical: 0, important: 1, optional: 2
};

const KIND_RANK: Record<NonNullable<ClarificationQuestion['kind']>, number> = {
  missing: 0, vague: 1, undecided: 2
};

const TOPIC_CATEGORY: Partial<Record<Topic, Requirement['category'][]>> = {
  budget: ['budget'], timeline: ['timeline'], acceptance: ['acceptance'],
  audience: ['audience'], design: ['design'], content: ['content'],
  platform: ['platform'], features: ['features', 'pages', 'functional'],
  scope: ['constraints'], security: ['nonfunctional']
};

function normalize(text: string): string {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

/**
 * Clarification intelligence (Fix J):
 *  - missing details and vague details are separated via `kind`;
 *  - semantically redundant questions are removed (one question per topic);
 *  - questions the client already answered are not asked again;
 *  - ordering reflects impact on scope, cost and timeline.
 */
export function generateQuestions(
  missing: MissingItem[],
  ambiguities: Ambiguity[],
  requirements: Requirement[] = [],
  responsibilities: Responsibility[] = [],
  locale: string = 'en'
): ClarificationQuestion[] {
  const questions: ClarificationQuestion[] = [];
  const seenKeys = new Set<string>();
  const coveredTopics = new Set<Topic>();
  /* Module 1.12: only a *missing-detail* question suppresses a vague question
     of the same topic; two distinct vague details each get their own question. */
  const coveredByMissing = new Set<Topic>();

  const confirmedCategories = new Set(
    requirements
      .filter(r => r.status === 'confirmed' && r.source === 'client' && !r.optional)
      .map(r => r.category)
  );

  const add = (text: string, priority: ClarificationQuestion['priority'], kind: NonNullable<ClarificationQuestion['kind']>, sourceId?: string, bypassAnswered = false, topicOverride?: Topic) => {
    const key = normalize(text);
    if (!key || seenKeys.has(key)) return;
    /* Topic is routed from the English source text so translated question text
       cannot collapse every item into 'other' and suppress the rest. */
    const topic = topicOverride ?? topicOfQuestion(text);
    if (kind === 'undecided') {
      /* Tied to a specific unresolved record — never suppressed by topic. */
    } else if (kind === 'vague' ? coveredByMissing.has(topic) : coveredTopics.has(topic)) return;
    /* Never re-ask what the client already answered. Responsibility questions
       are tied to a specific unresolved record, so the topic gate does not
       apply to them (images answered ≠ descriptions answered). */
    if (!bypassAnswered) {
      const answered = (TOPIC_CATEGORY[topic] ?? []).some(category => confirmedCategories.has(category));
      if (answered) return;
    }
    seenKeys.add(key);
    if (kind !== 'undecided') coveredTopics.add(topic);
    if (kind === 'missing') coveredByMissing.add(topic);
    questions.push({ id: makeId('q'), text, priority, sourceId, kind });
  };

  /* Missing details first — they carry the highest scope/cost/timeline impact. */
  const sortedMissing = [...missing].sort((a, b) =>
    (TOPIC_BY_MISSING_KEY[a.key] !== undefined ? IMPACT_RANK[TOPIC_BY_MISSING_KEY[a.key]] : 4) -
    (TOPIC_BY_MISSING_KEY[b.key] !== undefined ? IMPACT_RANK[TOPIC_BY_MISSING_KEY[b.key]] : 4)
  );
  for (const item of sortedMissing) {
    const topic = TOPIC_BY_MISSING_KEY[item.key] ?? topicOfQuestion(item.question);
    const priority: ClarificationQuestion['priority'] =
      IMPACT_RANK[topic] === 0 ? 'critical'
        : item.importance === 'critical' ? 'critical'
        : item.importance === 'important' ? 'important'
        : 'optional';
    const questionText = locale === 'en' ? item.question : translateOr(locale, `missing.${item.key}`, item.question);
    add(questionText, priority, 'missing', item.id, false, topic);
  }

  /* Vague details: suppressed only when a missing-detail question of the same
     topic already covers them, or the client confirmed the topic. */
  for (const item of ambiguities) {
    const topic = topicOfQuestion(item.question);
    const questionText = locale === 'en'
      ? item.question
      : translateOr(locale, 'ambiguous.template', item.question, { phrase: item.phrase });
    add(questionText, 'important', 'vague', item.id, false, topic);
  }

  /* Module 5: unresolved responsibilities always get their own question. */
  for (const item of responsibilities) {
    if (item.status !== 'unresolved' || !item.question) continue;
    const topic = topicOfQuestion(item.question);
    const priority: ClarificationQuestion['priority'] = IMPACT_RANK[topic] === 0 ? 'critical' : 'important';
    const questionText = locale === 'en'
      ? item.question
      : translateOr(locale, 'responsibility.template', item.question, { task: item.task });
    add(questionText, priority, 'undecided', item.id, true, topic);
  }

  questions.sort((a, b) =>
    PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
    KIND_RANK[a.kind ?? 'missing'] - KIND_RANK[b.kind ?? 'missing']
  );
  return questions;
}

