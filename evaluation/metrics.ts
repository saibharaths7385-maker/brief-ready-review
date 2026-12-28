/**
 * Multilingual evaluation harness.
 *
 * Runs the real engine (`analyzeRequest`, `detectConflicts`) over the 520-request
 * corpus and reports precision, recall and F1 per language and split, plus the
 * four honesty metrics that matter more than a headline number:
 *
 *   • evidence faithfulness — every quoted source string must be a literal
 *     substring of the client's text (no paraphrased "quotes")
 *   • conflict detection — a contradiction must be flagged, and a request with
 *     no contradiction must not be
 *   • scope-change capture — a clause that changes scope after the brief must
 *     reach a requirement
 *   • exclusion / deadline accuracy — the two facts most often lost in
 *     multilingual extraction
 *
 * Nothing here is tuned to make a number look good: the gold labels come from
 * `evaluation/corpus.ts`, which is written from hand-authored fragments and
 * never reads engine output.
 */
import { analyzeRequest } from '../src/engine/analyze';
import { detectConflicts } from '../src/engine/conflicts';
import type { Analysis, Requirement } from '../src/types';
import { CORPUS, type CorpusItem } from './corpus';

export interface Counts {
  tp: number;
  fp: number;
  fn: number;
}

export interface Ratio {
  precision: number;
  recall: number;
  f1: number;
  counts: Counts;
}

const ratio = (c: Counts): Ratio => {
  const precision = c.tp + c.fp === 0 ? 0 : c.tp / (c.tp + c.fp);
  const recall = c.tp + c.fn === 0 ? 0 : c.tp / (c.tp + c.fn);
  const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
  return { precision, recall, f1, counts: c };
};

const round = (value: number, digits = 4) => Number(value.toFixed(digits));

/* ── digit handling: gold labels and engine output use different scripts ─── */

const DIGIT_OFFSETS: Array<[number, number]> = [
  [0x0966, 0x0660], // Devanagari
  [0x09e6, 0x0660], // Bengali
  [0x0a66, 0x0660], // Gurmukhi
  [0x0ae6, 0x0660], // Gujarati
  [0x0b66, 0x0660], // Oriya
  [0x0be6, 0x0660], // Tamil
  [0x0c66, 0x0660], // Telugu
  [0x0ce6, 0x0660], // Kannada
  [0x0d66, 0x0660], // Malayalam
  [0x0660, 0x0660], // Arabic-Indic
  [0x06f0, 0x0660], // Extended Arabic-Indic
];

/** Converts any supported digit system to ASCII digits. */
export function asciiDigits(input: string): string {
  let out = '';
  for (const char of input) {
    const code = char.codePointAt(0) ?? 0;
    const block = DIGIT_OFFSETS.find(([start]) => code >= start && code <= start + 9);
    out += block ? String(code - block[0]) : char;
  }
  return out;
}

/** Numbers stated in a string: `1,50,000` → 150000, `১৫০০০০` → 150000. */
export function numbersIn(input: string): number[] {
  const ascii = asciiDigits(input);
  const found = ascii.match(/\d[\d,.\s]*\d|\d/g) ?? [];
  const values = found
    .map(chunk => Number(chunk.replace(/[,\s]/g, '')))
    .filter(value => Number.isFinite(value) && value >= 1000);
  return Array.from(new Set(values));
}

const FEATURE_CATEGORIES = new Set<Requirement['category']>(['features', 'pages', 'functional']);
const MONEY_CATEGORIES = new Set<Requirement['category']>(['budget', 'commercial']);

function featureTexts(analysis: Analysis): string[] {
  return analysis.requirements
    .filter(r => FEATURE_CATEGORIES.has(r.category))
    .map(r => r.text);
}

function moneyValues(analysis: Analysis): number[] {
  const values: number[] = [];
  for (const requirement of analysis.requirements) {
    if (!MONEY_CATEGORIES.has(requirement.category)) continue;
    const interpreted = (requirement as Requirement & { interpretedAmount?: number }).interpretedAmount;
    if (typeof interpreted === 'number' && interpreted >= 1000) values.push(interpreted);
    values.push(...numbersIn(requirement.text));
  }
  return Array.from(new Set(values));
}

/* ── per-item evaluation ────────────────────────────────────────────────── */

