# BriefReady

**From unclear requests to clear project briefs.**  
CodeUnited India · Team M.S · Participant: Sai Bharath S

BriefReady is a local-first project-briefing application for freelancers, developers,
designers, and small teams. Paste a client request and get back evidence-backed
requirements with exact source quotations, ambiguity and missing-information prompts,
a documented readiness score, an editable brief, a prioritized clarification
questionnaire, and a deliverables checklist — all computed offline in the browser.

## Verified status (2026-12-22)

| Check | Result |
|---|---|
| Unit/integration tests (Vitest) | **311 / 311 passed** (15 files) |
| Dev dataset (20 requests, 87 expected requirements) | **Precision 1.000 · Recall 1.000 · F1 1.000 · Evidence 1.000** |
| Unseen dataset (13 post-freeze requests, separate) | **13 / 13 cases · expectation recall 1.000** (threshold ≥ 0.85) |
| Multilingual suite (detection, Hindi & Kannada extraction, unsupported honesty, output language) | **25 / 25 passed** |
| Type check (`tsc --noEmit`, strict) | **0 errors** |
| Production build (`vite build`) | **Passed** — main bundle 441 KB (141 KB gzip), pages lazy-loaded |
| Browser tests (Playwright + Chromium) | **4 / 4 passed** — workflow, command palette, Hindi interface switch, mobile layout |

Full output: [`docs/test-report.md`](docs/test-report.md). Metrics are measured on every
run by `tests/dataset.test.ts` and `tests/unseen.test.ts`, never hardcoded.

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
- **Honest multilingual core** — separate interface and brief language selectors,
  automatic language detection for 13 languages, Hindi interface/brief/question
  translation with visible English fallback, original quotations never translated,
  and a per-language capability matrix in Settings. Extraction remains English-only
  and the UI says so (`docs/i18n-capability.md`).
- **Workspace** — local search, sort, rename, duplicate, delete, JSON import/export,
  TXT/Markdown/checklist/questionnaire downloads, browser print-to-PDF.
- **Twelve realistic examples** analyzed by the same engine — no hardcoded results.

## Quick start

```bash
npm install
npm run dev      # open the printed local URL
npm run test     # 311 unit/integration tests (dev + unseen + Hindi/Kannada + multilingual)
npm run build    # type check + production bundle in dist/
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
│   ├── i18n/                     #   modular catalogs (en, hi, kn) + language detection
│   ├── pages/                    #   8 route pages: overview, studio, brief,
│   │                             #   deliverables, questions, risks, projects, settings
│   ├── components/
│   │   ├── shell/                #   sidebar, topbar, command palette, layout
│   │   └── charts/               #   pure-SVG donut/bar/stat visuals
│   ├── services/ · storage/ · export/ · settings.ts
│   ├── templates/ · types/ · utils/
│
├── tests/                        # 311 Vitest tests (15 files): dev dataset (20 cases,
│   │                             #   P/R/F1 1.000) + UNSEEN (13) + Hindi/Kannada
│   │                             #   extraction (22 + 22) + multilingual — separate
├── e2e/                          # 4 Playwright specs: workflow, i18n, palette, mobile
├── scripts/                      # source-zip packaging helper
└── docs/                         # architecture, test report, i18n capability matrix, …
```

Every folder has its own `README.md` explaining what is inside — start with
[`src/README.md`](src/README.md) for the code or [`docs/README.md`](docs/README.md)
for the documentation.

## Browser test

```bash
npx playwright install chromium
npm run test:e2e
```

Four specs, all passing in this environment:

1. `smoke` — overview → sample → analysis → evidence highlight → brief edit →
   **export download** → settings → dark theme;
2. `i18n` — Ctrl/Cmd+K palette navigation and a live Hindi interface switch with
   honest capability badges;
3. `mobile` — 390×844 layout: bottom nav, drawer, tabbed studio;
4. (smoke covers desktop; `i18n` and `mobile` cover the new shell behaviour).

## Documentation

| Document | Contents |
|---|---|
| [`docs/architecture.md`](docs/architecture.md) | Architecture diagram and module boundaries |
| [`docs/scoring-rules.md`](docs/scoring-rules.md) | Every readiness scoring rule with worked examples |
| [`docs/traceability.md`](docs/traceability.md) | Feature traceability matrix (M01–M16) |
| [`docs/limitations.md`](docs/limitations.md) | Known limitations, honest boundaries |
| [`docs/test-report.md`](docs/test-report.md) | Actual executed test output |
| [`docs/i18n-capability.md`](docs/i18n-capability.md) | Per-language capability matrix (honest) |
| [`docs/deployment.md`](docs/deployment.md) | Netlify, Vercel, GitHub Pages |
| [`docs/demo-script.md`](docs/demo-script.md) | Two-minute demonstration script |
| [`docs/submission-description.md`](docs/submission-description.md) | Competition submission text |
| [`docs/round3.md`](docs/round3.md) | Reserved Round 3 architecture (not implemented) |

## Privacy

Pasted messages are analyzed in the browser and stored in LocalStorage only. There are
no network calls. LocalStorage is not encrypted and can be cleared by browser settings —
use **Settings → Export all projects** for backups. Do not treat it as a secure vault.

## Round 3 (reserved, not implemented)

1. Requirement Conflict Intelligence  
2. Scope Change Tracker  
3. Interactive Clarification Engine  

Architecture and sequencing: [`docs/round3.md`](docs/round3.md).
