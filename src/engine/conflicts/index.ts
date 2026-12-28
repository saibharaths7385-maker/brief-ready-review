export {
  detectConflicts,
  mergeConflictRecords,
} from './detect';
export {
  normalizeRequirement,
  normalizeResponsibility,
  stableRequirementKey,
  contentTokens,
  tokenOverlap,
  parseNumbers,
  parseDates,
  contentHash,
} from './normalize';
export type {
  NormalizedRequirement,
  NormalizedResponsibility,
  NumericConstraint,
  DateConstraint,
} from './normalize';
export {
  applyConflictResolution,
  conflictSides,
  parseConflictChoice,
} from './resolution';
export type {
  ConflictChoice,
  ConflictResolutionResult,
} from './resolution';