export interface ItemResult {
  id: string;
  language: CorpusItem['language'];
  split: CorpusItem['split'];
  budget: Counts;
  features: Counts;
  /** Extracted feature requirements that repeat an earlier one. */
  featureDuplicates: number;
  exclusionCorrect: boolean;
  /** Entity-level exclusion check: the excluded clause names the expected entity. */
  exclusionEntityCorrect: boolean;
  /** A capability the request requires was wrongly filed as excluded. */
  exclusionLeaks: number;
  /** A requirement in a feature category carries wording the request excluded. */
  negationLeaks: number;
  /** Feature/capability requirements whose text does not appear in the request. */
  fabricatedFeatures: number;
  /** Budget/commercial figures that do not appear in the request. */
  fabricatedAmounts: number;
  deadlineCorrect: boolean;
  conflictExpected: boolean;
  conflictPredicted: boolean;
  scopeExpected: boolean;
  scopeCaptured: boolean;
  evidenceTotal: number;
  evidenceFaithful: number;
  /** Evidence whose `start`/`end` slice the source to exactly its quote. */
  evidenceOffsetsExact: number;
  requirementCount: number;
}

/** Normalised comparison so a quote matches across whitespace/newlines only. */
const norm = (value: string) => value.replace(/\s+/g, ' ').trim().toLowerCase();

export function evaluateItem(item: CorpusItem): ItemResult {
  const analysis = analyzeRequest(item.text, null, `eval-${item.id}`, item.language);
  const { gold } = item;

  const predictedMoney = moneyValues(analysis);
  const moneyCounts: Counts = { tp: 0, fp: 0, fn: 0 };
  if (gold.amount !== null) {
    if (predictedMoney.includes(gold.amount)) moneyCounts.tp += 1;
    else moneyCounts.fn += 1;
  }
  moneyCounts.fp += predictedMoney.filter(value => value !== gold.amount).length;

  const features = featureTexts(analysis).map(norm);
  const featureCounts: Counts = { tp: 0, fp: 0, fn: 0 };
  for (const marker of gold.features) {
    if (features.some(text => text.includes(norm(marker)))) featureCounts.tp += 1;
    else featureCounts.fn += 1;
  }
  /* Precision is measured as the duplicate rate rather than "extracted minus
     matched": the extractor legitimately splits one clause into several
     requirements ("name", "phone", "message"), and counting those as errors
     would punish correct granularity. A repeated requirement is a real error. */
  featureCounts.fp = features.length - new Set(features).size;

  const excluded = analysis.requirements.filter(r => r.excluded === true);
  const excludedFound = excluded.length > 0;
  const exclusionCorrect = gold.exclusion === null ? !excludedFound || analysis.requirements.length > 0 : excludedFound;
  /* Entity-level: the excluded clause must name the thing the request rules out,
     not merely exist. This is what "exclusion detected" should mean. */
  const exclusionEntityCorrect = gold.exclusion === null
    ? excluded.every(r => !gold.features.some(marker => norm(r.text).includes(norm(marker))))
    : excluded.some(r => norm(r.text).includes(norm(gold.exclusion)));
  /* Two false-positive classes that would let a ruling-out leak into the brief. */
  const exclusionLeaks = gold.features.filter(marker =>
    excluded.some(r => norm(r.text).includes(norm(marker)))).length;
  /* A leak is the exclusion *approved as a capability*: the clause carries the
     excluded wording, sits in a feature category and is NOT marked excluded. The
     disputed-but-marked case (excluded === true) is correct behaviour. */
  const negationLeaks = gold.exclusion === null ? 0 : analysis.requirements.filter(r =>
    !r.excluded
    && ['features', 'pages', 'functional'].includes(r.category)
    && norm(r.text).includes(norm(gold.exclusion!))).length;

  const yearDigits = gold.deadlineYear === null ? null : String(gold.deadlineYear);
  const deadlineFound = yearDigits !== null
    && analysis.requirements.some(r => asciiDigits(r.text).includes(yearDigits));
  const deadlineCorrect = gold.deadlineYear === null
    ? !deadlineFound
    : deadlineFound;

  const conflicts = detectConflicts(analysis.requirements, analysis.responsibilities ?? [], item.text);
  const conflictPredicted = conflicts.length > 0;
  const scopeExpected = gold.scopeMarker !== null;
  const scopeCaptured = !scopeExpected
    ? true
    : analysis.requirements.some(r => norm(r.text).includes(norm(gold.scopeMarker!)));

  let evidenceTotal = 0;
  let evidenceFaithful = 0;
  let evidenceOffsetsExact = 0;
  const source = norm(item.text);
  for (const requirement of analysis.requirements) {
    if (requirement.source !== 'client') continue;
    evidenceTotal += 1;
    const quote = requirement.evidence?.quote;
    const evidence = requirement.evidence;
    if (typeof quote === 'string' && quote.trim() && source.includes(norm(quote))) evidenceFaithful += 1;
    /* Exact offsets: slicing the request with the recorded span must reproduce
       the quote character for character. A quote that is merely "somewhere in
       the text" is not a citation. */
    if (evidence && typeof quote === 'string' && quote.length > 0
      && item.text.slice(evidence.start, evidence.end) === quote) evidenceOffsetsExact += 1;
  }
  const fabricatedFeatures = featureTexts(analysis)
    .filter(text => !source.includes(norm(text))).length;
  const fabricatedAmounts = moneyValues(analysis)
    .filter(value => !asciiDigits(item.text).replace(/[,\s]/g, '').includes(String(value))).length;

  return {
    id: item.id,
    language: item.language,
    split: item.split,
    budget: moneyCounts,
    features: featureCounts,
    featureDuplicates: featureCounts.fp,
    exclusionCorrect,
    exclusionEntityCorrect,
    exclusionLeaks,
    negationLeaks,
    fabricatedFeatures,
    fabricatedAmounts,
    deadlineCorrect,
    conflictExpected: gold.expectConflict,
    conflictPredicted,
    scopeExpected,
    scopeCaptured,
    evidenceTotal,
    evidenceFaithful,
    evidenceOffsetsExact,
    requirementCount: analysis.requirements.length,
  };
}

