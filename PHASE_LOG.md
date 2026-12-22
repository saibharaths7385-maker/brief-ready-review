# Development phase log

Execution results reflect the Final Round 2 upgrade run (2026-12-22, Node v20.20.2).
“Executed” means the command was run in this environment with the result shown.

| Phase | Authored work | Execution result |
|---|---|---|
| 1. Architecture and data models | Types, Zod import schemas (incl. `brief.userEdited`, `question.kind`, `project.removedQuestions`), architecture documentation | Executed — type check passes (0 errors) |
| 2. Requirement intelligence | Clause segmentation (dot-safe), objectives, finance (ranges/limits/recurring/payment terms, product-pricing exclusion), deadlines (6 forms + relative), technology longest-match, negation/exclusions, audience modifiers, acceptance shorthand, deliverable verbs | Executed — extraction suite passes |
| 3. Evidence, ambiguity, missing | Exact + semantic evidence validator; context-gated ambiguity (context excludes the phrase); project templates; epistemic-negation handling | Executed — evidence + ambiguity suites pass |
| 4. Brief and questions | Brief generation with confirmed/unclear separation, readiness with documented penalties, risk assessment, clarification intelligence (dedupe, already-answered, impact order, missing/vague tags) | Executed — brief/readiness/questions suites pass |
| 5. Workspace, persistence, exports | LocalStorage with corrupt-backup key, project CRUD UI, JSON/TXT/Markdown/questionnaire/checklist/print exports, import size caps | Executed — persistence suite passes |
| 6. Frontend | Three-panel analysis studio, completeness ring/chips/bar, interactive evidence highlight, status indicators, loading/empty/error states, light/dark, responsive + mobile nav, focus-visible keyboard styles | Executed — production build passes; Playwright workflow passes |
| 7. Testing and debugging | 10 suites / 200 tests: extraction, engine, brief, readiness, dataset, evidence, questions, persistence, classification, ambiguity; 20-request dataset with measured precision/recall/F1; Playwright e2e incl. export download | Executed — **200/200 passed; dataset P/R/F1 = 1.000; e2e 1/1 passed** |
| 8. Build and submission materials | README, architecture, scoring rules, traceability, limitations, test report, deployment guide, demo script, submission description, Round 3 reserve | Executed — `npm run build` succeeds (449 KB dist, ~132 KB gzip) |

---

## Round 3 — Adjudicated edge cases + submission packaging (2026-12-22)

**Scope.** Three judge-reported extraction defects, then packaging for review submission
(public repository + deployment workflow).

**1. Mixed positive/negative technology clauses** — "Use Vue, not React" previously produced
no requirement at all: the clause was classified negative and the technology loop was
suppressed. Fixed by splitting every negated clause at its negation scope boundary and
running the full positive pipeline on the head while recording only the tail as an
exclusion. "Use Vue" now yields a confirmed Vue requirement; "React" is recorded as an
exclusion only. Handles "rather ... than" (scope starts at "than") too.

**2. Undecided technologies were confirmed** — "We considered React but haven't decided"
was not classified negated, so the technology loop confirmed React. Fixed with an
epistemic-marker guard: undecided mentions are extracted with status `unclear` and never
appear as confirmed technology. Epistemic negations ("we have not decided") continue to
produce no exclusion constraints.

**3. Objective lost before an exclusion** — "Create a website, no login required" was fully
negated by "no", dropping the objective. The head split fixes this: "Create a website" is
extracted as a confirmed objective, "no login required" remains a constraint.

**Verification.** 3 new regression tests added (203/203 total), full suite green,
`vite build` green, Playwright e2e green.

**4. Submission packaging.** Git repository initialized (`main`, local identity set),
GitHub Pages workflow added (`.github/workflows/deploy.yml`, CI test+build, deploy on push,
`VITE_BASE_PATH=/brief-ready-review/`), bundle + zip regenerated, push instructions
documented for the owner (no credentials in the review environment).
