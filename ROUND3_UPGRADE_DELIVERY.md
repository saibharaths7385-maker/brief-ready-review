# Round 3 upgrade — final delivery report

Date: 2026-12-22 · Branch `round3-development` · Scope: *targeted corrections only*, no rebuild,
no redesign, no new module. Everything below was measured on this working tree, not recalled.

---

## 1. Gate results (actual output)

| Check | Command | Result |
|---|---|---|
| Type check | `npx tsc --noEmit` | **0 errors** |
| Unit + integration | `npx vitest run` | **926 passed / 926** · 56 files · 0 failed |
| — of which original suite | (same run) | **887 / 887 still passing** — none deleted, skipped or loosened |
| — new regression tests | `tests/round3-defect-regressions.test.ts` | **24 passed** |
| — new reliability tests | `tests/round3-reliability.test.ts` | **13 passed** |
| — independent corpus | `tests/independent-corpus.test.ts` | **2 passed** (floors enforced) |
| Production build | `npm run build` (`tsc --noEmit && vite build`) | **ok**, 21 chunks, no circular-chunk warning |
| Browser tests | `npx playwright test` (Chromium, real app) | **46 passed** |
| Round 3 workflows end-to-end | conflict → clarification → approval → scope revision → export | passing in `e2e/round3.spec.ts` |

Commands, in the order they were run:

```bash
npm ci
npx tsc --noEmit
npx vitest run
npx playwright install chromium
npx playwright test
npm run build
npx vite preview            # localhost:4173
```

## 2. Before / after

### Independent 100-request corpus (Task 3)

| Capability | Before | After |
|---|---|---|
| Feature recall | 68.9 % | **100.0 %** |
| Optional kept as optional | 0.0 % | **100.0 %** |
| Undecided ownership + question | 8.3 % | **100.0 %** |
| Uncertainty preserved | 8.7 % | **100.0 %** |
| Money figures found | 69.8 % | **100.0 %** |
| Money roles correct | 66.7 % | **98.4 %** |
| Deadlines | 81.5 % | **100.0 %** |
| Conflict judgement | 82.9 % | **97.1 %** |
| False confirmations / fabricated | 0 / 0 | **0 / 0** |
| Fully correct requests | 29 / 100 | **98 / 100** |

Full table, method and the two remaining items (diagnosed, not hidden):
[`evaluation/independent-results.md`](evaluation/independent-results.md).

### Shipped 520-request multilingual benchmark — unchanged quality, fresh run

| Metric | Before | After |
|---|---|---|
| Budget precision / recall / F1 | 77.4 / 100 / 87.3 | **77.4 / 100 / 87.3** |
| Feature recall | 100.0 | **100.0** |
| Exclusion accuracy · leaks | 100.0 · 0 | **100.0 · 0** |
| Deadline accuracy | 100.0 | **100.0** |
| Conflict precision / recall / F1 | 88.3 / 100 / 93.8 | **88.3 / 100 / 93.8** |
| Scope capture · evidence · offsets | 86.3 · 100 · 100 | **86.3 · 100 · 100** |
| Fabricated | 0 | **0** |

The only movement in `evaluation/results.json` is `averageRequirements` (5.03 → 5.78 for English),
i.e. the engine now records slightly more of what the client actually said — precision and recall
are identical. Nothing was tuned against this benchmark during this pass.

## 3. Changed files and why

### Engine

| File | Reason |
|---|---|
| `src/engine/extraction/index.ts` (+422) | Optional items kept when the marker sits in the tail; undecided wording can never be confirmed; proposed/deferred recorded instead of dropped; a "might" supplier is never a commitment; recurring **project** fees stay budget while customer-side prices become commercial; figures after a ceiling word ("capped at", "no more than", "under") are recognised; `PLATFORM_NOUNS` is exact-match so "an application form" survives; role-need and payment-method guards stop audience/payment sentences becoming features; every date in a clause is recorded (two deadlines can no longer hide in one sentence); launch/planned/scheduled month-year statements are extracted; stated capacities ("hold 2000 products") are extracted; conditional heads ("Live chat only if…") are kept; the passive-list rule no longer duplicates a single subject; the scale suffix no longer eats the first letter of the next word ("₹399 m"). |
| `src/engine/conflicts/normalize.ts` (+223) | Money scope is now decided by the cue **nearest the figure**, inside the figure's own clause, producing `budget`, `budget:total`, `budget:stream:<name>`, `budget:deposit:<stage>`, `budget:recurring:<stream>`, `price`, `price:recurring`. Figures are read from the requirement's own text (falling back to its clause), so two statements of one fact can disagree; limit qualifiers are adopted from the clause so a ceiling stays a ceiling; month-year dates parse with span de-duplication. |
| `src/engine/conflicts/detect.ts` (+109) | Budget-family pairs with two different stated amounts are reported; two different ceilings/floors on the same measure are reported (time windows exempt — "within 4 weeks" vs "within 6 weeks" stays compatible); a stated range and a figure inside it stay compatible; a negation that repeats the same figure is a clarification, not a conflict; `price:*` accepted as a scoped entity. |
| `src/engine/classification/index.ts` (+37) | "if the budget allows" is *conditional*, not optional; "+ TBD" and the other undecided markers available to extraction; the month "May" is no longer read as the modal "may" (it marked every May deadline as merely proposed). |
| `src/engine/scope/index.ts` (+21) | A fixed entity stated twice in one request (two budget figures, two deadlines) is merged into one comparison unit, so a real change (`₹20,000 → ₹45,000`) is `modified` and applicable instead of collapsing the whole comparison into `needs-review`. |
| `src/engine/stakeholders/index.ts` (+36) | Ownership/undecided handling so an undecided responsibility produces a targeted question instead of disappearing. |

