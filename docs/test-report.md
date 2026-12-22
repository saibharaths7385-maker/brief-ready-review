# Test report — executed

## Execution status

**Executed and passing in this environment.** All results below are actual terminal output, not projections.

| Field | Value |
|---|---|
| Date | 2026-12-22 (UTC) |
| Node.js | v20.20.2 |
| npm | 10.8.2 |
| Vitest | 2.1.9 |
| Vite | 5.4.21 |
| Playwright | 1.49.x, Chromium Headless Shell 161.0.8219.4 |

## 1. Unit and integration tests (Vitest)

```
$ npm run test
 ✓ tests/extraction.test.ts      (41 tests)
 ✓ tests/engine.test.ts          (67 tests)
 ✓ tests/brief.test.ts           (20 tests)
 ✓ tests/readiness.test.ts       (13 tests)
 ✓ tests/dataset.test.ts         (4 tests)
 ✓ tests/evidence.test.ts        (11 tests)
 ✓ tests/questions.test.ts       (10 tests)
 ✓ tests/persistence.test.ts     (13 tests)
 ✓ tests/classification.test.ts  (11 tests)
 ✓ tests/ambiguity.test.ts       (13 tests)

 Test Files  10 passed (10)
      Tests  203 passed (203)
```

**203 of 203 tests pass.** The suite covers explicit and multiple requirements, negation,
technology names, decimals, budget ranges and limits, recurring costs, payment terms,
product-pricing exclusion, conditional/optional/unclear classification, exact and semantic
evidence, ambiguous language and false-positive gates, relative deadlines (six required
forms), mixed project types, irrelevant information, Unicode offsets, malformed imports,
persistence round-trips, export consistency, readiness rules, long/empty requests,
and the three judge-adjudicated edge cases (mixed positive/negative clause splitting,
undecided-technology non-confirmation, objective-before-exclusion extraction).

## 2. Independent dataset quality metrics (actual measurement)

`tests/dataset.ts` holds 20 hand-written client requests with **87 human-reviewable
expected requirements**. `tests/dataset.test.ts` measures the engine against them on
every run (matching = same category + expected fragment in requirement text):

```
[dataset metrics] {
  cases: 20,
  expectations: 87,
  extracted: 87,
  precision: '1.000',
  recall: '1.000',
  f1: '1.000',
  evidenceExactRate: '1.000',
  semanticSupportRate: '1.000',
  unmatched: []
}
```

- **Precision 1.000 · Recall 1.000 · F1 1.000** on this dataset (87/87).
- **Evidence correctness 1.000**: every extracted quotation reproduces exactly from its
  UTF-16 offsets; every client-confirmed requirement also passes semantic support.
- These are the numbers this run produced. The test asserts lower bounds of 0.80 so the
  suite does not overfit to a perfect run; if a future change degrades extraction below
  0.80 on the dataset, the test fails.

## 3. Type check and production build

```
$ npm run build        # tsc --noEmit && vite build
✓ 1970 modules transformed.
dist/index.html                   0.61 kB │ gzip:   0.36 kB
dist/assets/index-f-wq6p8l.css   22.51 kB │ gzip:   5.14 kB
dist/assets/index-D76xSc1X.js   427.38 kB │ gzip: 126.80 kB
✓ built in 8.40s
```

TypeScript strict mode: **0 errors**. Production bundle: **449 KB on disk, ~132 KB gzip**.
No runtime dependencies on paid APIs, accounts, or a backend.

## 4. Browser test (Playwright)

```
$ npx playwright install chromium
$ npm run test:e2e
Running 1 test using 1 worker
  ✓  e2e/smoke.spec.ts:3:1 › home to local analysis workflow, through to export (8.5s)
  1 passed (12.0s)
```

The smoke test verifies, in Chromium at 1280×800: home page → sample selection via the
correct `Choose sample request` label → Start analysis → Analysis studio → Analyze →
readiness/completeness/evidence panels → interactive evidence highlight (mark element) →
Brief editor → title edit → **Markdown export download event** → copy → Settings →
dark-theme toggle with `aria-pressed`.

## 5. What was not executed

- Visual/DOM testing on real mobile devices and on Windows — the app uses standard
  responsive CSS and was reviewed for those targets, but no physical-device run happened here.
- Cross-browser verification on Edge/Firefox/Safari — only Chromium was automated.
- Deployment to a live static host — build output is standard `dist/` suitable for any
  static host; no live deployment was performed from this environment.

Re-run everything locally with:

```bash
npm install
npm run test
npm run build
npx playwright install chromium
npm run test:e2e
```
