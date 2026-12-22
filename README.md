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
| Unit/integration tests (Vitest) | **203 / 203 passed** (10 files) |
| Dataset quality (20 requests, 87 expected requirements) | **Precision 1.000 · Recall 1.000 · F1 1.000 · Evidence correctness 1.000** |
| Type check (`tsc --noEmit`, strict) | **0 errors** |
| Production build (`vite build`) | **Passed** — 449 KB dist, ~132 KB gzip |
| Browser workflow (Playwright + Chromium) | **Passed** — input → analysis → highlight → brief → export download → theme |

Full output: [`docs/test-report.md`](docs/test-report.md). Metrics are measured on every
run by `tests/dataset.test.ts`, never hardcoded.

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
- **Workspace** — local search, sort, rename, duplicate, delete, JSON import/export,
  TXT/Markdown/checklist/questionnaire downloads, browser print-to-PDF.
- **Twelve realistic examples** analyzed by the same engine — no hardcoded results.
- **Light/dark themes, responsive layout, accessible keyboard navigation.**

## Quick start

```bash
npm install
npm run dev      # open the printed local URL
npm run test     # 203 unit/integration tests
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
│   ├── main.tsx · App.tsx        #   entry point & app shell (routing, theme)
│   ├── engine/                   #   deterministic requirements engine (no LLM)
│   │   ├── analyze.ts            #     orchestrator: message → full analysis
│   │   └── extraction/ … risks/  #     9 focused modules — see src/engine/README.md
│   ├── pages/                    #   five route pages incl. the three-panel studio
│   ├── components/ · services/   #   shared UI · brief logic
│   ├── storage/ · export/        #   localStorage persistence · MD/JSON export
│   ├── templates/ · types/ · utils/
│
├── tests/                        # 203 Vitest tests + the 20-case dataset
├── e2e/                          # Playwright full-browser workflow test
├── scripts/                      # source-zip packaging helper
└── docs/                         # architecture, scoring rules, test report, …
```

Every folder has its own `README.md` explaining what is inside — start with
[`src/README.md`](src/README.md) for the code or [`docs/README.md`](docs/README.md)
for the documentation.

## Browser test

```bash
npx playwright install chromium
npm run test:e2e
```

One end-to-end workflow: home → sample → analysis → evidence highlight → brief edit →
**export download** → settings → dark theme. Verified passing in this environment.

## Documentation

| Document | Contents |
|---|---|
| [`docs/architecture.md`](docs/architecture.md) | Architecture diagram and module boundaries |
| [`docs/scoring-rules.md`](docs/scoring-rules.md) | Every readiness scoring rule with worked examples |
| [`docs/traceability.md`](docs/traceability.md) | Feature traceability matrix (M01–M16) |
| [`docs/limitations.md`](docs/limitations.md) | Known limitations, honest boundaries |
| [`docs/test-report.md`](docs/test-report.md) | Actual executed test output |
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
