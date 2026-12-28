import { z } from 'zod';
import { PROJECT_TYPES } from '../types';

/* Local validation for the BriefReady project format.
 * Round 3: extended backward-compatibly — every field the runtime writes is
 * present here (zod strips unknown keys on parse, so a missing field means
 * silent data loss on save). Old Round 1/2 payloads parse unchanged. */

const Evidence = z.object({
  quote: z.string().max(50000), start: z.number().int().min(0), end: z.number().int().min(1),
  sourceRef: z.string().max(300),
  /* Only present when the quote belongs to an earlier client message. */
  sourceText: z.string().max(50000).optional()
});

const RequirementCategory = z.enum([
  'objective', 'features', 'pages', 'functional', 'nonfunctional', 'technology',
  'platform', 'budget', 'timeline', 'audience', 'deliverables', 'design',
  'content', 'integrations', 'constraints', 'acceptance',
  /* Round 3: categories the engine already emits. */
  'commercial', 'responsibility',
]);

const ConditionKind = z.enum(['operational', 'approval']);

const Requirement = z.object({
  id: z.string().max(150), text: z.string().max(5000),
  category: RequirementCategory,
  status: z.enum(['confirmed', 'unclear']), evidence: Evidence.optional(),
  explanation: z.string().max(2000), optional: z.boolean(), conditional: z.boolean(),
  source: z.enum(['client', 'user']), userEdited: z.boolean().optional(),
  /* Fields the engine emits — previously stripped on save. */
  deferred: z.boolean().optional(),
  proposed: z.boolean().optional(),
  conditionKind: ConditionKind.optional(),
  condition: z.string().max(2000).optional(),
  stakeholder: z.string().max(300).optional(),
  recurring: z.string().max(200).optional(),
  milestone: z.boolean().optional(),
  excluded: z.boolean().optional(),
  /* Spoken-budget interpretation; kept so a reload does not lose ₹20,000. */
  interpretedAmount: z.object({
    amount: z.number(), currency: z.string().max(10).nullable(),
    assumed: z.boolean(), display: z.string().max(60),
  }).optional(),
});

const Ambiguity = z.object({
  id: z.string().max(150), phrase: z.string().max(500), start: z.number().int().min(0), end: z.number().int().min(1),
  explanation: z.string().max(2000), consequence: z.string().max(2000), question: z.string().max(2000)
});

const Missing = z.object({
  id: z.string().max(150), key: z.string().max(150), label: z.string().max(500),
  status: z.enum(['missing', 'unclear']), importance: z.enum(['critical', 'important', 'optional']),
  explanation: z.string().max(2000), question: z.string().max(2000)
});

const Question = z.object({
  id: z.string().max(150), text: z.string().max(2000),
  priority: z.enum(['critical', 'important', 'optional']), sourceId: z.string().max(150).optional(),
  edited: z.boolean().optional(),
  kind: z.enum(['missing', 'vague', 'undecided']).optional(),
});

const Risk = z.object({
  id: z.string().max(150), title: z.string().max(500), severity: z.enum(['high', 'medium', 'low']),
  explanation: z.string().max(2000), mitigation: z.string().max(2000), assessment: z.literal(true)
});

const Readiness = z.object({
  score: z.number().min(0).max(100),
  criteria: z.array(z.object({ name: z.string().max(300), earned: z.number(), possible: z.number(), explanation: z.string().max(2000) })).max(30),
  deductions: z.array(z.string().max(2000)).max(100), disclaimer: z.string().max(2000)
});

const Responsibility = z.object({
  id: z.string().max(150), task: z.string().max(2000),
  owner: z.string().max(300).nullable(),
  status: z.enum(['confirmed', 'unresolved']),
  stakeholder: z.string().max(300).optional(),
  evidence: Evidence.optional(),
  question: z.string().max(2000).optional(),
});

