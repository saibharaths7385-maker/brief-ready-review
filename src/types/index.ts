export const PROJECT_TYPES = [
  'business-website',
  'ecommerce-website',
  'mobile-app',
  'saas-platform',
  'dashboard',
  'ai-application',
  'portfolio-website',
  'graphic-design',
  'automation-project',
  'general-software'
] as const;

export type ProjectType = typeof PROJECT_TYPES[number];
export type RequirementStatus = 'confirmed' | 'unclear';
export type RequirementSource = 'client' | 'user';
export type RequirementCategory =
  | 'objective' | 'features' | 'pages' | 'functional' | 'nonfunctional'
  | 'technology' | 'platform' | 'budget' | 'timeline' | 'audience'
  | 'deliverables' | 'design' | 'content' | 'integrations'
  | 'constraints' | 'acceptance'
  /* Round 4 — intelligence extensions */
  | 'commercial' | 'responsibility';

/**
 * Explicit disposition shown in the UI. Derived from status/flags plus the
 * temporal markers set during extraction; never inferred beyond the wording.
 */
export type RequirementDisposition =
  | 'mandatory' | 'optional' | 'conditional' | 'excluded'
  | 'deferred' | 'proposed' | 'undecided';

/** Operational rules run during use; approval-dependent work waits for a sign-off. */
export type ConditionKind = 'operational' | 'approval';

export interface Evidence {
  quote: string;
  start: number;
  end: number;
  sourceRef: string;
  /**
   * Set only when the quotation comes from an EARLIER client message than the
   * current `rawText` (a revision re-used an accepted requirement whose
   * sentence the client did not repeat). The quote and its offsets then belong
   * to this text, so highlighting and offset display stay truthful.
   */
  sourceText?: string;
}
export interface Requirement {
  id: string;
  text: string;
  category: RequirementCategory;
  status: RequirementStatus;
  evidence?: Evidence;
  explanation: string;
  optional: boolean;
  conditional: boolean;
  source: RequirementSource;
  userEdited?: boolean;
  /** Future possibility ("might add … later"); never a current commitment. */
  deferred?: boolean;
  /** Proposed but neither committed nor scheduled ("we could add …"). */
  proposed?: boolean;
  /** Set when conditional: what kind of condition applies. */
  conditionKind?: ConditionKind;
  /** The verbatim condition clause, when one exists. */
  condition?: string;
  /** Stakeholder role named as the subject of this requirement, if any. */
  stakeholder?: string;
  /** Explicit recurrence ("daily", "every 2 hours") when stated. */
  recurring?: string;
  /** Marks a stated milestone rather than a hard deadline. */
  milestone?: boolean;
  /** Set on negation-derived constraints and "(excluded)" technology entries. */
  excluded?: boolean;
  /**
   * The amount a spoken budget was read as, when the wording itself carries no
   * figure ("budget twenty thousand hai"). The requirement text stays verbatim;
   * this is the interpretation, shown beside it and labelled when the currency
   * had to be assumed.
   */
  interpretedAmount?: {
    amount: number;
    currency: string | null;
    assumed: boolean;
    display: string;
  };
}

/** A party explicitly named in the request. Only stated facts are recorded. */
export interface Stakeholder {
  id: string;
  name: string;
  evidence?: Evidence;
  /** Responsibilities only where the source states them for this party. */
  responsibilities: Responsibility[];
  /** Permissions/abilities only where the source states them ("can", "may"). */
  permissions: string[];
}

/**
 * Who supplies or does what. `owner: null` with status `unresolved` means the
 * client has not decided — the question field carries the clarification.
 */