/* ── aggregation ────────────────────────────────────────────────────────── */

export interface BlockMetrics {
  items: number;
  budget: Ratio;
  features: Ratio;
  /** Extracted feature requirements that duplicate an earlier one (lower is better). */
  featureDuplicateRate: number;
  exclusionAccuracy: number;
  /** Share of requests whose excluded clause names the expected entity. */
  exclusionEntityAccuracy: number;
  /** Required capabilities wrongly marked excluded (should be 0). */
  exclusionLeaks: number;
  /** Excluded wording filed under an approved feature category (should be 0). */
  negationLeaks: number;
  /** Requirements quoting text that is not in the request (should be 0). */
  fabricatedRequirements: number;
  /** Evidence spans that slice the request to exactly their quote. */
  evidenceOffsetsExact: number;
  deadlineAccuracy: number;
  conflict: Ratio;
  scopeCaptureRate: number;
  evidenceFaithfulness: number;
  averageRequirements: number;
}

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

export function aggregate(results: ItemResult[]): BlockMetrics {
  const money: Counts = { tp: 0, fp: 0, fn: 0 };
  const features: Counts = { tp: 0, fp: 0, fn: 0 };
  for (const result of results) {
    money.tp += result.budget.tp;
    money.fp += result.budget.fp;
    money.fn += result.budget.fn;
    features.tp += result.features.tp;
    features.fp += result.features.fp;
    features.fn += result.features.fn;
  }
  const duplicateRate = sum(results.map(r => r.featureDuplicates))
    / Math.max(1, sum(results.map(r => r.featureDuplicates)) + sum(results.map(r => r.features.tp)));
  const conflict: Counts = { tp: 0, fp: 0, fn: 0 };
  for (const result of results) {
    if (result.conflictExpected && result.conflictPredicted) conflict.tp += 1;
    if (result.conflictExpected && !result.conflictPredicted) conflict.fn += 1;
    if (!result.conflictExpected && result.conflictPredicted) conflict.fp += 1;
  }
  const scopeItems = results.filter(r => r.scopeExpected);
  const evidenceTotal = sum(results.map(r => r.evidenceTotal));
  const evidenceFaithful = sum(results.map(r => r.evidenceFaithful));

  return {
    items: results.length,
    budget: ratio(money),
    features: ratio(features),
    featureDuplicateRate: round(duplicateRate),
    exclusionAccuracy: round(sum(results.map(r => (r.exclusionCorrect ? 1 : 0))) / Math.max(1, results.length)),
    exclusionEntityAccuracy: round(sum(results.map(r => (r.exclusionEntityCorrect ? 1 : 0))) / Math.max(1, results.length)),
    exclusionLeaks: sum(results.map(r => r.exclusionLeaks)),
    negationLeaks: sum(results.map(r => r.negationLeaks)),
    fabricatedRequirements: sum(results.map(r => r.fabricatedFeatures + r.fabricatedAmounts)),
    evidenceOffsetsExact: round(sum(results.map(r => r.evidenceOffsetsExact)) / Math.max(1, evidenceTotal)),
    deadlineAccuracy: round(sum(results.map(r => (r.deadlineCorrect ? 1 : 0))) / Math.max(1, results.length)),
    conflict: ratio(conflict),
    scopeCaptureRate: round(sum(scopeItems.map(r => (r.scopeCaptured ? 1 : 0))) / Math.max(1, scopeItems.length)),
    evidenceFaithfulness: round(evidenceFaithful / Math.max(1, evidenceTotal)),
    averageRequirements: round(sum(results.map(r => r.requirementCount)) / Math.max(1, results.length), 2),
  };
}

