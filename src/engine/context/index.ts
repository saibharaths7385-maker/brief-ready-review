import type { ProjectType } from '../../types';

const RULES: Array<{ type: ProjectType; weight: number; patterns: RegExp[] }> = [
  { type: 'ecommerce-website', weight: 5, patterns: [/\be-?commerce\b/i, /\bonline (?:store|shop)\b/i, /\bshopping cart\b/i, /\bproduct catalogue\b/i, /\bcheckout\b/i] },
  { type: 'portfolio-website', weight: 5, patterns: [/\bportfolio\b/i, /\bshowcase my work\b/i, /\bcase studies\b/i] },
  { type: 'mobile-app', weight: 5, patterns: [/\bmobile app\b/i, /\bios app\b/i, /\bandroid app\b/i, /\biphone app\b/i] },
  { type: 'ai-application', weight: 5, patterns: [/\bai (?:app|application|assistant|chatbot)\b/i, /\bchatbot\b/i, /\blanguage model\b/i, /\bmachine learning\b/i] },
  { type: 'automation-project', weight: 5, patterns: [/\bautomate\b/i, /\bautomation\b/i, /\bworkflow automation\b/i, /\bsync .* automatically\b/i] },
  { type: 'dashboard', weight: 5, patterns: [/\bdashboard\b/i, /\banalytics console\b/i, /\badmin panel\b/i, /\breporting panel\b/i] },
  { type: 'graphic-design', weight: 5, patterns: [/\bgraphic design\b/i, /\blogo design\b/i, /\bbrand identity\b/i, /\bposter design\b/i, /\bpackaging design\b/i] },
  { type: 'saas-platform', weight: 4, patterns: [/\bsaas\b/i, /\bsubscription platform\b/i, /\bsoftware as a service\b/i, /\bweb application\b/i] },
  { type: 'business-website', weight: 3, patterns: [/\bwebsite\b/i, /\bweb site\b/i, /\blanding page\b/i, /\brestaurant site\b/i, /\bcompany site\b/i] }
];

export function classifyProject(text: string): { type: ProjectType; confidence: number } {
  const scores = new Map<ProjectType, number>();
  for (const rule of RULES) {
    const hits = rule.patterns.reduce((sum, pattern) => sum + (pattern.test(text) ? 1 : 0), 0);
    if (hits) scores.set(rule.type, (scores.get(rule.type) ?? 0) + hits * rule.weight);
  }
  const ranked = [...scores.entries()].sort((a, b) => b[1] - a[1]);
  if (!ranked.length) return { type: 'general-software', confidence: 0.25 };
  const [type, top] = ranked[0];
  const second = ranked[1]?.[1] ?? 0;
  const confidence = Math.max(0.35, Math.min(0.95, 0.55 + (top - second) / 20));
  return { type, confidence: Math.round(confidence * 100) / 100 };
}
export function classifyProjectType(text: string): ProjectType {
  return classifyProject(text).type;
}

