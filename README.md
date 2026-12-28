# BriefReady

**From unclear requests to clear project briefs.**  
CodeUnited India · Team M.S · Participant: Sai Bharath S

BriefReady is a local-first project-briefing application for freelancers, developers,
designers, and small teams. Paste a client request and get back evidence-backed
requirements with exact source quotations, ambiguity and missing-information prompts,
a documented readiness score, an editable brief, a prioritized clarification
questionnaire, and a deliverables checklist — all computed offline in the browser.

## Verified status (2026-12-29, Round 3 release candidate, branch `main`)

| Check | Result |
|---|---|
| Unit/integration tests (Vitest) | **957 / 957 passed** (57 files) |
| Browser tests (Playwright + Chromium) | **47 / 47 passed** |
| TypeScript check + production build | **Passed** (`npm.cmd run build`) |
| Multilingual benchmark (520 requests, 13 languages) | Budget precision **77.4%**, recall **100%**; feature recall **100%**; conflict F1 **93.3%**; evidence offsets **100%**. See [`evaluation/results.md`](evaluation/results.md) for all rows. |
| Independent corpus (100 unseen requests) | **98 / 100 fully correct**; conflict judgement **97.1%**; no false confirmations or fabricated requirements. Two known divergences are documented in [`evaluation/independent-results.md`](evaluation/independent-results.md). |
| Focused unseen regression set | **13 / 13 cases**; exact evidence offsets verified. |
| Public deployment | **Verified** — Vercel and GitHub Pages deployed `main` commit `5144b29`; the public Vercel bundle matches the locally built entry and engine chunks. Critical live checks are recorded in the [test report](docs/round3-test-report.md). |

Current run details and honest limits: [`docs/round3-test-report.md`](docs/round3-test-report.md)
and [`docs/round3-limitations.md`](docs/round3-limitations.md). Readiness is an
information-completeness score, not a probability of project success.

### Round 3 commitments → implementation

| Commitment | Implemented functionality |
|---|---|
| Requirement Conflict Intelligence | Evidence-backed definite/potential conflicts, human clarification, stable IDs, resolution/reopening history, and consistent recalculation of accepted state. |
| Scope Change Tracker | Versioned snapshots and reviewable diffs with stable requirement matching, persistence, and restore-as-new-version behavior. |
| Interactive Clarification Engine | Validated answer records, preview-before-approval proposals, and approved updates to requirements and derived brief/checklist/readiness. |

## Features

- **Three-panel analysis studio** — original request with live evidence highlighting,
  analyzed requirements with status indicators and a completeness visualization, and an
  intelligence panel with evidence detail, readiness, prioritized questions, missing
  information, and risks.
- **Exact, semantic evidence** — every confirmed requirement stores its quotation with
  UTF-16 offsets and must pass both substring validation and semantic support
  (negation, numbers, key phrases, conditional wording).
- **Strict classification separation** — confirmed, optional, conditional, unclear,
  exclusions, missing information, and suggestions are never mixed; unclear or optional
  items are never displayed as mandatory commitments.
- **Financial intelligence** — currency values, decimals, ranges, max/min limits,
  approximate amounts, recurring costs, and payment terms are preserved verbatim;
  product/subscription pricing is never turned into a project budget.
- **Deadline intelligence** — six required deadline forms plus relative expressions
  (“Within two weeks”, “Before next month”) preserved without inventing dates.
- **Clarification intelligence** — missing vs. vague details are tagged, redundant and
  already-answered questions are removed, ordering follows scope/cost/timeline impact.
- **Honest readiness** — transparent 100-point criteria with documented penalties
  (`docs/scoring-rules.md`); empty input scores 0; optional requirements earn nothing.
- **Editable brief & checklist** — confirmed/unclear sections, reorderable content,
  optional items excluded from the mandatory checklist, user edits preserved across
  re-analysis (`brief.userEdited`, edited-question and requirement merges).
- **Professional shell** — collapsible sidebar with project switcher, breadcrumbs,
  global search, **Ctrl/Cmd+K command palette**, theme and language menus, context
  actions, mobile drawer + bottom nav.
