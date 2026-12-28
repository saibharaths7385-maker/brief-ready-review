# P0-08 — module-by-module regression audit

Executed 2026-12-26 on `round3-development`. Every probe below is a test in
`tests/module-audit.test.ts` (10 tests), so the audit is re-run by
`npm run test` rather than being a one-off note. Full suite at the time of
writing: 613 unit tests, 28 e2e.

Request used by most probes:

> Build an online shop with product search and login. The budget is ₹45,000.
> Include a chat feature if the budget allows. We may add a mobile app in a later
> phase. The client must sign off the design before development starts. Final
> delivery deadline is January 15, 2027.

| module | probe | invariant asserted | result |
|---|---|---|---|
| detection (`src/i18n/detect.ts`) | English, Devanagari, and romanised Hindi requests | a language is named with its basis; romanised is reported as romanised | pass |
| context (`src/engine/context`) | classify the request | a project type and a 0–1 confidence are produced | pass |
| extraction (`src/engine/extraction`) | full request | at least one requirement, and every evidence quote matches the source exactly | pass |
| classification (`src/engine/classification`) | "if the budget allows", "nice to have" | conditional/optional wording is recognised, never upgraded to mandatory | pass |
| ambiguity (`src/engine/ambiguity`) | "modern and user-friendly" | qualitative wording is flagged | pass |
| missing (`src/engine/missing`) | ecommerce context | missing-information items are produced for the message's project type | pass |
| questions (`src/engine/questions`) | analysis of the request | questions are generated, each with text | pass |
| risks (`src/engine/risks`) | missing + ambiguities | a risk list is produced deterministically | pass |
| readiness (`src/engine/readiness`) | requirements/ambiguities/missing arrays | score stays inside 0–100 | pass |
| conflicts (`src/engine/conflicts`) | contradictory budget vs single budget | the contradiction is found; a consistent request yields none | pass |
| numbers/dates (`src/engine/conflicts/{numbers,normalize}`) | `₹1,50,000` + `20.000 euros`, `January 15, 2027` | two figures parsed, one date parsed | pass |
| stakeholders (`src/engine/stakeholders`) | "The client must provide the content." | responsibilities and stakeholders are extracted with their text | pass |
| evidence (`src/engine/evidence`) | every extracted requirement | `isEvidenceValid` holds for each | pass |
| brief/checklist (`src/services/brief`) | analysis | sections and checklist items produced | pass |
| exports (`src/export`) | project | Markdown and text exports contain the analysed content | pass |

## Findings

1. **No functional defect found in the audited modules** — all probes pass on the
   first execution after the API shapes were read correctly.
2. **Signature inconsistencies (documentation, not defects).** Three modules take
   flat arrays rather than an `Analysis`:
   `findMissingInformation(text, type, requirements, locale)`,
   `calculateReadiness(requirements, ambiguities, missing)`,
   `assessRisks(missing, ambiguities)`.
   `analyzeRequest` is the only composition point. Recorded here so a future
   caller does not pass an `Analysis` and get a runtime `TypeError` — the first
   draft of this audit did exactly that and the failure was confusing.
3. **`CONTEXT[type]` is keyed by `ProjectType`**, so passing a category
   (`'features'`) throws `CONTEXT[type] is not iterable` instead of failing
   loudly. Worth a guard if the function gains external callers; not changed
   now because every in-repo caller passes a real project type.

## What this audit does not cover

- Recognition accuracy (voice), export glyph shaping (P4-01), and the labelled
  multilingual corpus (P1-02) are audited by their own tasks.
