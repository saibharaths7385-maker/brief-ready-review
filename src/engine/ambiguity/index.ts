import type { Ambiguity } from '../../types';
import { makeId } from '../../utils/id';

type Rule = { pattern: RegExp; explanation: string; consequence: string; question: string; relevant: (context: string) => boolean };

const RULES: Rule[] = [
  { pattern: /\bmodern\b/gi, explanation: '“Modern” describes a broad style, not a specific visual direction.', consequence: 'The delivered design may not match the client’s expectations.', question: 'Which visual references, brand rules, and concrete style traits should “modern” mean?', relevant: c => /design|visual|website|app|interface|brand|look|style/i.test(c) },
  { pattern: /\bquickly\b/gi, explanation: '“Quickly” does not specify a measurable response-time or delivery target.', consequence: 'Performance or scheduling expectations may differ.', question: 'What response-time target or delivery date should “quickly” refer to?', relevant: c => /load|response|performance|finish|deliver|deadline|complete|project|work/i.test(c) },
  { pattern: /\bas soon as possible\b/gi, explanation: 'This phrase does not provide a date or duration.', consequence: 'The team cannot reliably schedule work or set a delivery commitment.', question: 'What calendar date or number of days should be used as the deadline?', relevant: () => true },
  { pattern: /\buser[- ]friendly\b/gi, explanation: '“User-friendly” is subjective without user tasks or usability criteria.', consequence: 'Usability disagreements may surface during review.', question: 'Which key user tasks should be easy, and how will usability be checked?', relevant: c => /app|site|website|interface|product|user|design/i.test(c) },
  /* Fix C: the context gate now recognises commercial subjects such as
     “product”, so “Keep the product affordable.” is flagged. */
  { pattern: /\baffordable\b/gi, explanation: '“Affordable” does not state a budget or acceptable price range.', consequence: 'Commercial expectations may be misaligned.', question: 'What budget range or maximum price is acceptable?', relevant: c => /budget|cost|price|product|project|build|design|service|shop|store|purchase|plan|subscription|money|spend|fee|business|company|client|customer|startup/i.test(c) },
  { pattern: /\bprofessional\b/gi, explanation: '“Professional” is a subjective design or quality description.', consequence: 'The delivered style or finish may not match expectations.', question: 'Can you share reference examples or specific visual qualities that define “professional”?', relevant: c => /design|visual|website|app|brand|logo|look|style/i.test(c) },
  { pattern: /\bsecure\b/gi, explanation: '“Secure” does not identify the data, threats, or security controls required.', consequence: 'Security scope and verification may be incomplete.', question: 'What data and security controls are required (for example, encryption, access roles, or a named standard)?', relevant: c => /app|site|data|login|account|payment|security|user|service|website/i.test(c) },
  { pattern: /\bfast\b/gi, explanation: '“Fast” is not a measurable performance target.', consequence: 'Performance acceptance may be disputed.', question: 'What load time, response time, or workload target should be met?', relevant: c => /load|response|performance|search|page|app|system|website/i.test(c) },
  { pattern: /\bscalable\b/gi, explanation: '“Scalable” does not state expected growth or a load target.', consequence: 'Architecture could be overbuilt or insufficient for actual demand.', question: 'What user, request, or data volume should the product support initially and later?', relevant: c => /system|app|platform|users|traffic|data|service/i.test(c) },
  { pattern: /\bsimple\b/gi, explanation: '“Simple” does not specify which tasks or functions are in scope.', consequence: 'Scope and review expectations may diverge.', question: 'Which specific tasks must be included, and what should be excluded?', relevant: c => /app|site|website|tool|project|design|interface|dashboard/i.test(c) },
  { pattern: /\battractive\b|\bbeautiful\b/gi, explanation: 'This is a subjective visual preference without a reference or review criterion.', consequence: 'Design approval may require avoidable rework.', question: 'Can you provide visual references, brand assets, or review criteria?', relevant: c => /design|visual|website|app|logo|brand|interface/i.test(c) },
  { pattern: /\bsimilar to\b/gi, explanation: 'A comparison alone does not identify which aspects should be reused or avoided.', consequence: 'The reference may be interpreted too broadly or copied in unintended ways.', question: 'Which specific interactions or visual elements should be used as a reference, and which should differ?', relevant: () => true }
];

/**
 * Contextual ambiguity detection (Fix C).
 *
 * Each vague phrase only fires when its surrounding context shows the phrase
 * is being used in the relevant sense, which avoids false positives such as
 * “The report is simple to read.” (no scope-relevant “simple”) or
 * “The team works fast.” (no performance-relevant “fast”).
 */
export function findAmbiguities(text: string): Ambiguity[] {
  const results: Ambiguity[] = [];
  for (const rule of RULES) {
    for (const match of text.matchAll(rule.pattern)) {
      const phrase = match[0];
      const start = match.index ?? 0;
      const end = start + phrase.length;
      /* Context excludes the phrase itself, so a rule cannot match its own trigger word. */
      const context = text.slice(Math.max(0, start - 80), start) + text.slice(end, Math.min(text.length, end + 100));
      if (!rule.relevant(context)) continue;
      results.push({
        id: makeId('amb'),
        phrase, start, end,
        explanation: rule.explanation,
        consequence: rule.consequence,
        question: rule.question
      });
    }
  }
  return results.sort((a, b) => a.start - b.start);
}

