/**
 * Voice evaluation metrics — §9.
 *
 * A metric is only worth its definition. These functions compute WER, CER,
 * number/date accuracy, requirement-extraction accuracy and latency from a list
 * of (reference, hypothesis) pairs, and they tag every result with where it came
 * from:
 *
 *   source: 'real'      — measured on recordings of actual speech
 *   source: 'simulated' — produced by a scripted provider or synthetic pairs
 *
 * The distinction is part of the data, not part of the prose, so a summary can
 * never quietly present simulated numbers as recognition accuracy. Nothing in
 * this repository currently produces `source: 'real'` results: no reference audio
 * exists here (see VOICE_BENCHMARK_RESULTS.json).
 */

export type ResultSource = 'real' | 'simulated';

export interface EvaluationPair {
  id: string;
  language: string;
  /** Languages present in a mixed-language sample. */
  languages?: string[];
  reference: string;
  hypothesis: string;
  /** True when this sample is code-switched. */
  mixed?: boolean;
  /** Optional per-sample latency measurement, milliseconds. */
  latencyMs?: number;
}

export interface SampleScore {
  id: string;
  language: string;
  mixed: boolean;
  wer: number;
  cer: number;
  numbersOk: boolean | null;
  datesOk: boolean | null;
  latencyMs: number | null;
}

export interface AggregateScore {
  samples: number;
  wer: number;
  cer: number;
  numberAccuracy: number | null;
  dateAccuracy: number | null;
  latencyP50Ms: number | null;
  latencyP95Ms: number | null;
}

export interface EvaluationSummary {
  source: ResultSource;
  generatedAt: string;
  byLanguage: Record<string, AggregateScore>;
  mixed: AggregateScore | null;
  overall: AggregateScore;
  /** Plain statement of what these numbers are, shown next to them. */
  label: string;
}

const NUMBER_PATTERN = /(?:₹|\$|€|£)?\s?\d[\d,]*(?:\.\d+)?/g;
const DATE_PATTERN = /\b(?:\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}|\d{1,2}\s+[A-Za-z\u0900-\u097F]+\s+\d{2,4}|[A-Za-z]+\s+\d{1,2},?\s+\d{2,4})\b/g;

/** Tokens for WER: case-folded words, punctuation ignored. */
export function tokens(text: string): string[] {
  return text.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
}

/** Levenshtein distance over two token sequences. */
export function editDistance<T>(reference: T[], hypothesis: T[]): number {
  const rows = reference.length + 1;
  const cols = hypothesis.length + 1;
  let previous = new Array<number>(cols).fill(0).map((_, index) => index);
  for (let row = 1; row < rows; row += 1) {
    const current = new Array<number>(cols).fill(0);
    current[0] = row;
    for (let col = 1; col < cols; col += 1) {
      const cost = reference[row - 1] === hypothesis[col - 1] ? 0 : 1;
      current[col] = Math.min(
        (previous[col] ?? 0) + 1,
        (current[col - 1] ?? 0) + 1,
        (previous[col - 1] ?? 0) + cost,
      );
    }
    previous = current;
  }
  return previous[cols - 1] ?? 0;
}

/** Word error rate. An empty reference scores 0 when the hypothesis is empty. */
export function wordErrorRate(reference: string, hypothesis: string): number {
  const ref = tokens(reference);
  const hyp = tokens(hypothesis);
  if (ref.length === 0) return hyp.length === 0 ? 0 : 1;
  return editDistance(ref, hyp) / ref.length;
}

/** Character error rate. */
export function characterErrorRate(reference: string, hypothesis: string): number {
  const ref = [...reference.replace(/\s+/g, ' ').trim()];
  const hyp = [...hypothesis.replace(/\s+/g, ' ').trim()];
  if (ref.length === 0) return hyp.length === 0 ? 0 : 1;
  return editDistance(ref, hyp) / ref.length;
}

function figures(text: string): string[] {
  return [...text.matchAll(NUMBER_PATTERN)].map((match) => match[0].replace(/[\s,₹$€£]/g, ''));
}

function dates(text: string): string[] {
  return [...text.matchAll(DATE_PATTERN)].map((match) => match[0].toLowerCase().replace(/[,.]/g, ''));
}

/** Figures are compared in digit form; references are transcribed with digits.
 *  null when the reference contains no figure (nothing to be right about). */
