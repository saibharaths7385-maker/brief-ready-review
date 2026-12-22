# Two-minute demonstration script

1. **0:00–0:15 — Problem:** “Client requests often omit scope, budget, timing, and acceptance criteria. Guessing creates rework.”
2. **0:15–0:35 — Input:** Open BriefReady, load the detailed dental-clinic example from the sample selector, and show the original message preserved in panel 1.
3. **0:35–0:55 — Evidence:** Analyze it. Select a confirmed requirement in panel 2 and point to panel 1's highlighted quotation plus panel 3's evidence detail — offsets, category, semantic-support verdict, explanation.
4. **0:55–1:15 — Uncertainty:** Show the completeness ring and category chips, the vague-language list (“modern”), missing fields with `Mentioned · unclear` vs `Missing` badges, and the readiness deductions drawer. State clearly: the score is information completeness, not success probability (rules in `docs/scoring-rules.md`).
5. **1:15–1:35 — Brief:** Open the Brief editor, change a section (it is flagged `userEdited` and survives re-analysis), reorder it, check off a task, and show that optional features are absent from the mandatory checklist while explicit deliverables are labelled `confirmed-deliverable`.
6. **1:35–1:50 — Export and privacy:** Download the Markdown export (file saves), mention TXT/JSON/questionnaire/checklist/print options, and note that projects remain in browser LocalStorage — no server, no paid API, no account.
7. **1:50–2:00 — Round 3:** Mention the three reserved improvements — Requirement Conflict Intelligence, Scope Change Tracker, Interactive Clarification Engine — which are specified in `docs/round3.md` and deliberately not part of this round.

## Fallback lines

- If asked about accuracy: “On our 20-request evaluation dataset with 87 hand-written expected requirements, the engine measured precision 1.000, recall 1.000, F1 1.000 — re-measured on every test run, see `docs/test-report.md`.”
- If asked about limits: “The engine is deterministic and English-oriented; every limitation is listed in `docs/limitations.md`.”
