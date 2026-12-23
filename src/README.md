# src/ — application source

Everything the browser runs lives here. Start at `main.tsx` → `App.tsx`.

| Path | What it contains |
|---|---|
| `main.tsx` | Entry point: mounts React, loads global styles. |
| `App.tsx` | App shell: routing between pages, theme, workspace state, merge helpers used by tests. |
| `index.css` | Design system: 5 themes (light/dark/midnight/warm/contrast/system), typography scale, shared components, print & reduced-motion rules. |
| `settings.ts` | App settings store (theme, fonts, interface/brief language) with legacy-theme migration. |
| `i18n/` | Modular catalogs (`en`, `hi`, `kn` — UI + question/brief templates), `translate`/`translateOr` with visible-English fallback, capability levels (`full`/`extract`/`ui`/`detection`), `detect.ts` script/stopword language detection (danda-safe). |
| `engine/` | **The requirements engine** — deterministic, no LLM. See [`engine/README.md`](engine/README.md). |
| `pages/` | Eight route pages: `OverviewPage` (real-data dashboard), `AnalysisStudioPage` (resizable three-panel studio), `BriefEditorPage`, `DeliverablesPage`, `QuestionsPage`, `RisksPage`, `WorkspacePage`, `SettingsPage`. All lazy-loaded. |
| `components/shell/` | Sidebar, topbar, command palette (Ctrl/Cmd+K), layout with mobile drawer + bottom nav. |
| `components/charts/` | Pure-SVG donut/bar/stat visuals (no chart library). |
| `services/brief.ts` | Brief creation and checklist logic (pure functions). |
| `storage/` | `projectStore.ts` — localStorage CRUD, autosave, corrupt-backup recovery; `schema.ts` — import validation. |
| `export/index.ts` | Projections to Markdown / JSON / plain text and download helpers. |
| `templates/samples.ts` | 12 sample client requests and 8 pre-built example briefs (data only — analyzed by the same engine at runtime). |
| `types/index.ts` | Shared TypeScript types (`Requirement`, `Brief`, `Project`, …). |
| `utils/id.ts` | ID helper. |

**Rule of thumb:** anything in `engine/` is pure logic with no React and no DOM;
everything else is application plumbing. All engine logic is covered by the suite in
[`../tests/`](../tests/README.md).
