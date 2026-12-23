import { z } from 'zod';
import { PROJECT_TYPES } from '../types';

const Evidence = z.object({
  quote: z.string().max(50000), start: z.number().int().min(0), end: z.number().int().min(1),
  sourceRef: z.string().max(300)
});
const Requirement = z.object({
  id: z.string().max(150), text: z.string().max(5000),
  category: z.enum(['objective','features','pages','functional','nonfunctional','technology','platform','budget','timeline','audience','deliverables','design','content','integrations','constraints','acceptance']),
  status: z.enum(['confirmed','unclear']), evidence: Evidence.optional(),
  explanation: z.string().max(2000), optional: z.boolean(), conditional: z.boolean(),
  source: z.enum(['client','user']), userEdited: z.boolean().optional()
});
const Ambiguity = z.object({
  id: z.string().max(150), phrase: z.string().max(500), start: z.number().int().min(0), end: z.number().int().min(1),
  explanation: z.string().max(2000), consequence: z.string().max(2000), question: z.string().max(2000)
});
const Missing = z.object({
  id: z.string().max(150), key: z.string().max(150), label: z.string().max(500),
  status: z.enum(['missing','unclear']), importance: z.enum(['critical','important','optional']),
  explanation: z.string().max(2000), question: z.string().max(2000)
});
const Question = z.object({
  id: z.string().max(150), text: z.string().max(2000),
  priority: z.enum(['critical','important','optional']), sourceId: z.string().max(150).optional(),
  edited: z.boolean().optional(), kind: z.enum(['missing','vague']).optional()
});
const Risk = z.object({
  id: z.string().max(150), title: z.string().max(500), severity: z.enum(['high','medium','low']),
  explanation: z.string().max(2000), mitigation: z.string().max(2000), assessment: z.literal(true)
});
const Readiness = z.object({
  score: z.number().min(0).max(100),
  criteria: z.array(z.object({ name: z.string().max(300), earned: z.number(), possible: z.number(), explanation: z.string().max(2000) })).max(30),
  deductions: z.array(z.string().max(2000)).max(100), disclaimer: z.string().max(2000)
});
const Analysis = z.object({
  projectType: z.enum(PROJECT_TYPES), confidence: z.number().min(0).max(1),
  requirements: z.array(Requirement).max(500), ambiguities: z.array(Ambiguity).max(500),
  missing: z.array(Missing).max(100), questions: z.array(Question).max(200),
  risks: z.array(Risk).max(200), readiness: Readiness,
  suggestions: z.array(z.string().max(2000)).max(100)
});
const Brief = z.object({
  title: z.string().max(500), overview: z.string().max(10000),
  sections: z.array(z.object({ id: z.string().max(150), title: z.string().max(500), content: z.string().max(30000) })).max(100),
  userEdited: z.boolean().optional()
});
const Task = z.object({
  id: z.string().max(150), title: z.string().max(1000), description: z.string().max(5000),
  sourceRequirementId: z.string().max(150).optional(),
  classification: z.enum(['confirmed-deliverable','derived-requirement','suggested']),
  priority: z.enum(['high','medium','low']), verificationCondition: z.string().max(5000), done: z.boolean()
});

export const ProjectSchema = z.object({
  id: z.string().max(150), name: z.string().max(300),
  createdAt: z.string().max(100), updatedAt: z.string().max(100),
  rawText: z.string().max(50000),
  projectTypeOverride: z.enum(PROJECT_TYPES).nullable(),
  analysis: Analysis.nullable(), brief: Brief.nullable(),
  tasks: z.array(Task).max(500), questions: z.array(Question).max(200),
  removedQuestions: z.array(z.string().max(500)).max(500).optional()
});
export const ProjectListSchema = z.array(ProjectSchema).max(200);

