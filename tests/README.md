# tests/ — unit & integration suite (Vitest)

**311 tests in 15 files, all passing.** Pure logic only — no browser, no network.

Includes the genuine-extraction suites: `extract-hi.test.ts` (22 Hindi cases)
and `extract-kn.test.ts` (22 Kannada cases), each asserting exact
original-language evidence quotations via `helpers/extract-matcher.ts`.

```bash
npm test          # or: npx vitest run
```

| File | Tests | Covers |
|---|---|---|
| `engine.test.ts` | 67 | End-to-end analysis: objectives, ambiguity, missing info, question dedup, classification, pricing exclusions. |
| `extraction.test.ts` | 41 | Budget, timeline forms, technology segmentation, negation/exclusions, mixed clauses, deferred futures, undecided technologies, Unicode offsets. |
| `intelligence.test.ts` | 23 | The 15-module upgrade: stated-role needs, responsibilities, stakeholders, approval vs operational conditions, commercial rules (COD/hosting-in-budget), duplicate suppression. |
| `brief.test.ts` | 20 | Brief creation, section structure, merging with user edits, export projections (Markdown/JSON/checklist/questionnaire). |
| `unseen.test.ts` | 14 | **Unseen evaluation** (13 separate requests: ecommerce, attendance, mobile, freelance design, SaaS, dashboards, automation, mixed-language, negation, future, commercial, stakeholders, conditional) — reported separately from the dev dataset. |
| `ambiguity.test.ts` | 13 | Vague-phrase detection, context gating, consequence/question pairing. |
| `persistence.test.ts` | 13 | localStorage CRUD, autosave, corrupt-backup recovery, import validation. |
| `readiness.test.ts` | 13 | Every scoring rule, penalties, empty-input behaviour; score labelled information-completeness only. |
| `classification.test.ts` | 11 | Project-type inference and override behaviour. |
| `evidence.test.ts` | 11 | Word-alignment spans, substring + semantic support checks. |
| `questions.test.ts` | 10 | One-question-per-topic suppression, missing-vs-undecided kinds, priority ordering, answer suppression. |
| `multilingual.test.ts` | 12 | Detection (hi/ta/bn/ar/es/en/mixed), honest non-English behaviour, Hindi questions/brief, English byte-stability. |
| `dataset.test.ts` | 4 | **Dev-dataset metrics**: precision / recall / F1 / evidence exactness computed at runtime; thresholds ≥ 0.8 (currently 1.000). |

Data files: `dataset.ts` (dev set, 20 requests) and `unseen-dataset.ts`
(separate post-freeze set, 13 requests). Dev and unseen metrics are asserted in
different files and printed as separate `[DEV]` / `[UNSEEN]` lines — see
[`../docs/test-report.md`](../docs/test-report.md).
