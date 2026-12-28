/**
 * Independent acceptance metrics.
 *
 * Runs the shipped engine over `evaluation/independent-corpus.ts` and scores the
 * areas the corrective upgrade targets: requirement capture, exclusions, optional
 * and undecided preservation, money *roles* (not just figures), deadlines,
 * conflicts, and the false-confirmation rate.
 *
 * Design rules that keep this honest:
 *   • Every check is computed from the analysis the product actually produces;
 *     nothing reads a label back out of engine output.
 *   • A money figure counts only when it lands in a requirement whose category and
 *     recurrence match the role the request gives it — "₹499 per month" filed as
 *     the project budget is a miss, not a hit.
 *   • Recall is never improved by loosening a check. When a check was wrong, the
 *     item carries a `labelNote` and the correction is visible in git history.
 */
import { analyzeRequest } from '../src/engine/analyze';
import { detectConflicts } from '../src/engine/conflicts';
import { asciiDigits } from './metrics';
import {
  INDEPENDENT_CORPUS, INDEPENDENT_SIZE,
  type IndependentAmount, type IndependentItem, type IndependentKind, type MoneyRole,
} from './independent-corpus';

const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();

/**
 * Money values in a requirement. Unlike the shipped benchmark (which only labels
 * five-figure budgets) this corpus contains genuine small figures — "₹499 per
 * month", "₹99 premium access" — so the threshold is 100 rather than 1000.
 */
function moneyIn(input: string): number[] {
  const ascii = asciiDigits(input);
  /* A labelled small price (₹99) must be measurable, so the floor is one unit
     rather than 100 — and the check stays script-neutral so an Arabic, Hindi or
     Gujarati budget figure is measured exactly like a Latin-script one. */
  const found = ascii.match(/\d[\d,.\s]*\d|\d/g) ?? [];
  const values = found
    .map(chunk => Number(chunk.replace(/[,\s]/g, '')))
    .filter(value => Number.isFinite(value) && value > 0);
  return Array.from(new Set(values));
}

const CAP_WORDS = /\b(no more than|not exceed|up to|at most|maximum|max|within|under|capped|ceiling|limit|share|portion|slice)\b/i;
const RECURRING_WORDS = /\b(per month|monthly|a month|each month|per year|annually|yearly|subscription|subscribes?|licence|license|renewal|recurring)\b/i;

interface RequirementView {
  text: string;
  category: string;
  status: string;
  optional: boolean;
  conditional: boolean;
  excluded: boolean;
  proposed: boolean;
  deferred: boolean;
  recurring: string | undefined;
  values: number[];
}

function requirementViews(text: string, language: string): RequirementView[] {
  const analysis = analyzeRequest(text, null, 'independent', language);
  return (analysis.requirements ?? []).map(requirement => {
    const interpreted = (requirement as { interpretedAmount?: { amount: number } }).interpretedAmount;
    const values = moneyIn(requirement.text);
    if (interpreted && interpreted.amount >= 100) values.push(interpreted.amount);
    return {
      text: norm(requirement.text),
      category: requirement.category,
      status: requirement.status,
      optional: requirement.optional === true,
      conditional: requirement.conditional === true,
      excluded: requirement.excluded === true,
      proposed: requirement.proposed === true,
      deferred: requirement.deferred === true,
      recurring: requirement.recurring,
      values: Array.from(new Set(values)),
    };
  });
}

/**
 * Does this requirement carry the amount *in the role the request gives it*?
 *
 * The role has to be visible in the record, otherwise the number is a lucky
 * substring: a subscription is only a subscription when the record says it
 * recurs or the clause is commercial; a cap is only a cap when the wording says
 * so; the project budget is only the project budget when it is a one-off budget.
 */
function carriesRole(view: RequirementView, amount: IndependentAmount): boolean {
  if (!view.values.includes(amount.value)) return false;
  const recurring = RECURRING_WORDS.test(view.text) || Boolean(view.recurring);
  const cap = CAP_WORDS.test(view.text);
  switch (amount.role) {
    case 'subscription':
      return recurring || view.category === 'commercial';
    case 'fee':
      return recurring || view.category === 'commercial';
    case 'cap':
      return cap && (view.category === 'budget' || view.category === 'commercial');
    case 'deposit':
      return view.category === 'commercial' || view.category === 'budget';
    case 'total-funds':
      return view.category === 'budget' || view.category === 'commercial';
    case 'project-budget':
      return (view.category === 'budget' || view.category === 'commercial') && !recurring && !cap;
    default:
      return false;
  }
}

