# Round 2 traceability — final

Status definitions: **Implemented** = code present and covered by passing tests;
**Partial** = narrower rule-based version present; **Missing** = not implemented.
Test status column reflects **executed results** (see `docs/test-report.md`):
**203/203 unit tests passed**, production build passed, Playwright workflow passed.

| Module | Status | Evidence / limitation | Tests |
|---|---|---|---|
| M01 Requirement input | Implemented | Paste, clipboard, clear, counts, samples, empty/length handling, keyboard-operable controls, loading/error states | e2e + unit |
| M02 Requirement intelligence | Partial | Deterministic extraction: objectives (verb/need/make patterns), feature lists with plural pages, finance (currency, decimals, ranges, limits, approx, recurring, payment terms), deadlines (6 required forms + relative), technology (longest-match, dot-safe), integrations, content, audience (modifier-aware), platform, acceptance (incl. `Acceptance:`), deliverables (incl. `Deliver …`); not a general NLP parser | 38 extraction + 10 dataset cases |
| M03 Classification | Implemented | Strict separation: confirmed / optional / conditional / unclear / exclusions / missing / suggestions; goal statements vs. functional; quality clauses never become functional requirements | 11 classification |
| M04 Evidence | Implemented | Exact UTF-16 offsets **and** semantic support (negation targeting, number preservation, verbatim key phrases, conditional wording); failures downgrade to unclear | 11 evidence |
| M05 Ambiguity | Partial | 12 contextual rules; context excludes the phrase itself (no self-referential gates); false-positive tests included; finite English vocabulary | 13 ambiguity |
| M06 Project context | Implemented | Ten project types + manual override; template-specific missing fields | 10 classify (in engine suite) |
| M07 Missing information | Partial | Common + context templates; heuristic coverage only | via questions/readiness |
| M08 Clarification questions | Implemented | Missing/vague tagging, semantic dedupe, already-answered suppression, impact-based priority, context-specific; **no** answer-driven regeneration (Round 3) | 10 questions |
| M09 Structured brief | Implemented | Editable, add/remove/reorder; confirmed vs. unclear sections; unspecified fields stay “Not Provided”; `userEdited` flag prevents overwrite | 20 brief |
| M10 Deliverables | Implemented | Explicit deliverables vs. derived tasks vs. suggestions; optional excluded; conditional = low-priority suggestion | in brief suite |
| M11 Readiness | Implemented | 100 documented points + critical-gap (−3, cap 15) and unclear (−2, cap 10) penalties; empty = 0; optional = 0 credit; clamped 0–100 | 13 readiness + docs/scoring-rules.md |
| M12 Risk intelligence | Partial | Rule-based risks from missing keys + vague-phrase rework risk | via engine suite |
| M13 Workspace | Implemented | Local CRUD, duplicate, rename, search, sort, import/export, autosave, 200-project cap, corrupt-backup key | 13 persistence |
| M14 Export | Implemented | Copy, TXT, Markdown, JSON, questionnaire, checklist, print; always current edited state | in brief suite |
| M15 Frontend | Implemented | Three-panel studio, status indicators, interactive highlight, completeness ring/chips/bar, prioritized questions, risk panel, workspace, light/dark, responsive, loading/empty/error states, keyboard/focus styles | e2e (Chromium) |
| M16 Automated tests | Implemented | 10 suites / **203 tests executed and passing**; independent 20-request dataset with measured precision/recall/F1; Playwright workflow incl. export download | executed |
| Privacy/security | Partial | No network calls; Zod import validation; React text rendering; LocalStorage unencrypted by design | persistence suite |
| Round 3 reserve | Documentation only | Conflict intelligence, scope tracker, clarification engine specified in `round3.md`, deliberately unimplemented | n/a |

## Dataset quality (executed measurement)

20 independent client requests · 87 hand-written expected requirements:

| Metric | Value |
|---|---|
| Precision | **1.000** (87/87 extracted matched an expectation) |
| Recall | **1.000** (87/87 expectations matched) |
| F1 | **1.000** |
| Exact evidence correctness | **1.000** |
| Semantic support of confirmed requirements | **1.000** |

Measured on every `npm run test` run by `tests/dataset.test.ts`; thresholds are
asserted at ≥0.80 so the suite fails on regression rather than overfitting.

