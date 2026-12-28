# Deployment guide — BriefReady

BriefReady builds to a static site: no server, no database, no environment
variables. If a host can serve files, it can serve BriefReady.

## 1. Build and verify locally

```bash
npm ci
npm run build             # tsc --noEmit + Vite production bundle
npm run test:e2e          # Playwright browser tests
```

On the verified Windows environment, the complete unit suite was run with
`$env:NODE_OPTIONS='--no-experimental-webstorage'` followed by `npm.cmd test`;
it passed **957 tests across 57 files**. The browser suite passed **47/47**.

## 2. Bundle shape (measured 2026-12-29)

| Chunk | Raw | gzip | Loaded |
|-------|-----|------|--------|
| `index` (shell) | 52.66 kB | 16.10 kB | initial |
| `vendor-react` | 141.83 kB | 45.44 kB | initial |
| `vendor-motion` | 106.95 kB | 35.07 kB | initial |
| `index.css` | 34.96 kB | 8.23 kB | initial |
| `vendor-zod` | 53.45 kB | 12.22 kB | initial |
| `engine` | 227.94 kB | 87.63 kB | startup |
| `language` (i18n + voice) | 79.70 kB | 29.19 kB | startup |
| lazy page chunks | 4.33–35.84 kB each | 1.50–9.46 kB each | **on demand** |

Vite emits content-hashed filenames; the local production manifest and deployed
entry/engine assets were compared during release verification.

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

## 4. Deployment status — verified

On 2026-12-29, GitHub commit `5144b2925b653346a65c6348381848b5f3c82a72` deployed
successfully to Vercel and GitHub Pages. The public Vercel HTML's
`index-6RGyI7YR.js` and `engine-CyJNVPzo.js` match the local production build.
Budget cap, attendance alert, and registration contradiction behavior were
checked in the public application. See
[`docs/round3-test-report.md`](docs/round3-test-report.md) for the observed checks.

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