const Stakeholder = z.object({
  id: z.string().max(150), name: z.string().max(300),
  evidence: Evidence.optional(),
  responsibilities: z.array(Responsibility).max(100),
  permissions: z.array(z.string().max(500)).max(200),
});

const DetectedLanguageInfo = z.object({
  code: z.string().max(20), label: z.string().max(100),
  basis: z.enum(['script', 'stopwords', 'ascii', 'mixed', 'romanised']),
  mixed: z.boolean(),
  romanised: z.boolean().optional(),
});

const Analysis = z.object({
  projectType: z.enum(PROJECT_TYPES), confidence: z.number().min(0).max(1),
  requirements: z.array(Requirement).max(500), ambiguities: z.array(Ambiguity).max(500),
  missing: z.array(Missing).max(100), questions: z.array(Question).max(200),
  risks: z.array(Risk).max(200), readiness: Readiness,
  suggestions: z.array(z.string().max(2000)).max(100),
  /* Round 3: language metadata the engine emits — previously stripped. */
  detectedLanguage: DetectedLanguageInfo.optional(),
  extractionLanguage: z.string().max(50).optional(),
  stakeholders: z.array(Stakeholder).max(200).optional(),
  responsibilities: z.array(Responsibility).max(300).optional(),
  /* V06: retained so speech-derived evidence stays labelled after a reload. */
  speechProvenance: z.object({
    provider: z.string().max(50), language: z.string().max(50),
    transcriptVersionId: z.string().max(50), approvedAt: z.string().max(50), edited: z.boolean(),
  }).optional(),
});

const Brief = z.object({
  title: z.string().max(500), overview: z.string().max(10000),
  sections: z.array(z.object({ id: z.string().max(150), title: z.string().max(500), content: z.string().max(30000) })).max(100),
  userEdited: z.boolean().optional(),
  /* Round 3: brief provenance — previously stripped. */
  language: z.string().max(20).optional(),
  dir: z.enum(['ltr', 'rtl']).optional(),
});

const Task = z.object({
  id: z.string().max(150), title: z.string().max(1000), description: z.string().max(5000),
  sourceRequirementId: z.string().max(150).optional(),
  classification: z.enum(['confirmed-deliverable', 'derived-requirement', 'suggested']),
  priority: z.enum(['high', 'medium', 'low']), verificationCondition: z.string().max(5000), done: z.boolean(),
  /* Final-round task identity: survives regeneration, invalidates stale ticks.
     `requirementKey` MUST be persisted — without it the merge falls back to
     weaker matching and a reworded requirement silently keeps its old tick. */
  requirementKey: z.string().max(400).optional(),
  contentHash: z.string().max(40).optional(),
  userNote: z.string().max(2000).optional(),
  invalidated: z.boolean().optional(),
  previousWording: z.string().max(1000).optional(),
  userAdded: z.boolean().optional(),
});

/* ═══════════ Round 3 — conflicts, snapshots, scope, answers, proposals ═══════════ */

const ConflictSide = z.object({
  requirementId: z.string().max(200),
  text: z.string().max(5000),
  evidence: Evidence.optional(),
});
const ConflictStatusEvent = z.object({
  at: z.string().max(100),
  status: z.enum(['open', 'acknowledged', 'resolved', 'dismissed']),
  note: z.string().max(2000).optional(),
  choice: z.enum(['first', 'second', 'both']).optional(),
  snapshotId: z.string().max(200).optional(),
  restored: z.boolean().optional(),
});
const ConflictResolutionState = z.object({
  choice: z.enum(['first', 'second', 'both']),
  at: z.string().max(100),
  removedRequirements: z.array(Requirement).max(1),
  removedResponsibilities: z.array(Responsibility).max(1),
  snapshotId: z.string().max(200).optional(),
  restoredAt: z.string().max(100).optional(),
  restoredAtSnapshotId: z.string().max(200).optional(),
});
const ConflictRecord = z.object({
  id: z.string().max(200),
  type: z.enum(['contradiction', 'numeric', 'budget', 'timeline', 'technology', 'inclusion', 'business-rule']),
  severity: z.enum(['high', 'medium', 'low']),
  certainty: z.enum(['confirmed', 'potential', 'needs-clarification']),
  first: ConflictSide, second: ConflictSide,
  explanation: z.string().max(4000), impact: z.string().max(4000), question: z.string().max(4000),
  status: z.enum(['open', 'acknowledged', 'resolved', 'dismissed']),
  note: z.string().max(4000).optional(),
  resolution: ConflictResolutionState.optional(),
  history: z.array(ConflictStatusEvent).max(100),
  detectedAt: z.string().max(100),
});

