# Test results (actual runs, this workspace)

Last run: 2026-12-26 · commit `0146408` (Round 3 corrective round)

## Commands and outcomes

| command | result |
|---|---|
| `npx tsc --noEmit` | clean (0 errors) |
| `npx vitest run` | **926 passed / 926** (56 files, 0 failed) |
| `npm run build` | ok — 21 chunks, 892 kB raw, no circular-chunk warning |
| `npx playwright test` | **46 passed / 46** (0 failed) |

> Run order matters: port 4173 is served by `vite preview` from `dist/`, and the
> Playwright config reuses an existing server. `npx vite build` must run **before**
> `npx playwright test`, otherwise the browser tests exercise a stale bundle.

## Suites that carry the P0 evidence

| suite | cases | what it proves |
|---|---|---|
| `tests/scope-publish.test.ts` | 8 | approved-only publishing, held-back rejected/undecided, evidence retention and re-anchoring |
| `e2e/publish-approval.spec.ts` | 2 | in the browser: rejected change stays out, undecided change stays out, derived artifacts follow |
| `tests/multilingual-numbers-dates.test.ts` | 20 | native digits, European/French/Indian grouping, decimals, 13-language dates, "no date invented from an amount" |
| `tests/conflicts-all-languages.test.ts` | 25 | budget + deadline contradictions found in 13 languages; consistent requests produce none |
| `tests/extract-new-languages.test.ts` | 35 | bn/gu/ar/es/fr/de detection, categories, exact-slice evidence, mixed-language input |
| `tests/conflict-reliability.test.ts` | 5 | ambiguity/staleness never reported as resolved |
| `e2e/conflict-reliability.spec.ts` | 1 | stale conflict reference stays open in the UI |
| `e2e/final-round.spec.ts` | 5 | draft isolation, publish re-derivation, tick invalidation, note preservation, unchanged item keeps its tick |
| `e2e/audit-round2.spec.ts` | 6 | scope/conflict/Telugu/ambiguity browser behaviour |
| `e2e/round3.spec.ts`, `e2e/i18n.spec.ts`, `e2e/mobile.spec.ts`, `e2e/smoke.spec.ts` | 7 | workflow, export/re-import, i18n badges, mobile drawer, end-to-end smoke |

## Specification corrections (tests changed on purpose)

1. **`mergeTasks` keeps old wording forever** (old) → replaced by three stricter
   cases. The old expectation encoded the stale-checklist defect.
2. **"Publish revision"** published everything (old e2e) → replaced by
   "Publish approved changes" / "Approve all & publish". The old tests asserted
   the P0-01 defect; they now approve first (bulk approval is confirmed) or rely
   on a single accepted change.
3. **Unsupported-language fixtures** were Bengali (old) → Punjabi/Gurmukhi.
   Bengali is an extraction language now; the honest "unsupported" path must be
   proven with a language that still has no table.

## Not yet measured

- The >=520-request labelled evaluation corpus (P1-02) — metrics such as
  precision/recall/F1 per language, conflict precision/recall and processing
  time are **not** measured yet and are therefore not claimed anywhere.
- Performance on an 8 GB Windows laptop (P7) — no measurement in this sandbox.

## Voice module run — 2026-12-26 (commit `78361c6` + follow-ups)

| command | result |
|---|---|
| `npx vitest run tests/voice-normalize.test.ts tests/voice-capabilities.test.ts tests/voice-session.test.ts tests/voice-speech-output.test.ts tests/voice-conversation.test.ts` | 53 passed (5 files) |
| `npx playwright test e2e/voice.spec.ts` | 5 passed |
| `npx vitest run` | 593 passed (32 files) |
| `npx playwright test` | 26 passed |
| `npx tsc --noEmit` | clean |
| `npx vite build` | ok (main 631.5 kB raw / 193.2 kB gzip) |

Not run (BLOCKED): any measurement on real recorded audio — no audio files,
recording hardware or provider key exist here. See `VOICE_TEST_REPORT.md`.

## Independent-audit regression round — 2026-12-26

| command | result |
|---|---|
| `npx vitest run tests/voice-regressions.test.ts` | 13 passed (all 13 failed before the fix) |
| `npx vitest run` | 632 passed (36 files) |
| `npx playwright test` | 30 passed |
| `npx tsc --noEmit` | clean |

