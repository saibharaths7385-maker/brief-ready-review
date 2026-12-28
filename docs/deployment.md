# Deployment instructions

The app is a fully static single-page application. Any host that serves static files
works. No server-side environment variables, databases, or API keys are required.

## Build

```bash
npm install
npm run build        # tsc --noEmit && vite build → dist/
```

The latest build passed TypeScript and emitted content-hashed JS/CSS chunks to
`dist/`. Current sizes and lazy-load details are recorded in
[`../DEPLOYMENT_GUIDE.md`](../DEPLOYMENT_GUIDE.md).

## Netlify

- Build command: `npm run build`
- Publish directory: `dist`
- No environment variables needed.
- Drag-and-drop of `dist/` to app.netlify.com/drop also works.

## Vercel

- Framework preset: **Vite**
- Build command: `npm run build`
- Output directory: `dist`
- No environment variables needed.

## GitHub Pages

The app uses in-page state rather than path-based routing, but asset paths must include
the repository base path:

```bash
GITHUB_PAGES=true VITE_BASE_PATH=/BriefReady/ npm run build
```

Replace `/BriefReady/` with `/<your-repo-name>/`. Then publish `dist/` with GitHub
Pages (Actions workflow or `gh-pages` branch).

## Cloudflare Pages / any static host

- Build command: `npm run build`
- Output directory: `dist`
- SPA fallback: not required (single route, no client-side URL routing).

## Post-deploy sanity check

1. Open the site, load a sample, click **Analyze request** — readiness panel appears.
2. Open **Brief editor → Export** — a `.md` download starts.
3. Settings → Export all projects — a JSON backup downloads.
4. Reload the page — the project is still listed (LocalStorage persistence).

## Verified production deployment

The Vercel application at <https://briefready-ms.vercel.app/> and GitHub Pages
were verified against release commit `5144b2925b653346a65c6348381848b5f3c82a72`
on 2026-12-29. Public critical-case results are in
[`round3-test-report.md`](round3-test-report.md).

## Local production preview

```bash
npx vite preview --host 0.0.0.0 --port 4173
```
