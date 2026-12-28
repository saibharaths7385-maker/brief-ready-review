# Round 3 — Test Report

## Current release verification — 2026-12-29

These are the latest observed results for the current BriefReady source checkout.
They supersede the historical run counts and branch/deployment notes further below.
In Windows PowerShell, set `$env:NODE_OPTIONS='--no-experimental-webstorage'`
before running the unit suite.

| Check | Observed result |
|---|---|
| `npm.cmd test` (with the Node option above) | **957 / 957 passed** (57 files) |
| `npm.cmd run build` | **Passed** — includes `tsc --noEmit` and the Vite production build |
| `npm.cmd run test:e2e` | **47 / 47 passed** in Playwright + Chromium |
| Multilingual benchmark | 520 requests across 13 languages; budget precision **77.4%**, recall **100%**, feature recall **100%**, conflict F1 **93.3%**, evidence faithfulness/offsets **100%**. Full per-language results: [`../evaluation/results.md`](../evaluation/results.md). |
| Independent corpus | **98 / 100 fully correct**; conflict judgement **97.1%**; zero false confirmations and fabricated requirements. Two diagnosed divergences: [`../evaluation/independent-results.md`](../evaluation/independent-results.md). |
| Focused unseen cases | **13 / 13 passed**; exact evidence offsets verified. |

The score is an information-completeness measure, not a probability of success.
The benchmark figures describe these fixed corpora and are not guarantees for
arbitrary client language. E2E microphone permission/recognition behavior uses
simulated browser APIs; no physical microphone or external speech service was
validated. PDF output is the browser print-to-PDF path; renderer-specific glyph
shaping and physical printer behavior were not independently tested.

### Round 3 promises and delivered behavior

| Promise | Implemented behavior |
|---|---|
| Requirement Conflict Intelligence | Source-backed conflict evidence, certainty/severity and clarification, stable conflict identity, reviewed resolution/reopen history, and recalculation of accepted and derived project state. |
| Scope Change Tracker | Persisted version snapshots and reviewable diffs, stable requirement matching, and restore as a new version. |
| Interactive Clarification Engine | Validated answer records, preview-before-approval proposals, and approved, traceable updates to accepted requirements and derived outputs. |

### Deployment verification — 2026-12-29

- GitHub `main` release commit: `5144b2925b653346a65c6348381848b5f3c82a72`.
- GitHub Actions build/test/deploy workflow: **success**; GitHub Pages deployment
  record points to that same commit.
- Vercel deployment status for that commit: **success**.
- The public Vercel HTML references `index-6RGyI7YR.js` and
  `engine-CyJNVPzo.js`, matching the final local `dist/index.html` build manifest.
- Public browser checks: the ₹25,000 maximum remains confirmed with exact
  quotation; the attendance-below-75% alert remains a functional requirement;
  the registration contradiction appears once as one confirmed high-severity
  conflict with both source quotations and a clarification prompt.
- Temporary public test projects were deleted after verification.

