# Security report — BriefReady

Audited at commit `3436d2a` on 2026-12-22. Every statement below was checked
against the working tree; nothing is asserted from memory.

## 1. What this application is, security-wise

BriefReady is a **client-side, single-user, no-account** application. It has no
backend, no API keys, and no network calls at all in `src/`. Client messages live
in the browser's own storage. Guest mode is the only mode, and it needs no
credentials — which is exactly what a hackathon judge needs.

Verified by inspection of the whole `src/` tree:

```
grep -rn "fetch(\|XMLHttpRequest\|axios" src   →  no matches
grep -rni "supabase" src                       →  only vocabulary/extraction term lists
```

## 2. Secrets

| Check | Result |
|-------|--------|
| `.env` files in the repository | none (`git ls-files` shows no env/secret/key files) |
| API keys, tokens, passwords in source | none |
| Credentials written to LocalStorage | none — only preferences, projects, and a voice-consent timestamp |
| Third-party analytics / telemetry | none |
| Outbound requests during a normal session | none (no network code paths exist) |

Production dependencies: `react`, `react-dom`, `framer-motion`, `lucide-react`,
`zod`. Nothing else runs in the browser.

## 3. Local storage inventory

| Key | Contents | Sensitivity |
|-----|----------|-------------|
| `briefready.projects.v1` | Projects: raw client text, requirements, briefs, conflicts, snapshots | Client business content — local only |
| `briefready.corrupt-backup.v1` | A copy of unparseable stored JSON before it is replaced | Same as above |
| `briefready.settings` | Theme, font size/style, three language preferences | Non-sensitive |
| `briefready.voice.consent.v1` | Timestamp of the microphone consent acknowledgement | Non-sensitive |
| `briefready.theme` (legacy) | Read once for migration, never written | Non-sensitive |

No password, token, session id or API key is stored anywhere. There is no login
to store anything for.

## 4. Input handling

- **Import**: `parseProjectImport` rejects non-JSON, caps the payload at 10 MB,
  validates the full shape with zod (`ProjectListSchema` / `ProjectSchema`) before
  anything reaches React state, and migrates older shapes explicitly.
- **XSS**: export HTML escapes every interpolated value (`escapeHtml` on
  requirement text, quotes, section titles and bodies). React escapes rendered
  text by construction; the app uses no `dangerouslySetInnerHTML`.
- **Injection**: no SQL, no shell, no template evaluation of user text. The
  analysis engine is deterministic string processing.

## 5. Tenant isolation and roles — NOT IMPLEMENTED, NOT CLAIMED

The requested workspace features (roles Owner/Admin/Employee/Reviewer/Viewer,
backend-enforced tenant isolation, real migrations) require a configured backend.
No Supabase credentials were available in this environment, so **nothing was
fabricated**: there is no auth code, no fake session, no "pretend" permission
check, and no UI that implies a signed-in workspace.

Status: **BLOCKED (P3-01)**. The configuration plan that would unblock it is in
`DEPLOYMENT_GUIDE.md` §5, including the row-level-security policies and the
authorisation tests that must be written alongside them. Until a real project
exists and the authorisation tests run against it, no multi-user claim will be
made in any report.

## 6. Microphone

- Permission is requested only on an explicit user action, and the consent
  acknowledgement is recorded before the first request.
- Recognition is performed by the browser's own provider; audio is not uploaded
  by BriefReady and is not stored.
- Every exit path releases the microphone — cancel, stop, unmount, navigation,
  panel close, tab backgrounding, permission failure, provider failure — covered
  by 20 browser cases in `e2e/voice.spec.ts` plus 13 engine race cases.

## 7. Dependency and supply-chain posture

- 5 runtime dependencies, all widely used; no postinstall scripts authored here.
- `npx vitest run` (926 tests) and `npx playwright test` (46 tests) run offline.
- The build is a static bundle; there is no server-side component to patch.

## 8. Honest residual risks

1. **Local storage is not encrypted.** Anyone with access to the browser profile
   can read stored client projects. The app states this in its own privacy note
   rather than implying encryption it does not have.
2. **No multi-user isolation**, because there is no multi-user mode yet (§5).
3. **Export files** contain verbatim client text; protecting the downloaded file
   is the user's responsibility.
4. **Browser speech provider** behaviour varies by vendor and cannot be audited
   from here; recognition accuracy is unverified without real audio (see
   `VOICE_ACCURACY_REPORT.md`).
5. **No penetration test** has been performed. This report is a code audit, not a
   professional security assessment.