export interface Responsibility {
  id: string;
  task: string;
  owner: string | null;
  status: 'confirmed' | 'unresolved';
  stakeholder?: string;
  evidence?: Evidence;
  question?: string;
}
export interface Ambiguity {
  id: string;
  phrase: string;
  start: number;
  end: number;
  explanation: string;
  consequence: string;
  question: string;
}
export interface MissingItem {
  id: string;
  key: string;
  label: string;
  status: 'missing' | 'unclear';
  importance: 'critical' | 'important' | 'optional';
  explanation: string;
  question: string;
}
export interface ClarificationQuestion {
  id: string;
  text: string;
  priority: 'critical' | 'important' | 'optional';
  sourceId?: string;
  edited?: boolean;
  /** Separates missing details from vague details. */
  kind?: 'missing' | 'vague' | 'undecided';
}
export interface Risk {
  id: string;
  title: string;
  severity: 'high' | 'medium' | 'low';
  explanation: string;
  mitigation: string;
  assessment: true;
}
export interface ReadinessCriterion {
  name: string;
  earned: number;
  possible: number;
  explanation: string;
}
export interface Readiness {
  score: number;
  criteria: ReadinessCriterion[];
  deductions: string[];
  disclaimer: string;
}
export interface DetectedLanguageInfo {
  code: string;
  label: string;
  basis: 'script' | 'stopwords' | 'ascii' | 'mixed' | 'romanised';
  mixed: boolean;
  /** True when a non-Latin language was recognised from romanised spelling. */
  romanised?: boolean;
}

/** Where speech-derived text came from, so evidence can be labelled honestly. */
export interface SpeechProvenance {
  provider: string;
  language: string;
  /** The approved transcript version the text was accepted from. */
  transcriptVersionId: string;
  approvedAt: string;
  /** True when the reviewer corrected the recognition before accepting it. */
  edited: boolean;
}
export interface Analysis {
  /** Language detected in the source request (honest indicator, not a translation). */
  detectedLanguage?: DetectedLanguageInfo;
  /** Which extraction rules actually ran: 'en' | 'hi' | 'kn' | 'mr' | 'en+hi' … or 'unsupported'. */
  extractionLanguage?: string;
  projectType: ProjectType;
  confidence: number;
  requirements: Requirement[];
  ambiguities: Ambiguity[];
  missing: MissingItem[];
  questions: ClarificationQuestion[];
  risks: Risk[];
  readiness: Readiness;
  suggestions: string[];
  /** Explicitly named parties with only their stated responsibilities/permissions. */
  stakeholders?: Stakeholder[];
  /** Confirmed and unresolved ownership records extracted from the source. */
  responsibilities?: Responsibility[];
  /** Present only when the analysed message came from a reviewed transcript. */
  speechProvenance?: SpeechProvenance;
}
export interface BriefSection {
  id: string;
  title: string;
  content: string;
}
export interface Brief {
  /** BCP-47 language the brief text was generated in (default 'en'). */
  language?: string;
  /** Writing direction for the brief (rtl for Arabic). */
  dir?: 'ltr' | 'rtl';
  title: string;
  overview: string;
  sections: BriefSection[];
  /** True once the user edits the brief; regeneration then preserves it. */
  userEdited?: boolean;
}
export interface ChecklistItem {
  id: string;
  title: string;
  description: string;
  sourceRequirementId?: string;
  classification: 'confirmed-deliverable' | 'derived-requirement' | 'suggested';
  priority: 'high' | 'medium' | 'low';
  verificationCondition: string;
  done: boolean;
  /**
   * Fingerprint of the requirement wording + verification condition this task
   * was generated from. When the requirement is reworded the fingerprint
   * changes, completion is invalidated and the reviewer is told why — a task
   * that says "within 1 second" must never stay ticked because "within 2
   * seconds" was ticked.
   */
  contentHash?: string;
  /** Stable identity of the requirement this task came from (category + normalized text). */
  requirementKey?: string;
  /** Free-text note written by the user; never touched by regeneration. */
  userNote?: string;
  /** True when the source requirement changed after this task was completed. */
  invalidated?: boolean;
  /** Wording the task had before the requirement changed (audit trail). */
  previousWording?: string;
  /** True for tasks the user added by hand; never removed by regeneration. */
  userAdded?: boolean;
}
export interface ProjectDraft {
  id: string;
  createdAt: string;
  /** The revised client message exactly as it was analysed. */
  rawText: string;
  /** Working copy: accepted requirements plus the changes approved so far. */
  analysis: Analysis;
  /** Comparison against the last accepted snapshot (holds the change records). */
  comparisonId: string;
  /** Snapshot of the revision — visible in history, marked `draft`. */
  snapshotId: string;
}

