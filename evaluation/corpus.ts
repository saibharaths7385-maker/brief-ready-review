/**
 * Builds the 520-request multilingual evaluation corpus from the authored
 * fragments: thirty labelled requests plus ten held-out requests per language
 * (13 × 40 = 520).
 *
 * The templates decide *which* fragments are combined; the gold labels are read
 * straight off the fragments that were used, so a label is never derived from
 * engine output. The held-out ten reuse the same vocabulary in combinations the
 * labelled thirty never use — they test unseen compositions, not unseen
 * language, and the evaluation report says so.
 */
import { FRAGMENTS, type LanguageFragments } from './fragments';
import type { LocaleCode } from '../src/i18n';

export interface Gold {
  /** Amount the request states as the budget, when it states one. */
  amount: number | null;
  /** Markers of the feature clauses that must survive into a requirement. */
  features: string[];
  /** Marker of the excluded clause, when the request excludes something. */
  exclusion: string | null;
  /** Year of the stated deadline, when one is stated. */
  deadlineYear: number | null;
  /** Two contradictory figures were included. */
  expectConflict: boolean;
  /** Marker of a clause that changes scope after the initial brief. */
  scopeMarker: string | null;
}

export interface CorpusItem {
  id: string;
  language: LocaleCode;
  split: 'labelled' | 'unseen';
  template: string;
  text: string;
  gold: Gold;
}

const join = (...parts: string[]) => parts.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();

const pick = <T,>(list: T[], index: number): T => list[index % list.length];

interface TemplateOutput {
  parts: string[];
  gold: Gold;
}

type Template = (f: LanguageFragments, variant: number) => TemplateOutput;

const empty = (): Gold => ({ amount: null, features: [], exclusion: null, deadlineYear: null, expectConflict: false, scopeMarker: null });

/** The thirty labelled templates: ten shapes × three variants. */
export const LABELLED_TEMPLATES: Array<{ name: string; build: Template }> = [
  {
    name: 'objective-features-budget-deadline',
    build: (f, v) => {
      const budget = pick(f.budgets, v);
      const deadline = pick(f.deadlines, v);
      return {
        parts: [f.objective.text, pick(f.features, v).text, pick(f.features, v + 1).text, budget.text, deadline.text],
        gold: { ...empty(), amount: budget.amount, features: [pick(f.features, v).marker, pick(f.features, v + 1).marker], deadlineYear: deadline.year },
      };
    },
  },
  {
    name: 'objective-features-exclusion',
    build: (f, v) => {
      /* The variant rotates which three feature clauses are used, so each of the
         three requests sharing this shape is a genuinely different request. */
      const chosen = [pick(f.features, v), pick(f.features, v + 1), pick(f.features, v + 3)];
      return {
        parts: [f.objective.text, ...chosen.map(c => c.text), f.exclusions[0].text],
        gold: { ...empty(), features: chosen.map(c => c.marker), exclusion: f.exclusions[0].marker },
      };
    },
  },
  {
    name: 'budget-deadline-exclusion',
    build: (f, v) => ({
      parts: [f.objective.text, pick(f.budgets, v + 1).text, pick(f.deadlines, v + 1).text, f.exclusions[v % 2].text, pick(f.features, v + 2).text],
      gold: { ...empty(), amount: pick(f.budgets, v + 1).amount, exclusion: f.exclusions[v % 2].marker, deadlineYear: pick(f.deadlines, v + 1).year, features: [pick(f.features, v + 2).marker] },
    }),
  },
  {
    name: 'conflicting-budgets',
    build: (f, v) => ({
      parts: [f.objective.text, pick(f.features, v + 2).text, pick(f.features, v + 3).text, v % 2 ? f.conflict.b.text : f.conflict.a.text, v % 2 ? f.conflict.a.text : f.conflict.b.text],
      gold: { ...empty(), amount: v % 2 ? f.conflict.b.amount : f.conflict.a.amount, features: [pick(f.features, v + 2).marker, pick(f.features, v + 3).marker], expectConflict: true },
    }),
  },
  {
    name: 'scope-change',
    build: (f, v) => ({
      parts: [f.objective.text, pick(f.features, v + 1).text, pick(f.features, v + 4).text, f.scopeChanges[v % 2].text],
      gold: { ...empty(), features: [pick(f.features, v + 1).marker, pick(f.features, v + 4).marker], scopeMarker: f.scopeChanges[v % 2].marker },
    }),
  },
  {
    name: 'features-budget',
    build: (f, v) => ({
      parts: [f.objective.text, pick(f.features, v).text, pick(f.features, v + 2).text, pick(f.budgets, v + 2).text],
      gold: { ...empty(), amount: pick(f.budgets, v + 2).amount, features: [pick(f.features, v).marker, pick(f.features, v + 2).marker] },
    }),
  },
  {
    name: 'single-feature-deadline-exclusion',
    build: (f, v) => ({
      parts: [f.objective.text, pick(f.features, v + 3).text, pick(f.deadlines, v + 2).text, f.exclusions[v % 2].text],
      gold: { ...empty(), features: [pick(f.features, v + 3).marker], exclusion: f.exclusions[v % 2].marker, deadlineYear: pick(f.deadlines, v + 2).year },
    }),
  },
  {
    name: 'conflicting-budgets-features',
    build: (f, v) => ({
      parts: [f.objective.text, pick(f.features, v).text, pick(f.features, v + 3).text, pick(f.features, v + 4).text, f.conflict.a.text, f.conflict.b.text],
      gold: { ...empty(), amount: f.conflict.a.amount, features: [pick(f.features, v).marker, pick(f.features, v + 3).marker, pick(f.features, v + 4).marker], expectConflict: true },
    }),
  },
  {
    name: 'scope-change-single',
    build: (f, v) => ({
      parts: [f.objective.text, pick(f.features, v + 1).text, f.scopeChanges[(v + 1) % 2].text],
      gold: { ...empty(), features: [pick(f.features, v + 1).marker], scopeMarker: f.scopeChanges[(v + 1) % 2].marker },
    }),
  },
  {
    name: 'full-request',
    build: (f, v) => ({
      parts: [f.objective.text, pick(f.features, v).text, pick(f.features, v + 1).text, pick(f.features, v + 2).text, pick(f.features, v + 3).text, pick(f.budgets, v).text, pick(f.deadlines, v).text, f.exclusions[v % 2].text],
      gold: { ...empty(), amount: pick(f.budgets, v).amount, features: [pick(f.features, v).marker, pick(f.features, v + 1).marker, pick(f.features, v + 2).marker, pick(f.features, v + 3).marker], exclusion: f.exclusions[v % 2].marker, deadlineYear: pick(f.deadlines, v).year },
    }),
  },
];

