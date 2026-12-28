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

## Phase 2 — 15-module upgrade (2026-12-22)

- **M1–M5 engine:** the ten named failures fixed (stated-role needs, deferred
  futures, undecided responsibilities, hosting-in-budget, bare deadlines,
  operational vs approval conditions, cross-category duplicates, ambiguity
  questions); statuses extended (deferred/proposed/excluded/conditional kinds);
  stakeholders/responsibilities/commercial extraction modules verified by 23/23
  intelligence tests and the full regression suite.
- **M6 multilingual core:** `src/i18n/` (modular catalogs, `en` + `hi`),
  `detect.ts` script/stopword detection for 13 languages, honest capability
  badges (`full/ui/rules/detection`), Hindi brief/questions translation with
  English fallback, critical “extraction unavailable” question for non-English
  input, RTL-ready brief metadata. English byte-stability locked by tests.
- **M7–M11 frontend:** design system (`index.css`: 5 themes, typography scale,
  components, print/reduced-motion), shell (collapsible sidebar, project
  switcher, breadcrumbs, theme/language menus, command palette, mobile drawer +
  bottom nav), Overview dashboard (real data only), three-panel studio with
  search/category/stakeholder filters, requirement inspector (interpretation,
  assurance, question, consequences), resizable columns + mobile tabs, brief
  editor (section jump-nav, drag-and-drop reorder, Markdown preview, download
  CTA), Deliverables/Questions/Risks pages, SVG charts, skeletons/empty states.
- **M12–M13 testing:** 252/252 unit tests (dev dataset P/R/F1 1.000, unseen
  13/13 at recall 1.000, multilingual 13/13 — reported separately), tsc 0,
  4/4 Playwright specs (workflow, i18n, palette, mobile), production build
  code-split per page.
- **M14 perf/deploy:** React.lazy page chunks (main bundle 129 kB gzip),
  static-only hosting, no paid APIs, privacy unchanged.
- **M15 deliverables:** updated README, test report, i18n capability matrix,
  limitations, demo script, regenerated source bundle/zip.

## Multilingual genuine extraction (2026-12-22)

- **Hindi & Kannada extraction** (`src/engine/multilingual/`): shared clause
  classifier (`rules.ts`) + per-language tables (`hi.ts`, `kn.ts`) extract
  objectives, features, pages, budgets (₹ amounts verbatim), timelines
  (calendar / numeric / relative), constraints, exclusions, responsibilities,
  permissions, stakeholders, vague→unclear ambiguities, and
  recurring/deferred/optional/conditional flags. Include-list splitting,
  payment-method→commercial separation, acceptance-before-deliverables order,
  role-need never classified as audience.
- **Detection fixes:** the danda (U+0964) never counts as Hindi (shared by
  Kannada/Marathi); Marathi stopword misfire fixed; `planExtraction` labels —
  `en`, `hi`, `kn`, `mr`, `hi+en`, `kn+en` (Latin technical terms), honest
  `unsupported` for everything else.
- **Honest unsupported path:** zero requirements / risks / suggestions,
  readiness score 0 with a disclaimer naming the supported languages, exactly
  one critical question; nothing fabricated.
- **Independent report output language:** brief locale (Settings) chooses
  question + brief language separately from the input language; Hindi and
  Kannada question templates + Kannada brief section titles; missing keys fall
  back to visible English.
- **Capability scheme:** Full (`en`, `hi`) · Extract (`kn`, `mr`) · Detect
  (`te/ta/ml/bn/gu/ar/es/fr/de`) — Topbar badges and Settings matrix cells
  match the engine exactly.
- **Tests:** `tests/dataset.hi.ts` + `extract-hi.test.ts` and
  `tests/dataset.kn.ts` + `extract-kn.test.ts` — 22 independently specified
  cases each, asserting `quote === original.slice(start, end)` for every
  requirement; `multilingual.test.ts` rewritten (25 tests: detection,
  capability contract, unsupported shape, mixed input, both output-language
  directions). Final: tsc 0 · **311/311 unit (15 files)** · build ✓
  (main 440.86 kB / 141.47 kB gzip) · Playwright 4/4 (8.3 s).
- **Not implemented (documented, not promised):** optional local translation
  provider; extraction for `te/ta/ml/bn/gu/ar/es/fr/de`; interface translation
  for `kn/mr`.

## Round 2 audit corrections — 2026-12-22

Five reported corrections plus the two still-failing bugs, each traced to a root
cause and locked with tests:

1. `processAnswer` no longer synthesises a requirement from the question's
   category alone — the answer itself must be grounded (category wording, a
   verifiable figure/date for a budget/deadline gap, a named owner, or project
   vocabulary); `UNDECIDED_RE` stops "not decided yet" answers carrying estimates.
2. Deadline explanations are rebuilt on the shared `parseDates` parser: the old
   month-first regex read the year digits of "15 January 2026" as "January 20".
   Change ids now include both quoted texts.
3. `applyConflictResolution()` removes the rejected statement from the accepted
   requirements/responsibilities and recalculates readiness; the Conflict Center
   asks which statement stands.
4. `applyAcceptedChange()` applies an accepted scope change to the accepted
   requirements (add / modify / remove) instead of flips a badge.
5. Four new extraction tables (`mr`, `te`, `ta`, `ml`) with their own
   need/negation/budget/payment/date vocabulary; Marathi no longer borrows the
   Hindi rules; month names for those languages added to the conflict parser.
6. Kannada payment contradictions now detect: `contentTokens` was splitting
   Indic words on combining marks, leaving every Hindi/Kannada requirement with
   an empty token set (entity matching off).
