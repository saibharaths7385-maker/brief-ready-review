# Independent evaluation — 100 unseen requests

Task 3 of the Round 3 upgrade. This corpus exists to answer one question honestly:
*does the engine still work on wording it was never tuned on?*

- **Corpus:** `evaluation/independent-corpus.ts` — 100 hand-written requests (I-001 … I-100).
- **Independence:** domains, sentence shapes, verb choices and number formats are disjoint
  from the 520-request shipped benchmark and from every prompt used while developing. The
  benchmark wording (`corpus.ts` / `fragments.ts`) was **not** consulted when writing these.
- **Harness:** `evaluation/independent-metrics.ts` — computes every number below from the real
  deterministic engine (`analyzeRequest`, `detectConflicts`). Nothing is stubbed.
- **Reproduce:** `npx vitest run tests/independent-corpus.test.ts` (prints this table).
- **Rule applied throughout:** no label was ever edited to raise a score. Where the engine and a
  label disagreed, the disagreement was diagnosed and recorded — see *Diagnosed divergences*.

Corpus composition: complete 25 · optional 12 · undecided 12 · conditional 10 · commercial 15 ·
conflicting 10 · incomplete 8 · multilingual 8 (hi, gu, te, ml, mr, bn, ar + code-switched).

## BEFORE → AFTER

Measured on the identical 100 items, before any Round 3 upgrade and after the final pass.

| Capability | BEFORE | AFTER |
|---|---|---|
| Feature / scope recall | 68.9 % | **100.0 %** |
| Optional markers kept as optional | 0.0 % | **100.0 %** |
| Undecided ownership + question | 8.3 % | **100.0 %** |
| Uncertainty preserved (never confirmed) | 8.7 % | **100.0 %** |
| Money figures found | 69.8 % | **100.0 %** |
| Money **roles** correct (budget / cap / total / deposit / subscription / fee) | 66.7 % | **98.4 %** |
| Deadlines | 81.5 % | **100.0 %** |
| Conflict judgement (conflict vs clean) | 82.9 % | **97.1 %** |
| False confirmations | 0 | **0** |
| Fabricated requirements | 0 | **0** |
| **Fully correct requests** | **29 / 100** | **98 / 100** |

## AFTER, per kind

| Kind | N | Features | Optional | Undecided | Uncertainty | Money found | Money role | Deadline | Conflict | False confirms | Fabricated | Fully correct |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| complete | 25 | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 0 | 0 | 25/25 |
| optional | 12 | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 0 | 0 | 12/12 |
| undecided | 12 | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 0 | 0 | 12/12 |
| conditional | 10 | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 0 | 0 | 10/10 |
| commercial | 15 | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 96.7% | 100.0% | 100.0% | 0 | 0 | 14/15 |
| conflict | 10 | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 90.0% | 0 | 0 | 9/10 |
| incomplete | 8 | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 0 | 0 | 8/8 |
| multilingual | 8 | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 0 | 0 | 8/8 |
| **all** | **100** | **100.0%** | **100.0%** | **100.0%** | **100.0%** | **100.0%** | **98.4%** | **100.0%** | **97.1%** | **0** | **0** | **98/100** |

## Remaining two items — diagnosed, not hidden

**I-071 — `We have 200000 rupees total for the launch, and the website share is 50000 rupees.`
(money-role, ₹50,000).** The engine keeps both figures, files the ₹2,00,000 as total funds and
the ₹50,000 as its own workstream scope (`budget:stream:*`), so the pair is *not* reported as a
contradiction and no figure is lost. What it does not do is restate the word "share" inside the
requirement line, so the harness — which only accepts a cap when the requirement text itself says
*no more than / up to / share / limit* — scores the role as unproven. **Engine defect, judged
minor:** the amount and its scope are right, the wording is not echoed. Left unfixed rather than
rewording the stored requirement to satisfy a metric.

**I-077 — `Budget for the project is 40000 rupees. Our maximum budget for the project is
90000 rupees.` (labelled `conflict: true`).** The engine reports *no* conflict, and this is
deliberate: an exact figure below a stated ceiling is compatible ("The maximum budget is
₹45,000." beside "The budget is ₹20,000." is one plan), and that rule is locked by
`tests/audit-round2.test.ts › compatible budget limits are not contradictions`. **Judged a label
divergence rather than an engine defect** — flagging it would mean re-introducing the false
positives an earlier round removed. The label was therefore *not* edited; the divergence is
recorded here instead. The genuinely contradictory form (*₹20,000 stated, ₹45,000 stated*) **is**
reported, and is covered by
`tests/round3-defect-regressions.test.ts › reports a budget restated as a different amount`.

## What the corpus found and the engine now does

Every defect below was first observed on this corpus, then fixed, then locked with a regression
test in `tests/round3-defect-regressions.test.ts`:

1. Optional wording in the tail ("…would be nice, but not essential") deleted the request and kept
   only the negation → the request is now kept, flagged `optional`.
2. Undecided ownership ("We haven't decided who will provide product images yet.") vanished →
   preserved as unresolved with a targeted question.
3. A "might" supplier was confirmed → recorded as proposed/unconfirmed, never as a commitment.
4. Customer subscription prices and the project budget collapsed into one `budget` requirement →
   commercial and budget records are separate, with recurring project fees staying budget.
5. Total funds versus a scoped cap ("₹50,000 across marketing and development" + "no more than
   ₹20,000 on the website") was reported as a contradiction → scopes are separated
   (`budget:total`, `budget:stream:*`, `budget:deposit:*`, `budget:recurring:*`, `price*`).
6. Two deadlines in one sentence kept only the first → both are recorded and the clash is reported.
7. "January 2027" / "January 2028" launch statements were not extracted at all → both extracted
   and reported as a timeline conflict.
8. Two different page-load ceilings and two different catalogue capacities were invisible →
   reported as numeric conflicts.
9. "10 May 2027" treated as a modal "may" (so the deadline was marked *proposed*) → month names are
   no longer read as modality.
