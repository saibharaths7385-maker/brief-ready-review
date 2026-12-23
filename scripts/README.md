# scripts/ — build & packaging helpers

| Script | Run | What it does |
|---|---|---|
| `package.mjs` | `npm run package` | Zips the whole project into `BriefReady-source.zip` for submission, excluding `node_modules/`, `dist/`, `.git/`, test artifacts, and the zip itself. |

No other build tooling lives here — the app itself is built by Vite
(`vite.config.ts` at the project root).

