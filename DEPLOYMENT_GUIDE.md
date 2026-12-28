# Deployment guide — BriefReady

BriefReady builds to a static site: no server, no database, no environment
variables. If a host can serve files, it can serve BriefReady.

## 1. Build and verify locally

```bash
npm ci
npx tsc --noEmit          # types
npx vitest run            # 798 unit/integration tests (50 files)
npx vite build            # static bundle in dist/
npx playwright test       # 46 browser tests against the built bundle
npm run preview           # serves dist/ on 0.0.0.0:4173
```

Build order matters for the browser suite: Playwright runs the **built** bundle,
so `npx vite build` must run before `npx playwright test`.

## 2. Bundle shape (measured, this commit)

| Chunk | Raw | gzip | Loaded |
|-------|-----|------|--------|
| `index` (shell) | 49.1 kB | 15.2 kB | initial |
| `vendor-react` | 141.8 kB | 45.4 kB | initial |
| `vendor-motion` | 107.0 kB | 35.1 kB | initial |
| `index.css` | 35.0 kB | 8.2 kB | initial |
| `vendor-zod` | 53.5 kB | 12.2 kB | initial |
| `engine` | 189.4 kB | 75.1 kB | startup (statically imported by the shell) |
| `language` (i18n + voice) | 81.8 kB | 29.9 kB | startup |
| pages (Overview, Analysis, Brief, Questions, Deliverables, Risks, Conflicts, Scope, Workspace, Settings) | 4–36 kB each | 1.5–9.5 kB each | **on demand** |

Total JavaScript 864 kB raw / ~232 kB gzip. Every page is a dynamic import, so
opening BriefReady does not download the Settings page, the conflict centre or the
scope tracker.

**Honest limitation:** the analysis engine is a separate cacheable chunk but is
still fetched at startup, because the application shell imports it statically.
Moving that behind a dynamic import is the next performance step and is not done.

## 3. Free hosting options

Any of these work with a static `dist/`:

| Host | Steps | Notes |
|------|-------|-------|
| **GitHub Pages** | `GITHUB_PAGES=true npm run build`, publish `dist/` | `vite.config.ts` already sets `base = '/BriefReady/'` when `GITHUB_PAGES=true`; override with `VITE_BASE_PATH` |
| **Netlify** | build `npm run build`, publish `dist` | add a SPA redirect to `/index.html` if you later add client routing |
| **Vercel** | framework preset "Vite", output `dist` | same SPA note |
| **Cloudflare Pages** | build `npx vite build`, output `dist` | no config needed |
| **Any static server** | copy `dist/` | `python3 -m http.server -d dist 8080` is enough to try it |

Because there is no backend, there is nothing to configure: no secrets, no
database URL, no CORS setup. Guest mode works immediately on a fresh profile.

## 4. Deployment status — not claimed

The public URL has **not** been opened from this environment, so this project
makes no claim that a deployment is live. What exists is a verified static build
(`npx vite build` succeeded, browser tests ran against that build) and the
hosting instructions above. The tracker records this as
`M9-03 IMPLEMENTED, NOT FULLY VERIFIED` for exactly that reason.

## 5. If credentials for a workspace ever become available

The multi-user workspace is the only blocked feature, and it needs a real backend
so that isolation is enforced where it can be enforced. Configuration plan (no
code was written and no credentials were invented):

1. **Project + schema.** Create the project, then two tables: `workspaces`
   (`id`, `name`, `owner_id`, `created_at`) and `memberships`
   (`workspace_id`, `user_id`, `role` ∈ owner/admin/employee/reviewer/viewer).
   Projects gain `workspace_id`. Migration files live in `supabase/migrations/`.
2. **Row-level security** (the actual isolation, not a client check):
   - `memberships`: a user may select only their own rows.
   - `projects`: `using (workspace_id in (select workspace_id from memberships where user_id = auth.uid()))`.
   - Inserts/updates additionally require a role of owner/admin/employee;
     reviewers may comment, viewers may only read.
3. **Client.** `src/services/` gains a workspace client reading
   `import.meta.env.VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` from `.env.local`
   (git-ignored, never committed). Guest mode stays: with no env vars the app must
   keep working exactly as it does today.
4. **Authorisation tests** before any claim: cross-tenant read returns nothing,
   role escalation is rejected by the database, anonymous access is denied, and a
   logged-out session still reaches guest mode. These must run against the real
   project, because a mocked RLS test proves nothing.
5. **Only then** update `SECURITY_REPORT.md` §5 and the feature matrix.

## 6. Performance expectations

Measured facts: an 864 kB (232 kB gzip) static bundle, no server round-trips, no
fonts or images downloaded, all processing on the main thread. The per-language
evaluation runs 520 requests in ~0.7 s of engine time in Node.

**Not verified:** real behaviour on an 8 GB Windows laptop. No such machine was
available here, so the tracker records `M9-02 BLOCKED (V12)` and no startup-time
or memory number is claimed.
