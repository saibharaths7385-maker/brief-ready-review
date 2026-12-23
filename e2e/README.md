# e2e/ — Playwright end-to-end test

One real-browser workflow that exercises the whole app the way a user would:

**home → load sample request → analyze → click a requirement → source text
highlights → edit the brief → export → download fires → dark theme.**

```bash
npx playwright install chromium   # first time only
npm run test:e2e
```

- Config: `playwright.config.ts` (project root); serves the production build from `dist/`.
- Requires `npm run build` first (CI does test → build → e2e in that order).
- Unit/integration coverage lives in [`../tests/`](../tests/README.md); this file only
  proves the assembled application works in a real browser.

