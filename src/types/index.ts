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
  | 'constraints' | 'acceptance';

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
  kind?: 'missing' | 'vague';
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
export interface Analysis {
  projectType: ProjectType;
  confidence: number;
  requirements: Requirement[];
  ambiguities: Ambiguity[];
  missing: MissingItem[];
  questions: ClarificationQuestion[];
  risks: Risk[];
  readiness: Readiness;
  suggestions: string[];
}
export interface BriefSection {
  id: string;
  title: string;
  content: string;
}
export interface Brief {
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
export type PageName = 'home' | 'workspace' | 'analysis' | 'brief' | 'settings';