- **Overview dashboard** — recent projects, completeness, confirmed vs unresolved
  counts, critical questions, risks, activity and quick actions, all computed from
  saved data (never fabricated) with SVG charts.
- **Resizable, filterable studio** — drag the column dividers; filter requirements by
  status, category, stakeholder grouping and free-text search; the inspector shows
  exact evidence, interpretation, rule-based assurance, the matching clarification
  question and the consequence of leaving it unresolved.
- **Brief editor upgrades** — section jump-navigation, drag-and-drop reordering,
  Markdown preview, user-authored edits clearly flagged, and a **“Download your
  report”** card at the end of the brief.
- **Six themes + typography controls** — light, dark, midnight, warm neutral, high
  contrast, system; user-chosen font size and style; print stylesheet included.
- **Honest multilingual core** — three *independent* language preferences
  (interface, client input, report output), automatic detection for 13 languages,
  and a coverage matrix measured from the shipped catalogs rather than asserted.
  Extraction rule tables exist for all thirteen languages — one table per
  language, never one language's rules applied to another — and nine are read by
  the voice interpreter. The interface is fully translated for English and Hindi;
  the other eleven carry a translated 37-string core shell (navigation, actions,
  language labels, statuses, dispositions, privacy note) and fall back to English
  for the rest, which the picker badge and Settings table state explicitly
  (`src/i18n/coverage.ts`). Arabic switches the whole document right-to-left while
  client quotations keep their own direction, and numbers, currency and dates are
  locale-formatted with the ISO currency code always printed.
- **Workspace** — local search, sort, rename, duplicate, delete, JSON import/export,
  TXT/Markdown/checklist/questionnaire downloads, browser print-to-PDF.
- **Twelve realistic examples** analyzed by the same engine — no hardcoded results.

## Quick start

```bash
npm install
npm run dev      # open the printed local URL
npm run test     # 957 unit/integration tests across 57 files
npm run build    # type check + production bundle in dist/
npm run test:e2e # Playwright browser suite
```

Requires a current Node.js LTS (verified on Node v20.20.2). Works on Windows 10/11,
macOS, and Linux; no account, API key, server, or paid service is used.

```powershell
# Windows PowerShell
cd BriefReady
npm install
npm run dev
npm run test
npm run build
```

## Project structure

```
BriefReady/
├── README.md · PHASE_LOG.md      # overview & verified status · chronological dev log
├── index.html · vite.config.ts · tsconfig.json · package.json
├── .github/workflows/deploy.yml  # CI: typecheck → tests → build → deploy to Pages
│
├── src/                          # application source — see src/README.md
│   ├── main.tsx · App.tsx        #   entry point & app shell (routing, lazy pages)
│   ├── engine/                   #   deterministic requirements engine (no LLM)
│   │   ├── analyze.ts            #     orchestrator: message → full analysis
│   │   ├── multilingual/ … risks/ #    incl. genuine Hindi/Kannada rules — see engine README
│   ├── i18n/                     #   core shell for 13 locales, coverage + formatting, detection
│   ├── pages/                    #   8 route pages: overview, studio, brief,
│   │                             #   deliverables, questions, risks, projects, settings
│   ├── components/
│   │   ├── shell/                #   sidebar, topbar, command palette, layout
│   │   └── charts/               #   pure-SVG donut/bar/stat visuals
│   ├── services/ · storage/ · export/ · settings.ts
│   ├── templates/ · types/ · utils/
│
├── tests/                        # 57 Vitest files / 957 passing tests, including
│   │                             #   multilingual, conflict, scope and state regressions
├── e2e/                          # Playwright browser coverage (47 passing tests)
├── scripts/                      # source-zip packaging helper
└── docs/                         # architecture, test report, i18n capability matrix, …
```

Every folder has its own `README.md` explaining what is inside — start with
[`src/README.md`](src/README.md) for the code or [`docs/README.md`](docs/README.md)
for the documentation.

## Browser tests

```bash
npx playwright install chromium
npm run test:e2e
```