export interface IndependentItemResult {
  id: string;
  kind: IndependentKind;
  language: string;
  text: string;
  requirementCount: number;
  /** Marker checks. */
  featureHit: boolean;
  optionalHit: boolean;
  exclusionHit: boolean;
  undecidedHit: boolean;
  uncertainHit: boolean;
  /** Money role checks, per label. */
  amountHits: boolean[];
  amountPresent: boolean[];
  deadlineHit: boolean;
  conflictOk: boolean;
  /** A marker that must not be confirmed but was. */
  falseConfirmations: number;
  /** A requirement in one of the capability categories that quotes nothing from the text. */
  fabricated: number;
}

export function evaluateIndependentItem(item: IndependentItem): IndependentItemResult {
  const views = requirementViews(item.text, item.language);
  const joined = views.map(view => view.text).join(' ␟ ');
  const analysis = analyzeRequest(item.text, null, 'independent', item.language);
  const questions = (analysis.questions ?? []).map(q => norm(q.text)).join(' ␟ ');
  const responsibilities = (analysis.responsibilities ?? []).map(r => norm(`${r.task} ${r.owner ?? ''} ${r.status}`)).join(' ␟ ');
  /* A record that is unconfirmed, proposed or deferred all say the same thing to
     a reader: this is not a settled commitment. */
  const nonConfirmed = views
    .filter(view => view.status !== 'confirmed' || view.proposed || view.deferred)
    .map(view => view.text)
    .join(' ␟ ');
  const source = norm(item.text);

  const has = (marker: string) => joined.includes(norm(marker));

  const amountHits = (item.amounts ?? []).map(amount => views.some(view => carriesRole(view, amount)));
  const amountPresent = (item.amounts ?? []).map(amount => views.some(view => view.values.includes(amount.value)));

  const conflictList = detectConflicts(analysis.requirements ?? [], analysis.responsibilities ?? [], item.text);
  const conflictOk = item.conflict === true ? conflictList.length > 0 : conflictList.length === 0;

  const falseConfirmations = (item.notConfirmed ?? []).filter(marker =>
    views.some(view => view.status === 'confirmed' && view.text.includes(norm(marker)))).length;

  const fabricated = views.filter(view => view.text.length > 3 && !source.includes(view.text.slice(0, Math.min(24, view.text.length)))).length;

  return {
    id: item.id,
    kind: item.kind,
    language: item.language,
    text: item.text,
    requirementCount: views.length,
    featureHit: (item.features ?? []).every(has),
    optionalHit: (item.optional ?? []).every(marker => views.some(view => view.optional && view.text.includes(norm(marker)))),
    exclusionHit: (item.exclusions ?? []).every(marker => views.some(view => view.excluded && view.text.includes(norm(marker)))),
    undecidedHit: (item.undecided ?? []).every(marker =>
      joined.includes(norm(marker)) && (questions.includes(norm(marker)) || nonConfirmed.includes(norm(marker)) || responsibilities.includes(norm(marker)))),
    uncertainHit: (item.uncertain ?? []).every(marker =>
      nonConfirmed.includes(norm(marker)) || responsibilities.includes(norm(marker))
      || views.some(view => view.text.includes(norm(marker)) && (view.optional || view.conditional || view.proposed || view.deferred))),
    amountHits,
    amountPresent,
    deadlineHit: item.deadlineYear === undefined ? true : asciiDigits(joined).includes(String(item.deadlineYear)),
    conflictOk,
    falseConfirmations,
    fabricated,
  };
}

export interface IndependentBlock {
  items: number;
  featureRecall: number;
  optionalRecall: number;
  exclusionRecall: number;
  undecidedRecall: number;
  uncertainRecall: number;
  moneyPresentRate: number;
  moneyRoleRate: number;
  deadlineAccuracy: number;
  conflictAccuracy: number;
  falseConfirmations: number;
  fabricated: number;
  /** A request whose every applicable check passed. */
  fullyCorrect: number;
}

const ratio = (num: number, den: number) => (den === 0 ? 1 : Math.round((num / den) * 1000) / 1000);

