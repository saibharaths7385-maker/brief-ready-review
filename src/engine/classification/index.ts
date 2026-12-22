import type { RequirementCategory, RequirementStatus } from '../../types';

export function classifyRequirementStatus(
  category: RequirementCategory,
  text: string
): RequirementStatus {
  const vague = /\b(modern|quickly|as soon as possible|user[- ]friendly|affordable|professional|secure|fast|scalable|simple|attractive|beautiful|easy to use|intuitive|soon)\b/i.test(text);
  const vagueRelevant = vague && (
    category === 'design' || category === 'nonfunctional' ||
    category === 'budget' || category === 'timeline' ||
    category === 'features' || category === 'functional'
  );
  return vagueRelevant ? 'unclear' : 'confirmed';
}

export function hasOptionalLanguage(text: string): boolean {
  return /\b(optional(?:ly)?|if possible|nice[- ]to[- ]have|would be nice|could include|may include)\b/i.test(text);
}
export function hasConditionalLanguage(text: string): boolean {
  return /\b(if|when|unless|only if|in case|once)\b/i.test(text);
}