const SnapshotChangeStatus = z.enum(['initial', 'revision', 'follow-up', 'restored', 'draft']);
const RequirementSnapshot = z.object({
  id: z.string().max(200), projectId: z.string().max(150),
  version: z.number().int().min(1),
  createdAt: z.string().max(100),
  label: z.string().max(300).optional(), notes: z.string().max(4000).optional(),
  rawText: z.string().max(50000),
  composer: z.string().max(50000).optional(), sourceRef: z.string().max(300),
  requirements: z.array(Requirement).max(500),
  analysis: Analysis,
  readinessScore: z.number().min(0).max(100),
  brief: Brief.nullable().optional(),
  parentSnapshotId: z.string().max(200).optional(),
  changeStatus: SnapshotChangeStatus,
});

/* A scope change carries the client's framing, not just the wording. These
   fields were missing from the persisted shape, so a reload silently dropped
   "excluded"/"conditional" and the next publish could promote a ruling-out into
   a requirement. */
const ScopeChangeValue = z.object({
  text: z.string().max(5000),
  evidence: Evidence.optional(),
  optional: z.boolean().optional(),
  conditional: z.boolean().optional(),
  condition: z.string().max(2000).optional(),
  conditionKind: ConditionKind.optional(),
  deferred: z.boolean().optional(),
  proposed: z.boolean().optional(),
  recurring: z.string().max(200).optional(),
  milestone: z.boolean().optional(),
  excluded: z.boolean().optional(),
  interpretedAmount: z.object({
    amount: z.number(), currency: z.string().max(10).nullable(),
    assumed: z.boolean(), display: z.string().max(60),
  }).optional(),
});

const ScopeChange = z.object({
  id: z.string().max(200),
  kind: z.enum(['added', 'removed', 'modified', 'unchanged', 'needs-review']),
  stableKey: z.string().max(500),
  category: RequirementCategory,
  before: ScopeChangeValue.optional(),
  after: ScopeChangeValue.optional(),
  explanation: z.string().max(4000),
  impact: z.object({ scope: z.string().max(2000), schedule: z.string().max(2000), cost: z.string().max(2000) }),
  review: z.enum(['proposed', 'accepted', 'rejected']),
  note: z.string().max(2000).optional(),
});

const ScopeComparison = z.object({
  id: z.string().max(200), projectId: z.string().max(150),
  fromSnapshotId: z.string().max(200), toSnapshotId: z.string().max(200),
  fromVersion: z.number().int().min(1), toVersion: z.number().int().min(1),
  mode: z.enum(['follow-up', 'full-revision']),
  createdAt: z.string().max(100),
  changes: z.array(ScopeChange).max(2000),
  counts: z.object({
    added: z.number().int().min(0), removed: z.number().int().min(0),
    modified: z.number().int().min(0), unchanged: z.number().int().min(0),
    needsReview: z.number().int().min(0),
  }),
});