function aggregate(results: IndependentItemResult[]): IndependentBlock {
  const pick = (fn: (r: IndependentItemResult) => boolean, applicable: (r: IndependentItemResult) => boolean) => {
    const relevant = results.filter(applicable);
    return ratio(relevant.filter(fn).length, relevant.length);
  };
  const flatAmounts = results.flatMap(r => r.amountHits.map((hit, index) => ({ hit, present: r.amountPresent[index] })));
  return {
    items: results.length,
    featureRecall: pick(r => r.featureHit, r => INDEPENDENT_CORPUS.find(i => i.id === r.id)?.features !== undefined),
    optionalRecall: pick(r => r.optionalHit, r => INDEPENDENT_CORPUS.find(i => i.id === r.id)?.optional !== undefined),
    exclusionRecall: pick(r => r.exclusionHit, r => INDEPENDENT_CORPUS.find(i => i.id === r.id)?.exclusions !== undefined),
    undecidedRecall: pick(r => r.undecidedHit, r => INDEPENDENT_CORPUS.find(i => i.id === r.id)?.undecided !== undefined),
    uncertainRecall: pick(r => r.uncertainHit, r => INDEPENDENT_CORPUS.find(i => i.id === r.id)?.uncertain !== undefined),
    moneyPresentRate: ratio(flatAmounts.filter(a => a.present).length, flatAmounts.length),
    moneyRoleRate: ratio(flatAmounts.filter(a => a.hit).length, flatAmounts.length),
    deadlineAccuracy: pick(r => r.deadlineHit, r => INDEPENDENT_CORPUS.find(i => i.id === r.id)?.deadlineYear !== undefined),
    conflictAccuracy: pick(r => r.conflictOk, r => {
      const found = INDEPENDENT_CORPUS.find(i => i.id === r.id);
      return found?.conflict === true || found?.clean === true;
    }),
    falseConfirmations: results.reduce((sum, r) => sum + r.falseConfirmations, 0),
    fabricated: results.reduce((sum, r) => sum + r.fabricated, 0),
    fullyCorrect: results.filter(r =>
      r.featureHit && r.optionalHit && r.exclusionHit && r.undecidedHit && r.uncertainHit
      && r.amountHits.every(Boolean) && r.deadlineHit && r.conflictOk
      && r.falseConfirmations === 0 && r.fabricated === 0).length,
  };
}

export interface IndependentReport {
  corpusSize: number;
  overall: IndependentBlock;
  byKind: Record<IndependentKind, IndependentBlock>;
  failures: Array<{ id: string; kind: string; checks: string[] }>;
}

const KINDS: IndependentKind[] = ['complete', 'optional', 'undecided', 'conditional', 'commercial', 'conflict', 'incomplete', 'multilingual'];

export function runIndependent(): IndependentReport {
  const results = INDEPENDENT_CORPUS.map(evaluateIndependentItem);
  const byKind = Object.fromEntries(KINDS.map(kind => [kind, aggregate(results.filter(r => r.kind === kind))])) as Record<IndependentKind, IndependentBlock>;

  const failures = results
    .map(result => {
      const checks: string[] = [];
      if (!result.featureHit) checks.push('feature');
      if (!result.optionalHit) checks.push('optional');
      if (!result.exclusionHit) checks.push('exclusion');
      if (!result.undecidedHit) checks.push('undecided');
      if (!result.uncertainHit) checks.push('uncertain');
      if (result.amountHits.some(hit => !hit)) checks.push('money-role');
      if (!result.deadlineHit) checks.push('deadline');
      if (!result.conflictOk) checks.push('conflict');
      if (result.falseConfirmations > 0) checks.push('false-confirmation');
      if (result.fabricated > 0) checks.push('fabricated');
      return { id: result.id, kind: result.kind, checks };
    })
    .filter(entry => entry.checks.length > 0);

  return { corpusSize: INDEPENDENT_SIZE, overall: aggregate(results), byKind, failures };
}

const pct = (value: number) => `${(value * 100).toFixed(1)}%`;

export function independentMarkdown(report: IndependentReport): string {
  const rows: string[] = [
    '| Kind | N | Features | Optional | Undecided | Uncertainty | Money found | Money role | Deadline | Conflict | False confirms | Fabricated | Fully correct |',
    '|---|---|---|---|---|---|---|---|---|---|---|---|---|',
  ];
  for (const kind of KINDS) {
    const b = report.byKind[kind];
    if (!b.items) continue;
    rows.push(`| ${kind} | ${b.items} | ${pct(b.featureRecall)} | ${pct(b.optionalRecall)} | ${pct(b.undecidedRecall)} | ${pct(b.uncertainRecall)} | ${pct(b.moneyPresentRate)} | ${pct(b.moneyRoleRate)} | ${pct(b.deadlineAccuracy)} | ${pct(b.conflictAccuracy)} | ${b.falseConfirmations} | ${b.fabricated} | ${b.fullyCorrect}/${b.items} |`);
  }
  const all = report.overall;
  rows.push(`| **all** | ${all.items} | ${pct(all.featureRecall)} | ${pct(all.optionalRecall)} | ${pct(all.undecidedRecall)} | ${pct(all.uncertainRecall)} | ${pct(all.moneyPresentRate)} | ${pct(all.moneyRoleRate)} | ${pct(all.deadlineAccuracy)} | ${pct(all.conflictAccuracy)} | ${all.falseConfirmations} | ${all.fabricated} | ${all.fullyCorrect}/${all.items} |`);
  rows.push('');
  rows.push(`Failing items: ${report.failures.length} of ${report.corpusSize}.`);
  return rows.join('\n');
}
