# src/ — application source

Everything the browser runs lives here. Start at `main.tsx` → `App.tsx`.

| Path | What it contains |
|---|---|
| `main.tsx` | Entry point: mounts React, loads global styles. |
| `App.tsx` | App shell: routing between pages, theme, workspace state, merge helpers used by tests. |
| `index.css` | Global styles and design tokens (light/dark). |
| `engine/` | **The requirements engine** — deterministic, no LLM. See [`engine/README.md`](engine/README.md). |
| `pages/` | The five route pages: `HomePage`, `WorkspacePage`, `AnalysisStudioPage` (the three-panel studio), `BriefEditorPage`, `SettingsPage`. |
| `components/` | Shared UI pieces used by more than one page (currently `Layout.tsx`). |
| `services/brief.ts` | Brief creation and checklist logic (pure functions). |
| `storage/` | `projectStore.ts` — localStorage CRUD, autosave, corrupt-backup recovery; `schema.ts` — import validation. |
| `export/index.ts` | Projections to Markdown / JSON / plain text and download helpers. |
| `templates/samples.ts` | 12 sample client requests and 8 pre-built example briefs (data only — analyzed by the same engine at runtime). |
| `types/index.ts` | Shared TypeScript types (`Requirement`, `Brief`, `Project`, …). |
| `utils/id.ts` | ID helper. |

**Rule of thumb:** anything in `engine/` is pure logic with no React and no DOM;
everything else is application plumbing. All engine logic is covered by the suite in
[`../tests/`](../tests/README.md).