const AnswerRecord = z.object({
  id: z.string().max(200), projectId: z.string().max(150),
  questionId: z.string().max(150), questionText: z.string().max(2000),
  answerText: z.string().max(20000),
  sourceRef: z.string().max(300), createdAt: z.string().max(100),
  status: z.enum(['unanswered', 'recorded', 'needs-clarification', 'proposed', 'approved', 'rejected']),
  validation: z.object({ ok: z.boolean(), issues: z.array(z.string().max(2000)).max(50) }),
  candidates: z.array(Requirement).max(50),
  conflictIds: z.array(z.string().max(200)).max(100),
  proposalId: z.string().max(200).optional(),
  /* V06/§7: kept so a dictated answer stays labelled after a reload. */
  speechProvenance: z.object({
    provider: z.string().max(50), language: z.string().max(50),
    transcriptVersionId: z.string().max(50), approvedAt: z.string().max(50), edited: z.boolean(),
  }).optional(),
});

const ProposalChange = z.object({
  kind: z.enum(['add', 'modify']),
  stableKey: z.string().max(500),
  category: RequirementCategory,
  text: z.string().max(5000),
  before: z.string().max(5000).optional(),
});

const ProposedUpdate = z.object({
  id: z.string().max(200), projectId: z.string().max(150),
  answerId: z.string().max(200),
  createdAt: z.string().max(100), basedOnUpdatedAt: z.string().max(100),
  summary: z.array(z.string().max(2000)).max(50),
  requirementChanges: z.array(ProposalChange).max(200),
  addRequirements: z.array(Requirement).max(200),
  replaceRequirementIds: z.array(z.string().max(150)).max(200),
  removeMissingKeys: z.array(z.string().max(150)).max(100),
  removeQuestionIds: z.array(z.string().max(150)).max(200),
  removeAmbiguityIds: z.array(z.string().max(150)).max(200).optional(),
  before: z.object({ readiness: z.number(), requirements: z.number().int().min(0), missing: z.number().int().min(0), questions: z.number().int().min(0) }),
  after: z.object({ readiness: z.number(), requirements: z.number().int().min(0), missing: z.number().int().min(0), questions: z.number().int().min(0) }),
  briefPreview: Brief.nullable().optional(),
  review: z.enum(['pending', 'approved', 'rejected']),
  appliedAt: z.string().max(100).optional(),
});

const BriefVersion = z.object({
  id: z.string().max(200), at: z.string().max(100),
  reason: z.string().max(500), brief: Brief,
});

/** Unaccepted revision: analysed, reviewable, never part of the accepted state. */
const Draft = z.object({
  id: z.string().max(150),
  createdAt: z.string().max(100),
  rawText: z.string().max(50000),
  analysis: z.any(),
  comparisonId: z.string().max(150),
  snapshotId: z.string().max(150),
});

export const ProjectSchema = z.object({
  id: z.string().max(150), name: z.string().max(300),
  createdAt: z.string().max(100), updatedAt: z.string().max(100),
  rawText: z.string().max(50000),
  projectTypeOverride: z.enum(PROJECT_TYPES).nullable(),
  analysis: Analysis.nullable(), brief: Brief.nullable(),
  tasks: z.array(Task).max(500), questions: z.array(Question).max(200),
  removedQuestions: z.array(z.string().max(500)).max(500).optional(),
  /* Round 3 collections — optional so Round 2 payloads parse unchanged. */
  snapshots: z.array(RequirementSnapshot).max(500).optional(),
  comparisons: z.array(ScopeComparison).max(500).optional(),
  conflicts: z.array(ConflictRecord).max(500).optional(),
  answers: z.array(AnswerRecord).max(500).optional(),
  proposals: z.array(ProposedUpdate).max(500).optional(),
  briefHistory: z.array(BriefVersion).max(200).optional(),
  draft: Draft.optional(),
});
export const ProjectListSchema = z.array(ProjectSchema).max(200);

/* Re-exported for tests and the conflict-center UI. */
export {
  ConflictRecord as ConflictRecordSchema,
  RequirementSnapshot as RequirementSnapshotSchema,
  ScopeComparison as ScopeComparisonSchema,
  AnswerRecord as AnswerRecordSchema,
  ProposedUpdate as ProposedUpdateSchema,
};