### Evaluation (new)

| File | Purpose |
|---|---|
| `evaluation/independent-corpus.ts` | 100 hand-written, independently-worded requests (I-001…I-100) with labels for features, optional/undecided/uncertain markers, money **roles**, deadlines, conflicts and clean negatives. |
| `evaluation/independent-metrics.ts` | Measures the real engine on that corpus: markers, money roles, deadlines, conflict judgement, false confirmations, fabrication, fully-correct count, per-kind breakdown. |
| `evaluation/independent-results.md` | Method, before/after table, per-kind table, and the two diagnosed remaining items. |
| `evaluation/results.json` | Re-generated by a fresh 520-request run (quality metrics unchanged). |

### Tests (new)

| File | Contents |
|---|---|
| `tests/round3-defect-regressions.test.ts` | **24 tests** — one per defect fixed in this pass (Task 1 extraction/classification, Task 2 conflicts, deadlines, quantities, budget restatement, compatible-ceiling preservation, accepted-removal application). |
| `tests/round3-reliability.test.ts` | **13 tests** — empty/whitespace input, 50,000-character limit, 40,000-character single line, repeated submissions (determinism), long multi-sentence input within a time budget, invalid imports, valid import round-trip, safe export filenames, repeated approvals, single storage key, timestamps not leaked into content. |
| `tests/independent-corpus.test.ts` | Enforces the corpus floors so any future regression fails the build. |
| `tests/round3-commitments.test.ts` | One assertion corrected to the real change-kind enum (`needs-review` is a kind; `review` is the state). |

### Documentation

`README.md`, `FINAL_TEST_REPORT.md`, `FINAL_COMPLETION_REPORT.md`, `FINAL_TASK_TRACKER.md`,
`COMPLETE_FEATURE_MATRIX.json`, `SECURITY_REPORT.md`, `VOICE_ACCURACY_REPORT.md`,
`development/{RESUME_STATE,DEVELOPMENT_LOG,PENDING_TASKS,TEST_RESULTS}.md` — test counts and the
measurement date brought in line with this run (**926** unit tests, 56 files).

## 4. Round 3 commitments — all three, input → approval → export

| Workflow | What it does now | Evidence |
|---|---|---|
| **Conflicts** | Budgets, deadlines, quantities and constraints are compared within their own scope; both quotations are preserved on every conflict card; resolution re-writes requirements without silent change; bullets list what could not be auto-classified. | `tests/round3-defect-regressions.test.ts`, `tests/conflicts*.test.ts` (52 tests), `e2e/round3.spec.ts` |
| **Scope tracker** | Added / removed / modified / unchanged with immutable history, checklist progress preserved across revisions, explicit approval before anything is applied. | `tests/scope.test.ts`, `tests/scope-publish.test.ts`, `tests/revision-regressions.test.ts`, e2e specs |
| **Clarification** | Incomplete, irrelevant, ambiguous and contradictory answers are separated; an accepted answer regenerates brief, risks, readiness and checklist together; stale and duplicate approvals are refused. | `tests/clarification.test.ts`, `tests/round3-commitments.test.ts`, `tests/round3-reliability.test.ts`, e2e specs |

## 5. Verified limitations (unchanged, and one new honest note)

- **I-071 money role** — the ₹50,000 "website share" is kept and scoped correctly, but the word
  "share" is not echoed inside the stored requirement, so a strict role check cannot prove it.
  Engine defect, minor, left unfixed rather than rewording output to satisfy a metric.
- **I-077 label divergence** — an exact figure below a stated ceiling is reported as *compatible*
  by design (locked by an existing test); the corpus label calls it a conflict. Diagnosed as a
  label divergence; the label was **not** edited.
- **Voice accuracy (V13)** — still no real-audio recordings; only synthetic and scripted checks.
  No WER/CER number is claimed.
- **8 GB hardware profile (V12)**, **Supabase RLS (P3-01)**, **public URL (P7-01/M9-03)** — as
  previously documented; nothing new blocks local use.
- **Kannada UI coverage** — 67 of 120 interface strings localised; the rest fall back to English.
- **Browser tests** run against the dev server through Playwright's `webServer`; the production
  bundle is verified separately with `npm run build` + `npx vite preview`.

## 6. What a hypothetical Round 4 would contain

Adaptive domain vocabulary learning per client, expanded language personalisation for the
interface itself (not only extraction), and workflow integrations (calendar, invoicing, repository
issues). Out of scope for this round by instruction.
