# tests/ — unit & integration suite (Vitest)

**203 tests in 10 files, all passing.** Pure logic only — no browser, no network.

```bash
npm test          # or: npx vitest run
```

| File | Covers |
|---|---|
| `extraction.test.ts` (41) | Budget, timeline (6 deadline forms), technology segmentation, negation/exclusions, mixed clauses, undecided technologies, Unicode offsets, boundaries. |
| `engine.test.ts` (67) | End-to-end analysis: objective, ambiguity, missing info, negotiation points, question dedup, AI-assist rules (mocked API), classification, pricing exclusions. |
| `brief.test.ts` (20) | Brief creation, merging with user edits, export projections (Markdown/JSON/checklist/questionnaire). |
| `readiness.test.ts` (13) | Every scoring rule, penalties, empty-input behaviour. |
| `dataset.test.ts` (4) | **The honest metrics**: runs the engine over `dataset.ts` and computes precision / recall / F1 / evidence-exactness / semantic-support at runtime; thresholds enforced (≥ 0.8). |
| `evidence.test.ts` (11) | Word-alignment spans, substring + semantic support checks. |
| `questions.test.ts` (10) | Question generation, relevance, ordering, no-duplicates. |
| `persistence.test.ts` (13) | localStorage round-trip, corrupt-backup recovery, import validation, 200-project cap. |
| `classification.test.ts` (11) | Status and priority rules. |
| `ambiguity.test.ts` (13) | Ambiguity reason codes and false-positive gates. |

- **`dataset.ts`** — 20 hand-written client requests with **87 human-reviewable
  expected requirements**; it is the source of the metrics shown in the README and
  `docs/test-report.md`. Never edited to chase a score — expectations were written
  from the review brief first.

Tests import application code from `../src/…`; the end-to-end browser test lives
separately in [`../e2e/`](../e2e/README.md).
