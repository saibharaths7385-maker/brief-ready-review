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
  basis: 'script' | 'stopwords' | 'ascii' | 'mixed';
  mixed: boolean;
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
}
export interface Project {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  rawText: string;
  projectTypeOverride: ProjectType | null;
  analysis: Analysis | null;
  brief: Brief | null;
  tasks: ChecklistItem[];
  questions: ClarificationQuestion[];
  /** Normalized texts of questions the user removed; never regenerated. */
  removedQuestions?: string[];
}
export type PageName =
  | 'overview' | 'analysis' | 'brief' | 'deliverables'
  | 'questions' | 'risks' | 'workspace' | 'settings';