The latest run passed 47/47 tests. Coverage includes brief export/print flow,
mobile navigation, analysis panel navigation, multilingual settings, conflict
resolution/reopening and reload, version publishing, and simulated voice and
microphone error states. See [`docs/round3-test-report.md`](docs/round3-test-report.md)
for the current results and test boundaries.

## Documentation

| Document | Contents |
|---|---|
| [`docs/architecture.md`](docs/architecture.md) | Architecture diagram and module boundaries |
| [`docs/scoring-rules.md`](docs/scoring-rules.md) | Every readiness scoring rule with worked examples |
| [`docs/traceability.md`](docs/traceability.md) | Feature traceability matrix (M01–M16) |
| [`docs/limitations.md`](docs/limitations.md) | Known limitations, honest boundaries |
| [`docs/test-report.md`](docs/test-report.md) | Actual executed test output |
| [`docs/i18n-capability.md`](docs/i18n-capability.md) | Per-language capability matrix (honest) |
| [`FINAL_TASK_TRACKER.md`](FINAL_TASK_TRACKER.md) | Every remaining task, its acceptance criterion and measured status |
| [`MULTILINGUAL_EVALUATION_REPORT.md`](MULTILINGUAL_EVALUATION_REPORT.md) | The 520-request corpus: P/R/F1, evidence, conflict and scope accuracy |
| [`VOICE_ACCURACY_REPORT.md`](VOICE_ACCURACY_REPORT.md) | What voice behaviour is measured — and why no recognition figure exists |
| [`SECURITY_REPORT.md`](SECURITY_REPORT.md) | Storage inventory, secrets audit, blocked workspace item |
| [`DEPLOYMENT_GUIDE.md`](DEPLOYMENT_GUIDE.md) | Static build, free hosting, bundle sizes, RLS plan |
| [`docs/deployment.md`](docs/deployment.md) | Netlify, Vercel, GitHub Pages |
| [`docs/demo-script.md`](docs/demo-script.md) | Two-minute demonstration script |
| [`docs/submission-description.md`](docs/submission-description.md) | Competition submission text |
| [`docs/round3.md`](docs/round3.md) | Original Round 3 commitments (now implemented) |
| [`docs/round3-implementation.md`](docs/round3-implementation.md) | What was built for Round 3, module by module |
| [`docs/round3-architecture.md`](docs/round3-architecture.md) | Round 3 architecture, state machines, atomicity |
| [`docs/round3-test-report.md`](docs/round3-test-report.md) | Actual executed Round 3 test output |
| [`docs/round3-demo-script.md`](docs/round3-demo-script.md) | Six-minute demonstration script |
| [`docs/round3-limitations.md`](docs/round3-limitations.md) | Honest Round 3 boundaries |

## Privacy

Pasted messages are analyzed in the browser and stored in LocalStorage only. There are
no network calls. LocalStorage is not encrypted and can be cleared by browser settings —
use **Settings → Export all projects** for backups. Do not treat it as a secure vault.

## Round 3 (implemented on branch `main`)

1. **Requirement Conflict Intelligence** — deterministic conflict detection over
   extracted requirements *and* raw-message statements, with exact evidence,
   reasoned certainty, false-positive rules, and a reviewable
   [Conflict Center](docs/round3-implementation.md).
2. **Scope Change Tracker** — immutable version snapshots, stable-identity
   comparisons (follow-up vs full-revision), qualitative impacts, accept/reject
   review, restore-as-new-version, Markdown change-report export.
3. **Interactive Clarification & Brief Regeneration** — verbatim answer evidence,
   validation (vague/unsupported/duplicate/contradictory never auto-confirmed),
   preview-only proposals with stale detection, explicit approval applying one
   atomic patch that regenerates brief/checklist/risks/readiness while preserving
   history.

Start with [`docs/round3-implementation.md`](docs/round3-implementation.md);
demo: [`docs/round3-demo-script.md`](docs/round3-demo-script.md);
commitments: [`docs/round3.md`](docs/round3.md).

> The Vercel and GitHub Pages deployments were verified against release commit
> `5144b29`; see the [deployment verification](docs/round3-test-report.md).