/** Ten held-out shapes, deliberately different combinations. */
export const UNSEEN_TEMPLATES: Array<{ name: string; build: Template }> = [
  {
    name: 'u-feature-budget-deadline',
    build: f => ({
      parts: [f.objective.text, f.features[4].text, f.budgets[1].text, f.deadlines[2].text],
      gold: { ...empty(), amount: f.budgets[1].amount, features: [f.features[4].marker], deadlineYear: f.deadlines[2].year },
    }),
  },
  {
    name: 'u-feature-exclusion',
    build: f => ({
      parts: [f.objective.text, f.features[2].text, f.exclusions[1].text],
      gold: { ...empty(), features: [f.features[2].marker], exclusion: f.exclusions[1].marker },
    }),
  },
  {
    name: 'u-features-budget-exclusion',
    build: f => ({
      parts: [f.objective.text, f.features[1].text, f.features[3].text, f.budgets[2].text, f.exclusions[0].text],
      gold: { ...empty(), amount: f.budgets[2].amount, features: [f.features[1].marker, f.features[3].marker], exclusion: f.exclusions[0].marker },
    }),
  },
  {
    name: 'u-conflict-reversed',
    build: f => ({
      parts: [f.objective.text, f.conflict.b.text, f.conflict.a.text],
      gold: { ...empty(), amount: f.conflict.b.amount, expectConflict: true },
    }),
  },
  {
    name: 'u-scope-deadline',
    build: f => ({
      parts: [f.objective.text, f.features[0].text, f.scopeChanges[0].text, f.deadlines[1].text],
      gold: { ...empty(), features: [f.features[0].marker], scopeMarker: f.scopeChanges[0].marker, deadlineYear: f.deadlines[1].year },
    }),
  },
  {
    name: 'u-two-features-scope',
    build: f => ({
      parts: [f.objective.text, f.features[3].text, f.features[1].text, f.scopeChanges[1].text],
      gold: { ...empty(), features: [f.features[3].marker, f.features[1].marker], scopeMarker: f.scopeChanges[1].marker },
    }),
  },
  {
    name: 'u-features-deadline',
    build: f => ({
      parts: [f.objective.text, f.features[2].text, f.features[4].text, f.deadlines[0].text],
      gold: { ...empty(), features: [f.features[2].marker, f.features[4].marker], deadlineYear: f.deadlines[0].year },
    }),
  },
  {
    name: 'u-budget-deadline-only',
    build: f => ({
      parts: [f.objective.text, f.budgets[0].text, f.deadlines[2].text],
      gold: { ...empty(), amount: f.budgets[0].amount, deadlineYear: f.deadlines[2].year },
    }),
  },
  {
    name: 'u-everything',
    build: f => ({
      parts: [f.objective.text, ...f.features.map(x => x.text), f.budgets[1].text, f.exclusions[1].text],
      gold: { ...empty(), amount: f.budgets[1].amount, features: f.features.map(x => x.marker), exclusion: f.exclusions[1].marker },
    }),
  },
  {
    name: 'u-feature-budget-scope',
    build: f => ({
      parts: [f.objective.text, f.features[4].text, f.budgets[2].text, f.deadlines[1].text, f.scopeChanges[0].text],
      gold: { ...empty(), amount: f.budgets[2].amount, features: [f.features[4].marker], deadlineYear: f.deadlines[1].year, scopeMarker: f.scopeChanges[0].marker },
    }),
  },
];

export function buildCorpus(): CorpusItem[] {
  const items: CorpusItem[] = [];
  for (const fragments of FRAGMENTS) {
    LABELLED_TEMPLATES.forEach((template, t) => {
      for (let v = 0; v < 3; v += 1) {
        const { parts, gold } = template.build(fragments, v);
        items.push({
          id: `${fragments.code}-L${t + 1}-v${v + 1}`,
          language: fragments.code,
          split: 'labelled',
          template: template.name,
          text: join(...parts),
          gold,
        });
      }
    });
    UNSEEN_TEMPLATES.forEach((template, t) => {
      const { parts, gold } = template.build(fragments, 0);
      items.push({
        id: `${fragments.code}-U${t + 1}`,
        language: fragments.code,
        split: 'unseen',
        template: template.name,
        text: join(...parts),
        gold,
      });
    });
  }
  return items;
}

export const CORPUS = buildCorpus();

export const CORPUS_SIZE = CORPUS.length;