export interface Project {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  rawText: string;
  /**
   * Working text of the message composer. `rawText` is the message the accepted
   * analysis was built from — evidence offsets are validated against it, so the
   * studio must not overwrite it while a draft is being prepared.
   */
  composer?: string;
  projectTypeOverride: ProjectType | null;
  analysis: Analysis | null;
  brief: Brief | null;
  tasks: ChecklistItem[];
  questions: ClarificationQuestion[];
  /** Normalized texts of questions the user removed; never regenerated. */
  removedQuestions?: string[];
  /* Round 3 — version history, conflicts, answers and proposals.
     All optional so Round 2 data keeps loading unchanged. */
  snapshots?: RequirementSnapshot[];
  comparisons?: ScopeComparison[];
  conflicts?: ConflictRecord[];
  answers?: AnswerRecord[];
  proposals?: ProposedUpdate[];
  briefHistory?: BriefVersion[];
  /**
   * A revised client request that has been analysed but NOT accepted.
   *
   * The accepted state (analysis, brief, checklist, readiness) is untouched
   * while a draft exists; `analysis` here is a working copy that individual
   * scope changes are applied to. Publishing promotes it; discarding removes
   * the draft snapshot and comparison and leaves the accepted project exactly
   * as it was.
   */
  draft?: ProjectDraft;
}
export type PageName =
  | 'overview' | 'analysis' | 'brief' | 'deliverables'
  | 'questions' | 'risks' | 'workspace' | 'settings'
  /* Round 3 */
  | 'conflicts' | 'scope';

/* ═══════════════ Round 3 — Requirement Conflict Intelligence ═══════════════ */

export type ConflictType =
  | 'contradiction' | 'numeric' | 'budget' | 'timeline'
  | 'technology' | 'inclusion' | 'business-rule';
export type ConflictSeverity = 'high' | 'medium' | 'low';
/**
 * Reasoned certainty: `confirmed` = both statements are explicit and
 * incompatible as written; `potential` = likely conflict but context could
 * reconcile it; `needs-clarification` = the pair is ambiguous. Uncertain
 * comparisons are NEVER reported as confirmed.
 */
export type ConflictCertainty = 'confirmed' | 'potential' | 'needs-clarification';
export type ConflictReviewStatus = 'open' | 'acknowledged' | 'resolved' | 'dismissed';

export interface ConflictSide {
  /** Requirement id, or `responsibility:<id>` for obligation conflicts. */
  requirementId: string;
  text: string;
  evidence?: Evidence;
}
export interface ConflictStatusEvent {
  at: string;
  status: ConflictReviewStatus;
  note?: string;
  choice?: 'first' | 'second' | 'both';
  snapshotId?: string;
  restored?: boolean;
}
export interface ConflictResolutionState {
  choice: 'first' | 'second' | 'both';
  at: string;
  /** Full removed records are retained so reopening can restore them exactly. */
  removedRequirements: Requirement[];
  removedResponsibilities: Responsibility[];
  snapshotId?: string;
  restoredAt?: string;
  restoredAtSnapshotId?: string;
}
export interface ConflictRecord {
  /** Deterministic id (type + both texts) so review states survive re-analysis. */
  id: string;
  type: ConflictType;
  severity: ConflictSeverity;
  certainty: ConflictCertainty;
  first: ConflictSide;
  second: ConflictSide;
  explanation: string;
  impact: string;
  question: string;
  status: ConflictReviewStatus;
  note?: string;
  resolution?: ConflictResolutionState;
  history: ConflictStatusEvent[];
  detectedAt: string;
}

/* ═══════════════ Round 3 — Scope Change Tracker ═══════════════ */

export type SnapshotChangeStatus = 'initial' | 'revision' | 'follow-up' | 'restored' | 'draft';
/** Immutable record of one accepted state of the project. */
export interface RequirementSnapshot {
  id: string;
  projectId: string;
  version: number;
  createdAt: string;
  label?: string;
  notes?: string;
  /** Original client message exactly as analysed for this version. */
  rawText: string;
  sourceRef: string;
  requirements: Requirement[];
  /** Full analysis copy — history never references mutable state. */
  analysis: Analysis;
  readinessScore: number;
  /** Preserved brief version at the time of the snapshot. */
  brief?: Brief | null;
  parentSnapshotId?: string;
  changeStatus: SnapshotChangeStatus;
}