7. An answered vague question now drops its ambiguity through approval
   (`removeAmbiguityIds`, optional and schema-compatible).

Verification: `tsc` 0 · unit **425/425 (21 files)** · build ✓ (`index-DQC3cses.js`
522.15 kB / 172.97 kB gzip) · e2e **10/10** (three new browser tests assert the
persisted accepted state, not notices).

## Final pass — 2026-12-22 (commit `2bf711e`)

The five reported items, each reproduced before it was fixed:

1. **Conflict resolution deleted both statements.** `matchesSide` fell back to the
   stable category key, and every budget requirement shares `budget|budget|`, so a
   "keep first" resolution removed both figures (`keep-first → [] removed 2`).
   `pickTarget()` now matches by requirement id, then exact text, then a key that
   exactly one requirement owns, and refuses an ambiguous match instead of deleting.
   Verified: `keep-first → ["₹20,000"] removed 1`; deadlines behave the same.
2. **Compatible budget limits were reported as contradictions** (6 false positives
   in an 8-pair matrix). `MAX_BEFORE_RE` was anchored to end-of-string, so "The
   maximum budget is ₹45,000" never matched; ranges were parsed as two competing
   exact figures; and numbers were read from the bare requirement text without the
   sentence that qualified them. `normalize.ts` now uses word-window qualifier
   regexes (max/min before and after), carries numeric spans, pairs range values
   into one min/max constraint, and is fed the evidence sentence by `detect.ts`.
   Verified: 8 compatible pairs → 0 conflicts, two exact budgets → 1 conflict.
3. **Unrelated large numbers were accepted as a budget.** "I have 5000 followers"
   passed the budget gate. `hasBudgetFigure` requires a currency mark or word
   (including Indic words), a magnitude (k/lakh/crore), or "budget" plus a figure
   of at least 1000. Verified both ways in `tests/audit-round2.test.ts`.
4. **Resolved conflicts and accepted changes did not reach the brief/checklist.**
   `refreshDerived()` regenerates both in the same patch as the decision, keeps a
   user-edited brief untouched, and appends the previous version to `briefHistory`.
5. **Evidence highlighting and the rejection workflow.** A clarification question
   now shows the client's sentence with the vague phrase highlighted at the
   ambiguity's recorded offsets (`data-testid="question-evidence"`); rejecting a
   scope change records the decision and leaves the accepted requirements identical
   (asserted by diffing the stored requirement list before and after).

Also repaired: conflict resolution moved from `window.prompt` to an in-card panel
with three explicit choices and a note; the breadcrumb no longer says "Settings" on
the conflict page; the search field's leading icon no longer overlaps the
placeholder; `<textarea>` fields have the shared field skin; page notices are
cleared on navigation; scope cards show a readable identity instead of a raw
pipe-separated key.

Verification: `tsc` 0 · unit **440/440 (21 files)** · build ✓ (`index-BmL9Kf92.js`
575.22 kB / 174.17 kB gzip) · e2e **13/13** (34.5 s).

Known gap: `briefready-ms.vercel.app` still serves the Round 2 bundle — this
workspace has no Vercel credentials, so the deployment needs `npx vercel --prod`
from this commit (or a `dist/` upload).

---

## Final round · multilingual expansion, conflict reliability, inline notes

Three commits on `round3-development`:

1. `3d3ae4e` — **six more extraction languages.** `bn`, `gu`, `ar`, `es`, `fr`,
   `de` now have their own `LocaleRules` tables, are imported into the shared
   table array and routed by `planExtraction` (13 extraction languages). Added
   native-digit normalisation for amount/date patterns (Arabic-Indic,
   Devanagari, Bengali, Gujarati, Tamil, Telugu, Kannada, Malayalam) with
   evidence quotes and offsets left in the original script; rebuilt Latin
   language detection (function words + signature words + diacritic hints, and a
   rule that a Latin request is never silently treated as English); updated the
   capability matrix so no locale claims what the engine cannot do.
   Punjabi (Gurmukhi) is now the only detection-only language, which keeps the
   honest "unsupported" path testable.
   Tests: `tests/extract-new-languages.test.ts` (35 cases: detection, category
   expectations, evidence-is-an-exact-slice for every quotation, mixed
   Hindi+English / Spanish+English / Arabic+English, optional & deferred flags).
2. `fb4aff2` — **P0.3 conflict reliability.** `applyConflictResolution` returns
   an explicit `outcome` (`removed | kept-both | ambiguous | missing`) and
   `needsManualReview`. `App.updateConflict` leaves the conflict at its current
   status, records the reason, and tells the reviewer instead of marking it
   resolved; the accepted requirements, brief and checklist are untouched in that
   case. Coverage level (`verified` / `initial`) added to the capability matrix
   so the new languages are visibly distinct from the ones with dedicated
   suites. Tests: `tests/conflict-reliability.test.ts` (5) and
   `e2e/conflict-reliability.spec.ts` (stale reference stays open in the UI).
3. `40be2c4` — **inline note editor** in Deliverables, replacing `window.prompt`
   (labelled textarea, Save / Cancel, Escape cancels, Cmd/Ctrl+Enter saves).

Verification at `40be2c4`: `tsc --noEmit` clean · unit **482/482 (23 files)** ·
e2e **19/19** · `vite build` OK.

Note for future runs: the Playwright config reuses an existing server on port
4173, and that port is the `vite preview` process serving `dist/` — so
`npx vite build` must run **before** `npx playwright test`, otherwise the browser
tests exercise a stale bundle.

Still open: 13 final documents, the ≥520-request labelled evaluation corpus,
multilingual export shaping, Arabic RTL pass, and the public deployment (blocked
on a Vercel token — the workspace has no credentials).