Live application: [briefready-ms.vercel.app](https://briefready-ms.vercel.app/).

---

## Historical verification trail

The sections below preserve earlier run records. Their counts, branch names, and
deployment notes describe those dates only; they are not current release status.

## 1. Baseline before Round 3 work (commit `11f093f`, branch `main`)

| Command | Observed result |
|---|---|
| `npm run test` | **311 / 311 passed** (15 files) — log: `/tmp/baseline.log` |
| `npx tsc --noEmit` | **0 errors** (exit 0) |

## 2. Final verification after Round 3 (branch `round3-development`)

Log: `/tmp/final.log`

| Command | Observed result |
|---|---|
| `npm ci` | completed (clean install) |
| `npx tsc --noEmit` | **0 errors** (exit 0) |
| `npm run test` | **368 / 368 passed** (18 files), 34.99 s |
| `npm run build` | **passed** (6.24 s) — main chunk `index-CYhjLokj.js` **489.56 kB / 156.89 kB gzip**, pages lazy-loaded (ScopeTrackerPage 12.70 kB, QuestionsPage 12.02 kB) |
| `npx playwright install chromium` | completed before e2e |
| `npm run test:e2e` | **7 / 7 passed** (22.9 s) |

### Unit tests — new Round 3 suites (57 tests over the 311 baseline)

| File | Tests | Focus |
|---|---|---|
| `tests/conflicts.test.ts` | **26** | budget/numeric/timeline/technology/inclusion contradictions with exact evidence; all eight false-positive rules; responsibility conflicts; Hindi budget contradiction; statement-level detection on the raw message; deterministic ids; review-state preservation |
| `tests/scope.test.ts` | **15** | deep-frozen snapshots; deterministic ids; added/removed/modified/unchanged counts; stable matching across regenerated ids; follow-up vs full-revision; factual modified explanations; evidence verbatim per snapshot; ambiguous keys → needs-review; proposed review state |
| `tests/clarification.test.ts` | **16** | verbatim answer evidence; vague/empty/unsupported/duplicate/unverifiable answers never confirmed; contradiction → Conflict Center, no proposal; preview-only proposal with before/after readiness; atomic approval (requirements, missing, questions, readiness, brief, checklist); stale detection + regenerate; user-authored brief preserved unless explicit replace; deterministic ids |

368 = 311 (Round 2 baseline) + 57 (Round 3). All pre-existing suites still pass
unchanged — no test was weakened or deleted.

### End-to-end (Playwright + Chromium, real engines, no fixtures)

| # | Test | Result |
|---|---|---|
| 1 | `i18n` command palette navigation | ✓ 5.3 s |
| 2 | `i18n` Hindi interface switch + capability badges | ✓ 1.0 s |
| 3 | `mobile` drawer + single-panel studio | ✓ 1.3 s |
| 4 | `round3` integrated workflow: conflicts → clarification → approval → scope revision (banner → 3 conflicts → original context mark → acknowledge → answer → preview-only proposal → pre-approval brief unchanged → approve → brief updated → reload persistence → revision → v3 compare → added/removed/modified/unchanged → accept change → report export) | ✓ 5.6 s |
| 5 | `round3` export/re-import round trip (JSON carries snapshots + 3 conflicts; storage wiped; re-import restores acknowledged state, v1 snapshot) | ✓ 3.7 s |
| 6 | `round3` mobile reachability of Conflict Center + Scope Tracker from the drawer | ✓ 1.0 s |
| 7 | `smoke` home → analysis → evidence → brief edit → export → settings | ✓ 2.5 s |

## 3. Determinism checks (in unit tests)

- identical inputs → identical conflict ids and ordering (`conflicts.test.ts`);
- identical inputs → identical snapshot/change/comparison ids (`scope.test.ts`);
- identical inputs + timestamp → identical answer and proposal ids and summaries
  (`clarification.test.ts`);
- re-detection preserves `acknowledged` status, note and history.

## 3b. Round 2 audit corrections (2026-12-22) — re-verified

The five reported corrections and the two still-failing bugs were fixed and
re-verified from scratch. Log: `/tmp/verify-r2.log`.

| Command | Observed result |
|---|---|
| `npx tsc --noEmit` | **0 errors** |
| `npm run test` | **440 / 440 passed** (21 files) |
| `npm run build` | **passed** — main chunk `index-BmL9Kf92.js` **575.22 kB / 174.17 kB gzip** |
| `npm run test:e2e` | **13 / 13 passed** |

What changed, and the root cause of each finding:

| # | Reported problem | Root cause found | Fix | Locked by |
|---|---|---|---|---|
| 1 | “I like pizza” accepted as a scope requirement | `processAnswer` synthesised a `confirmed` requirement from the *question's* category for any non-empty answer; the figure gates only covered budget/timeline | synthesis now requires grounding in the answer itself (named category, verifiable figure for a budget gap, date for a deadline gap, named owner/duty, or vocabulary the project already uses) and refuses otherwise; `UNDECIDED_RE` stops “not decided yet” answers that carry an estimate | `audit-round2` (3 cases) + `clarification.test.ts` |
| 2 | Deadline change explained as “January 20 → February 20” | `timelineExplanation` used a month-first regex on day-first text, so `January 2026` matched as “January 20” | rebuilt on the shared `parseDates` parser (day-first, month-first, ISO, slashed, hi/kn/mr/te/ta/ml month names) and quotes the raw spans the client wrote; change ids now include both quoted texts | `audit-round2` (3 cases) + `scope.test.ts` |
| 3 | Resolving a conflict changed only the status | `updateConflict` patched the conflict record only | new `applyConflictResolution(analysis, conflict, 'first'\|'second'\|'both')` removes the rejected requirement/responsibility from the accepted state and recalculates readiness; the Conflict Center asks which statement stands | `audit-round2` (3 cases) + new e2e |
| 4 | Accepting a scope change changed only the badge | `reviewScopeChange` patched `comparisons` only | new `applyAcceptedChange(analysis, change)` adds / rewrites / removes the reviewed requirement (id kept on modify) and recalculates readiness; ambiguous matches are refused | `audit-round2` (2 cases) + new e2e |
| 5 | “Add language names, not understanding” | only `hi`/`kn` tables existed; Marathi was routed through the Hindi table; Telugu/Tamil/Malayalam were detection-only | four new rule tables (`mr.ts`, `te.ts`, `ta.ts`, `ml.ts`) with their own need/negation/budget/payment/date/role vocabulary, own dispatch, own month names in the conflict parser, own mention tables; Marathi detection moved from “one stopword” to a Marathi-vs-Hindi marker list | `extract-mr-te-ta-ml` (29 cases) |
| 6 | Kannada payment contradiction not detected | **combining marks were treated as separators** in `contentTokens`: “ಪಾವತಿ” split into single letters, every token was shorter than the 3-character floor, so Hindi/Kannada requirements had EMPTY token sets and entity matching (hence conflict detection) never fired; on top of that, a bare “ಪಾವತಿ/ಪೇಮೆಂಟ್” clause fell through to `features` | tokens now keep `\p{M}`; bare payment words join `kn.paymentWords`; statement-coverage no longer hides a second figure-bearing statement | `audit-round2` (4 forms) + e2e |
| 7 | Answered vague question left its ambiguity behind | `buildProposal` filtered questions but never ambiguities | proposals carry `removeAmbiguityIds` (optional field, schema-compatible) and approval drops the resolved ambiguity before recalculating readiness | `audit-round2` (1 case) |

Test-count movement: 379 → **425** (+46: 29 new-language cases, 14 audit-round-2 cases,
3 additional clarification/scope assertions). No test was deleted or weakened; the
three expectations that encoded the *old* limits (Tamil/Telugu/Malayalam as
detection-only, Tamil as the unsupported-language example) were updated to the
now-true behaviour and keep using Bengali/Arabic as the genuinely
unsupported examples.

## 4. How to reproduce

```bash
npm ci
npx tsc --noEmit          # expect 0 errors
npm run test              # expect 440/440 (21 files)
npm run build             # expect vite build success
npx playwright install chromium
npm run test:e2e          # expect 13/13
```

## 5. Dataset metrics note

Round 2 dataset metrics (precision/recall 1.000 on the dev set, 13/13 unseen)
are re-measured by `tests/dataset.test.ts` and `tests/unseen.test.ts` on every
run and are included in the 440 total above. The Hindi/Kannada figures are
unchanged; the new Marathi/Telugu/Tamil/Malayalam claims are covered by
`tests/extract-mr-te-ta-ml.test.ts` only (17 focused cases, not a labelled
corpus — see `round3-limitations.md`).

## 3c. Final pass (2026-12-22, commit `2bf711e`) — re-verified

| Command | Observed result |
|---|---|
| `npx tsc --noEmit` | **0 errors** |
| `npm run test` | **440 / 440 passed** (21 files) |
| `npm run build` | **passed** — `index-BmL9Kf92.js` **575.22 kB / 174.17 kB gzip**, CSS 33.58 kB / 7.8 kB gzip |
| `npm run test:e2e` | **13 / 13 passed** (34.5 s) |

What the five reported items turned into (each reproduced first):

| # | Reported problem | Reproduced as | Fix | Locked by |
|---|---|---|---|---|
| 1 | Resolving a conflict deleted **both** statements | `keep-first → [] · removed 2` for “Budget is ₹20,000. Budget is ₹45,000.” | matching a side by the stable category key hit every budget (`budget\|budget\|`); `pickTarget()` matches id → exact text → a key only one requirement owns, and refuses ambiguity | unit: keeps one of two budgets, one of two deadlines, keep-both removes nothing; e2e: resolve + keep both |
| 2 | Compatible budget limits reported as contradictions | 6 / 8 pairs false-positive | `MAX_BEFORE_RE` was anchored to end-of-string; ranges parsed as two exact figures; numbers parsed without the qualifying sentence | `normalize.ts` word-window max/min (before and after), numeric spans, range pairing, evidence-sentence context from `detect.ts` | unit: 8 compatible pairs → 0 conflicts; two exact figures → 1 |
| 3 | Unrelated large numbers accepted as a budget | “I have 5000 followers” → proposed ₹5,000 | `hasBudgetFigure` now needs a currency mark/word (incl. Indic), a magnitude (k/lakh/crore), or “budget” + ≥ 1000 | unit: 1 rejection + 4 acceptance forms |
| 4 | Accepted changes not visible in brief/checklist | brief kept describing the pre-resolution state | `refreshDerived()` regenerates brief + checklist in the same patch, never overwrites a user-edited brief, appends the old version to `briefHistory` | e2e: brief body has the kept statement and not the rejected one; history grew |
| 5 | Evidence highlighting / rejection workflow | evidence not rendered; notes collected through `window.prompt` | question shows the source sentence with the phrase highlighted at recorded offsets; in-card resolution panel with three explicit choices; rejection leaves requirements identical | e2e: highlight equals a slice of the message; reject diffs the requirement list |

UI defects found while verifying: breadcrumb labelled the conflict page “Settings”;
the conflict search icon overlapped its placeholder; `<textarea>` had no styling
(browser default box); page notices persisted across navigation; scope cards showed
raw pipe-separated keys.

Known gap: `https://briefready-ms.vercel.app/` still serves the Round 2 bundle
(`index-BaluCKyg.js`); this workspace has no Vercel credentials, so the final build
needs `npx vercel --prod` from `2bf711e` (or a `dist/` upload) before it is live.