export type ScopeChangeKind = 'added' | 'removed' | 'modified' | 'unchanged' | 'needs-review';
export type ScopeReviewState = 'proposed' | 'accepted' | 'rejected';
export interface ScopeChangeValue {
  text: string;
  evidence?: Evidence;
  /**
   * How the client framed this wording. A change must carry it: re-creating a
   * requirement from the change alone used to reset these flags, which turned
   * “include chat if the budget allows” into a firm commitment once published.
   */
  optional?: boolean;
  conditional?: boolean;
  condition?: string;
  conditionKind?: Requirement['conditionKind'];
  deferred?: boolean;
  proposed?: boolean;
  recurring?: string;
  milestone?: boolean;
  excluded?: boolean;
  /** Spoken amount the wording was read as; carried so publishing keeps it. */
  interpretedAmount?: Requirement['interpretedAmount'];
}
export interface ScopeChange {
  id: string;
  kind: ScopeChangeKind;
  /** Stable normalized key (category|entity|stakeholder) — never a random id. */
  stableKey: string;
  category: RequirementCategory;
  before?: ScopeChangeValue;
  after?: ScopeChangeValue;
  explanation: string;
  /** Qualitative only — no invented cost totals or delivery estimates. */
  impact: { scope: string; schedule: string; cost: string };
  review: ScopeReviewState;
  note?: string;
}
export interface ScopeComparison {
  id: string;
  projectId: string;
  fromSnapshotId: string;
  toSnapshotId: string;
  fromVersion: number;
  toVersion: number;
  /** `follow-up` keeps unmentioned requirements; `full-revision` treats omissions as removals. */
  mode: 'follow-up' | 'full-revision';
  createdAt: string;
  changes: ScopeChange[];
  counts: { added: number; removed: number; modified: number; unchanged: number; needsReview: number };
}

/* ═══════════════ Round 3 — Interactive Clarification ═══════════════ */

export type AnswerStatus =
  | 'unanswered' | 'recorded' | 'needs-clarification'
  | 'proposed' | 'approved' | 'rejected';
export interface AnswerValidation {
  ok: boolean;
  issues: string[];
}
export interface AnswerRecord {
  id: string;
  projectId: string;
  questionId: string;
  questionText: string;
  /** The exact client response — never rewritten. */
  answerText: string;
  sourceRef: string;
  createdAt: string;
  status: AnswerStatus;
  validation: AnswerValidation;
  /** Extracted requirement candidates; each candidate's evidence quotes the answer verbatim. */
  candidates: Requirement[];
  /** Conflicts this answer has with accepted requirements (Conflict Center links). */
  conflictIds: string[];
  proposalId?: string;
  /** Present when the answer was dictated: which approved transcript it came from. */
  speechProvenance?: SpeechProvenance;
}

export interface ProposalRequirementChange {
  kind: 'add' | 'modify';
  stableKey: string;
  category: RequirementCategory;
  text: string;
  /** For `modify`: the accepted requirement text being replaced. */
  before?: string;
}
export interface ProposedUpdate {
  id: string;
  projectId: string;
  answerId: string;
  createdAt: string;
  /** `project.updatedAt` when built — the proposal is stale if the project moved on. */
  basedOnUpdatedAt: string;
  summary: string[];
  requirementChanges: ProposalRequirementChange[];
  /** Concrete requirement objects to insert on approval (evidence intact). */
  addRequirements: Requirement[];
  /** Requirement ids replaced on approval (modify changes). */
  replaceRequirementIds: string[];
  removeMissingKeys: string[];
  removeQuestionIds: string[];
  /** Ambiguities this answer resolves (the vague question it answered). */
  removeAmbiguityIds?: string[];
  before: { readiness: number; requirements: number; missing: number; questions: number };
  after: { readiness: number; requirements: number; missing: number; questions: number };
  /** Preview only — never applied without explicit approval. */
  briefPreview?: Brief | null;
  review: 'pending' | 'approved' | 'rejected';
  appliedAt?: string;
}

export interface BriefVersion {
  id: string;
  at: string;
  reason: string;
  brief: Brief;
}