export function numbersPreserved(reference: string, hypothesis: string): boolean | null {
  const expected = figures(reference);
  if (expected.length === 0) return null;
  const actual = figures(hypothesis);
  return expected.every((figure) => actual.includes(figure));
}

export function datesPreserved(reference: string, hypothesis: string): boolean | null {
  const expected = dates(reference);
  if (expected.length === 0) return null;
  const actual = dates(hypothesis);
  return expected.every((date) => actual.includes(date));
}

function mean(values: number[]): number {
  return values.length ? values.reduce((total, value) => total + value, 0) / values.length : 0;
}

function percentile(values: number[], p: number): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.round((p / 100) * (sorted.length - 1))));
  return sorted[index] ?? null;
}

export function scorePair(pair: EvaluationPair): SampleScore {
  return {
    id: pair.id,
    language: pair.language,
    mixed: Boolean(pair.mixed),
    wer: wordErrorRate(pair.reference, pair.hypothesis),
    cer: characterErrorRate(pair.reference, pair.hypothesis),
    numbersOk: numbersPreserved(pair.reference, pair.hypothesis),
    datesOk: datesPreserved(pair.reference, pair.hypothesis),
    latencyMs: pair.latencyMs ?? null,
  };
}

function aggregate(scores: SampleScore[]): AggregateScore {
  const numbers = scores.map((score) => score.numbersOk).filter((value): value is boolean => value !== null);
  const dateResults = scores.map((score) => score.datesOk).filter((value): value is boolean => value !== null);
  const latencies = scores.map((score) => score.latencyMs).filter((value): value is number => value !== null);
  return {
    samples: scores.length,
    wer: mean(scores.map((score) => score.wer)),
    cer: mean(scores.map((score) => score.cer)),
    numberAccuracy: numbers.length ? numbers.filter(Boolean).length / numbers.length : null,
    dateAccuracy: dateResults.length ? dateResults.filter(Boolean).length / dateResults.length : null,
    latencyP50Ms: percentile(latencies, 50),
    latencyP95Ms: percentile(latencies, 95),
  };
}

/** Aggregate a run, keeping real and simulated results in separate summaries. */
export function summarise(pairs: EvaluationPair[], source: ResultSource, now = new Date()): EvaluationSummary {
  const scores = pairs.map(scorePair);
  const byLanguage: Record<string, AggregateScore> = {};
  for (const language of new Set(scores.map((score) => score.language))) {
    byLanguage[language] = aggregate(scores.filter((score) => score.language === language));
  }
  const mixedScores = scores.filter((score) => score.mixed);
  return {
    source,
    generatedAt: now.toISOString(),
    byLanguage,
    mixed: mixedScores.length ? aggregate(mixedScores) : null,
    overall: aggregate(scores),
    label: source === 'real'
      ? 'Measured on recorded speech.'
      : 'SIMULATED — scripted provider output or synthetic pairs. Not recognition accuracy.',
  };
}

/** Corpus manifest entry, matching voice-evaluation/corpus.example.json. */
export interface VoiceSample {
  id: string;
  language: string;
  languages?: string[];
  mixed?: boolean;
  /** Path to the recording, relative to the corpus directory. */
  audio: string;
  /** What was actually said, transcribed by hand. */
  reference: string;
  tags?: string[];
}

export interface CorpusManifest {
  version: number;
  /** Required coverage per language. */
  perLanguageTarget: number;
  mixedTarget: number;
  samples: VoiceSample[];
}

/** Report the gaps between a manifest and the required coverage. */
export function corpusCoverage(manifest: CorpusManifest, languages: string[]) {
  const counts: Record<string, number> = {};
  for (const language of languages) counts[language] = manifest.samples.filter((sample) => sample.language === language && !sample.mixed).length;
  const mixed = manifest.samples.filter((sample) => sample.mixed).length;
  const missing = Object.entries(counts).filter(([, count]) => count < manifest.perLanguageTarget).map(([language, count]) => ({
    language, have: count, need: manifest.perLanguageTarget,
  }));
  return {
    counts,
    mixed,
    missing,
    mixedShortfall: Math.max(0, manifest.mixedTarget - mixed),
    complete: missing.length === 0 && mixed >= manifest.mixedTarget,
  };
}