Spec correction recorded: `stop()` is now asynchronous (it waits for the
provider's final segment, bounded). `tests/voice-session.test.ts` awaits it and
passes `settleTimeoutMs: 0`, because those cases assert the state immediately
after stopping; the settle window itself is covered by R2.

## Voice intelligence round — 2026-12-22 (commit `9e9a4f3`)

| command | result |
|---|---|
| `npx vitest run` | **697 passed** (42 files) |
| `npx vitest run tests/voice-*.test.ts` | **131 passed** (12 files) |
| `npx playwright test` | **40 passed** |
| `npx tsc --noEmit` | clean |
| `npm run build` | ok — 21 chunks, 892 kB raw, no circular-chunk warning |
| `node scripts/voice-eval.mjs voice-evaluation/corpus.example.json --source real` | exit 1, no results written — corpus empty (correct behaviour) |

New test files: `voice-microphone.test.ts` (9), `voice-vocabulary.test.ts` (7),
`voice-languages.test.ts` (16), `voice-evaluation.test.ts` (12), `voice-errors.test.ts` (5).
Extended: `e2e/voice.spec.ts` from 7 to 16 cases (landing panel, assistant loop,
answer provenance, consent and disclosure, five themes).

Defects found and fixed by these tests: B-23 (clause splitter ate the comma after
an amount), B-24 (mis-scripted project markers), B-25 (matrix claimed more than
the code did), B-26 (microphone ownership), B-27 (a spec that tested the wrong
storage key — a test defect, recorded as one).

Still BLOCKED, unchanged: V13 real-audio evaluation (0 of 130 single-language
samples, 0 of 50 mixed), P3-01 Supabase, P7-01 deployment, V12 hardware
measurement.

## Integration and race round — 2026-12-22 (commits `cdcecdf`, `3b95959`, `f01986f`, `822557f`)

| command | result |
|---|---|
| `npx vitest run` | **731 passed** (45 files) |
| `npx vitest run tests/voice-*.test.ts` | 165 passed (13 files) |
| `npx playwright test` | **44 passed** (after `npx vite build`) |
| `npx tsc --noEmit` | clean |
| `npm run build` | ok — 21 chunks, 892 kB raw, no circular-chunk warning |

New suites: `voice-races.test.ts` (13 cases for cancellation and startup races),
`voice-engine-bridge.test.ts` (18 cases taking a spoken request through
`analyzeRequest`, `processAnswer` and `compareSnapshots` to the applied change),
`voice-persistence.test.ts` (3 cases for the schema round-trip).

Regression value, measured by reverting each fix: 9 of 13 race cases failed before
the session fix; the close-panel and late-stream browser cases failed before the
component fix; the scope-framing persistence case failed before the schema fix.

End-to-end proof of the reported defect: `e2e/voice.spec.ts` dictates the
specification sentence into an empty studio, analyses it, and asserts the ₹20,000
reading, the Kannada support feature, the excluded payment gateway, and the same
three facts in the generated brief.

Still BLOCKED, unchanged: real-audio recognition accuracy (0 of 130
single-language, 0 of 50 mixed), V12 hardware measurement, P3-01 Supabase,
P7-01 deployment. Translations exist for 3 of 13 interface locales (en, hi, kn);
the other ten fall back to English strings.

## Final completion round — measured at `3436d2a` (2026-12-22)

| Suite | Command | Result |
|-------|---------|--------|
| Unit + integration | `npx vitest run` | **798 passed / 798** (50 files) |
| Voice only | `npx vitest run tests/voice-*.test.ts` | **165 passed / 165** (15 files) |
| Browser | `npx playwright test` (after `npx vite build`) | **46 passed / 46** |
| Types | `npx tsc --noEmit` | clean |
| Build | `npx vite build` | ok — 864 kB JS (232 kB gzip) across 24 chunks |

New suites this round:
- `tests/i18n-coverage.test.ts` (17) — core shell present in all 13 locales, own
  script per locale, no copied English, measured coverage never overstated.
- `tests/i18n-format.test.ts` (16) — grouping actually observed per locale
  (including the honest exceptions: kn and ar group by thousands), currency always
  printed with its code, Latin digits preserved, dates in every locale.
- `tests/i18n-direction-and-settings.test.ts` (11) — document `dir`/`lang`
  wiring (B-37) and the three independent language preferences with migration.
- `tests/multilingual-eval-520.test.ts` (12) — the 520-request corpus runs as a
  test and writes `evaluation/results.json` + `results.md`.
- `tests/extraction-imperative.test.ts` (11) — B-38 and B-39.

Browser suite grew to 46 with an Arabic RTL round-trip and a three-preference
persistence case (`e2e/i18n.spec.ts` now 5 cases).

Regression value this round, measured by reverting each fix: removing the
`dir`/`lang` wiring fails 5 unit tests; removing the imperative rule fails 8 of
the 11 imperative cases.

Not measured, and stated as such: speech recognition accuracy (no audio),
8 GB Windows hardware performance, and any deployed URL.