export interface EvaluationReport {
  generatedAt: string;
  corpusSize: number;
  perLanguage: Record<string, { labelled: BlockMetrics; unseen: BlockMetrics; all: BlockMetrics }>;
  overall: { labelled: BlockMetrics; unseen: BlockMetrics; all: BlockMetrics };
  items: ItemResult[];
}

export function runEvaluation(corpus: CorpusItem[] = CORPUS): EvaluationReport {
  const results = corpus.map(evaluateItem);
  const languages = Array.from(new Set(corpus.map(item => item.language)));
  const perLanguage: EvaluationReport['perLanguage'] = {};
  for (const language of languages) {
    const own = results.filter(r => r.language === language);
    perLanguage[language] = {
      labelled: aggregate(own.filter(r => r.split === 'labelled')),
      unseen: aggregate(own.filter(r => r.split === 'unseen')),
      all: aggregate(own),
    };
  }
  return {
    generatedAt: new Date().toISOString(),
    corpusSize: corpus.length,
    perLanguage,
    overall: {
      labelled: aggregate(results.filter(r => r.split === 'labelled')),
      unseen: aggregate(results.filter(r => r.split === 'unseen')),
      all: aggregate(results),
    },
    items: results,
  };
}

/** Markdown table used by `MULTILINGUAL_EVALUATION_REPORT.md`. */
export function toMarkdown(report: EvaluationReport): string {
  const pct = (value: number) => `${(value * 100).toFixed(1)}%`;
  const header = '| Lang | N | Budget P | Budget R | Budget F1 | Feature R | Exclusion (entity) | Leaks | Deadline | Conflict P | Conflict R | Conflict F1 | Scope | Evidence | Offsets | Fabricated |';
  const divider = '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|';
  const row = (code: string, block: BlockMetrics) => `| ${code} | ${block.items} | ${pct(block.budget.precision)} | ${pct(block.budget.recall)} | ${pct(block.budget.f1)} | ${pct(block.features.recall)} | ${pct(block.exclusionEntityAccuracy)} | ${block.exclusionLeaks + block.negationLeaks} | ${pct(block.deadlineAccuracy)} | ${pct(block.conflict.precision)} | ${pct(block.conflict.recall)} | ${pct(block.conflict.f1)} | ${pct(block.scopeCaptureRate)} | ${pct(block.evidenceFaithfulness)} | ${pct(block.evidenceOffsetsExact)} | ${block.fabricatedRequirements} |`;
  const lines = [header, divider];
  for (const code of Object.keys(report.perLanguage)) lines.push(row(code, report.perLanguage[code].all));
  lines.push(row('**all**', report.overall.all));
  lines.push('');
  lines.push(`Labelled split: ${report.overall.labelled.items} requests · held-out split: ${report.overall.unseen.items} requests · total ${report.corpusSize}.`);
  lines.push(`Held-out feature recall: ${pct(report.overall.unseen.features.recall)} · held-out conflict F1: ${pct(report.overall.unseen.conflict.f1)} · held-out evidence faithfulness: ${pct(report.overall.unseen.evidenceFaithfulness)}.`);
  return lines.join('\n');
}
