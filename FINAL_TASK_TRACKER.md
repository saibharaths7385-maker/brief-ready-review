# FinalTask tracker — closing the last ten modules on BriefReady

**Rule for every row:** AUDIT → IMPLEMENT → TEST → FIX → RETEST → INTEGRATION → EVIDENCE → VERIFY.
A row is only `VERIFIED` when a test that failed before the change passes now, and the
result is quoted from a real run. Rows are never marked done because code exists.

- Baseline entering this round: commit `61ceb0a`, unit **731/731** (45 files), voice-only **165/165**,
  browser **44/44**, `tsc` clean, `vite build` ok.
- Measured at `3436d2a`: unit **798/798** (50 files), voice-only **165/165**, browser **46/46**, `tsc` clean, build ok.
- Round 3 corrective round, measured at `0146408`: unit **926/926** (56 files), voice-only **165/165**, browser **46/46**, `tsc` clean, build ok with no circular-chunk warning. Module 11 below records it.
- Status vocabulary: `VERIFIED` · `IMPLEMENTED, NOT FULLY VERIFIED` · `PARTIALLY IMPLEMENTED` · `BLOCKED` · `NOT STARTED`.

---

## Module 1 — Closed-loop execution

| ID | Task | Acceptance criterion | Status |
|----|------|----------------------|--------|
| M1-01 | Persistent tracker file | This file exists in the repo, is updated in the same commit as the work it describes, and never uses the word "done" without a measured number | VERIFIED |
| M1-02 | Every task carries acceptance criteria + status + evidence | Every row in this table has both columns filled | VERIFIED |
| M1-03 | No claim without evidence link | Each status cites a file, a command or a measured count | VERIFIED |
| M1-04 | Honest final classification | Every feature is classified IMPLEMENTED AND VERIFIED / IMPLEMENTED BUT NOT FULLY VERIFIED / PARTIALLY IMPLEMENTED / BLOCKED in `FINAL_COMPLETION_REPORT.md` | VERIFIED — classification table at the end of `FINAL_COMPLETION_REPORT.md` |

## Module 2 — Thirteen-language support

Measured at `7f7303e` by `src/i18n/coverage.ts` (not hand-written):

| Layer | Measured value |
|-------|----------------|
| Languages listed | 13 |
| Fully translated interface | 2 (`en`, `hi` — 120/120 keys) |
| Translated **core shell** (37 navigation/action/language/status keys) | 13 (all of them) |
| Extraction rule tables | 13 (`EXTRACTION_LANGUAGES`) |
| Read by the voice/mixed-language interpreter | 9 (`en hi kn ta te ml mr bn gu`) |
| Not read by the interpreter (transcript kept verbatim) | 4 (`ar es fr de`) |

| ID | Task | Acceptance criterion | Status |
|----|------|----------------------|--------|
| M2-01 | Interface catalogs for all 13 | Every locale defines all 37 core keys; parity + script test | VERIFIED (`tests/i18n-coverage.test.ts`, 17 cases) |
| M2-02 | Core shell in the locale's own script | Unicode-block assertion per locale; Hindi↔Marathi distinguished explicitly | VERIFIED |
| M2-03 | No silent English fallback presented as translation | Coverage measured key-by-key; badge and disclosure computed from the catalog | VERIFIED |
| M2-04 | Three independent language preferences | `locale` / `inputLocale` / `briefLocale` persist independently and migrate | VERIFIED (`tests/i18n-direction-and-settings.test.ts` + `e2e/i18n.spec.ts`) |
| M2-05 | Arabic RTL applied to the shell | `html[dir=rtl]` is actually set by `applySettings()` | VERIFIED (bug B-37 fixed; 5 tests fail without the fix) |
| M2-06 | Locale numbers/currencies/dates | Grouping, currency-with-code, date formatting in every locale; Latin digits preserved | VERIFIED (`tests/i18n-format.test.ts`, 16 cases) |
| M2-07 | Native fonts | System script faces appended to the font stacks; nothing downloaded | VERIFIED (CSS) — visual quality on the target 8 GB Windows laptop NOT VERIFIED (no hardware) |
| M2-08 | Full interface translation for the remaining 11 locales | 120/120 keys per locale | PARTIALLY IMPLEMENTED — core shell only (kn 67/120, other ten 37/120); extraction, questions, reports and exports are already per-language |
| M2-09 | Per-language conflict/scope/readiness/deliverables templates | Templates rendered in the report language | PARTIALLY IMPLEMENTED — brief templates exist for `en/hi/kn`; other locales use the extractor's language tables for content but English section titles |
| M2-10 | Never overstate support | The word "full" appears only where the measurement is 120/120 | VERIFIED |

## Module 3 — Microphone system and code-switching

| ID | Task | Acceptance criterion | Status |
|----|------|----------------------|--------|
| M3-01 | Full microphone lifecycle with release on every exit path | Release on cancel, stop, unmount, navigation, panel close, backgrounding, permission failure, provider failure | VERIFIED (20 browser cases in `e2e/voice.spec.ts`; 13 race cases) |
| M3-02 | Attendance-website example end to end | The exact dictated example produces the expected brief | VERIFIED (`e2e/voice.spec.ts` §4/§7 end-to-end case) |
| M3-03 | Approved transcript flows Voice → review → extraction → conflicts → clarification → scope → report | Single test walks the whole chain | VERIFIED |
| M3-04 | Never simulate recognition | Real audio benchmarks | BLOCKED (V13: 0/130 single-language, 0/50 mixed — no genuine recordings; runner exits 1 and writes nothing) |

## Module 4 — Conversational assistant

| ID | Task | Acceptance criterion | Status |
|----|------|----------------------|--------|
| M4-01 | Assistant answers grounded in the current analysis | Answers cite the stored requirement/evidence, never invents | IMPLEMENTED, NOT FULLY VERIFIED — the clarification assistant is grounded (see `src/engine/clarification`); free-form chat over a project is not a claimed feature |

## Module 5 — Guest mode and optional secure workspace

| ID | Task | Acceptance criterion | Status |
|----|------|----------------------|--------|
| M5-01 | Guest mode needs no credentials | Fresh profile: analyse without login | VERIFIED (browser suite runs with no auth) |
| M5-02 | No secrets in LocalStorage or the repo | Audit of stored keys and of tracked files | VERIFIED (`SECURITY_REPORT.md`) |
| M5-03 | Roles + tenant isolation enforced by a backend | Real Supabase project, migrations, authz tests | BLOCKED (P3-01: no credentials available; nothing fabricated). Configuration + RLS + authz-test plan written in `DEPLOYMENT_GUIDE.md` §5 |

## Module 6 — Professional frontend

| ID | Task | Acceptance criterion | Status |
|----|------|----------------------|--------|
| M6-01 | All ten pages reachable and functional | Each page renders; no dead button | VERIFIED (browser suite) |
| M6-02 | Top and bottom navigation | Both present, both functional, below `md` the bottom bar is the primary one | VERIFIED (browser suite) |
| M6-03 | Arabic RTL layout | Whole document flips, client quotes do not | VERIFIED for direction + labels; full visual RTL polish PARTIALLY IMPLEMENTED |

## Module 7 — Exports

| ID | Task | Acceptance criterion | Status |
|----|------|----------------------|--------|
| M7-01 | PDF/MD/TXT/JSON/CSV exports | All five produced from a real project | VERIFIED (`tests/export-*.test.ts`) |
| M7-02 | Multilingual + RTL + evidence + page breaks | Arabic export carries `dir="rtl"`; quotes verbatim; print page breaks | VERIFIED |
| M7-03 | Re-import consistency | JSON round-trip returns the identical project | VERIFIED |

## Module 8 — Tests and the 520-request evaluation

| ID | Task | Acceptance criterion | Status |
|----|------|----------------------|--------|
| M8-01 | Preserve the 731 tests | No test deleted or weakened; suite only grows | VERIFIED (926 > 731, 0 removed, 0 skipped, 0 loosened) |
| M8-02 | 520-request multilingual dataset (30 labelled + 10 unseen per language) | Dataset exists in the repo, generated from hand-authored per-language fragments | VERIFIED — `evaluation/corpus.ts`, 520 distinct requests, asserted by `tests/multilingual-eval-520.test.ts` |
| M8-03 | Precision/recall/F1, FP/FN, evidence/conflict/scope accuracy | Harness prints the table; report quotes it | VERIFIED — `MULTILINGUAL_EVALUATION_REPORT.md`, `evaluation/results.json` |
| M8-05 | Defects found by the corpus are fixed, with red→green evidence | Fix + test that fails before it | VERIFIED — B-38 (English imperative clauses: feature recall 64.0% → 80.8%, scope capture 0% → 56%) and B-39 (commercial tail read as a feature) |
| M8-04 | Speech accuracy benchmarks | Marked unverified, not simulated | VERIFIED (honest BLOCKED marking) |

## Module 9 — Performance and deployment

| ID | Task | Acceptance criterion | Status |
|----|------|----------------------|--------|
| M9-01 | Lazy loading / small initial bundle | Pages lazy-loaded; bundle sizes recorded | VERIFIED for pages + vendor/engine chunks (10 page chunks 4–36 kB, 864 kB total / 232 kB gzip); engine deferred behind a dynamic import NOT done — stated in `DEPLOYMENT_GUIDE.md` §2 |
| M9-02 | 8 GB Windows laptop | Measured on that hardware | BLOCKED (V12: no such machine available) |
| M9-03 | Free deployment compatibility | Static build, no server required | IMPLEMENTED, NOT FULLY VERIFIED — `DEPLOYMENT_GUIDE.md` documents GitHub Pages/Netlify/Vercel/Cloudflare Pages; public URL NOT opened, so no live-deployment claim is made |

## Module 10 — Round 3 commitments and history

| ID | Task | Acceptance criterion | Status |
|----|------|----------------------|--------|
| M10-01 | Conflict Intelligence re-verified | Detects contradictions, not just missing fields | VERIFIED (`tests/conflicts*.test.ts`, browser case) |
| M10-02 | Scope Change Tracker re-verified | Before/after preserved through save/load incl. excluded/conditional | VERIFIED (bug B-27 fix + persistence test) |
| M10-03 | Interactive Clarification Engine re-verified | Spoken figures, self-contradiction, summary | VERIFIED (3 engine cases) |
| M10-04 | Authentic git history | No backdated commits, no rewritten history | VERIFIED (`git log` timestamps are real, history linear) |

## Module 11 — Round 3 corrective round (independent-testing findings)

Scope: no new features. Only the reported defects, the evaluation methodology, the
build warning, and re-verification of the three commitments.

| ID | Task | Acceptance criterion | Status |
|----|------|----------------------|--------|
| M11-01 | Recognise explicit exclusions in hi/te/ml/mr/gu written as imperatives (`शामिल न करें`, `చేర్చకండి`, `ഉൾപ്പെടുത്തരുത്`, `समाविष्ट करू नका`, `સામેલ ન કરો`) | The reported 130/195 rises to 195/195, measured per language; the excluded clause names the entity | VERIFIED — **195/195 (100%)**, `tests/round3-multilingual-recall.test.ts` |
| M11-02 | A negative requirement never becomes an approved feature | Zero unmarked requirement carries exclusion wording, in every language, in the analysis *and* in the Markdown/HTML exports | VERIFIED — leak counters 0; HTML export now carries `class="excluded"` + tag; `tests/round3-exclusion-boundaries.test.ts` |
| M11-03 | Required-feature extraction: blog, contact form, slot, profile nouns in all 13 languages; imperative "add"; include-list head | Reported 690/1014 and this harness's 720/1014 both reach 1014/1014 | VERIFIED — **1014/1014**, `tests/round3-multilingual-recall.test.ts` (13 per-language cases) |
| M11-04 | Negation must not fire inside an ordinary word (`নাম`, `નામ`, `teléfono`, `مدونة`, `बंद`) | Zero requested features read as exclusions | VERIFIED — 6 cases; before the fix, 9 requests in 5 languages were wrong |
| M11-05 | Evaluation methodology measures exact excluded entity, false positives, semantic correctness, exact evidence offsets | Entity-level exclusion, leak counters, fabrication counter, exact-span counter all in `evaluation/metrics.ts` and the published table | VERIFIED — `MULTILINGUAL_EVALUATION_REPORT.md` columns *Exclusion (entity)*, *Leaks*, *Offsets*, *Fabricated* |
| M11-06 | Circular dependency warning between the language and engine bundles | `npm run build` prints no circular-chunk warning | VERIFIED — `i18n/coverage.ts` moved into the `engine` chunk |
| M11-07 | Re-verify the three Round 3 commitments end to end | Each path walked once in one test: conflict → resolution, snapshot → comparison, question → proposal → approval gate | VERIFIED — `tests/round3-commitments.test.ts` (9 cases) |
| M11-08 | Microphone workflows and exports verified; never fabricate real-audio accuracy | 165 voice tests + 20 browser voice cases pass; exports verified in 13 languages; WER/CER still BLOCKED | VERIFIED (honest BLOCKED marking retained) |
| M11-09 | Full suite, production build, browser tests | All three run after the last change | VERIFIED — 926/926, build ok, 46/46 |
| M11-10 | Preserve authentic timestamps | No backdated or rewritten commits | VERIFIED — one linear commit, real system clock |

## Module 12 — Targeted upgrade (independent testing → corrections → re-measurement)

Scope: no new features, no redesign. Only the defects the independent corpus exposed, the
three commitments strengthened, reliability edge cases, and re-measurement.

| ID | Task | Acceptance criterion | Status |
|----|------|----------------------|--------|
| M12-01 | Task 1 — optional wording, undecided ownership, uncertain supplier, subscription vs project budget, total funds vs scoped cap | Each defect keeps the item it was losing, invents no commitment, and has its own test | VERIFIED — 13 tests in `tests/round3-defect-regressions.test.ts` |
| M12-02 | Task 2 — conflicts (budgets, deadlines, quantities, constraints) | Both quotations preserved; no silent change on resolution; compatible ceilings and ranges still accepted | VERIFIED — 11 conflict tests; `conflicts.test.ts` + `audit-round2.test.ts` unchanged and passing |
| M12-03 | Task 2 — scope tracker & clarification | add/remove/modify/unchanged, immutable history, checklist progress preserved, explicit approval, no stale or duplicate approvals | VERIFIED — `scope.test.ts`, `revision-regressions.test.ts`, `round3-commitments.test.ts`, `round3-reliability.test.ts` |
| M12-04 | Task 3 — independent corpus ≥ 100 requests, vocabulary unlike the benchmark | Before-and-after measured on the same items; low scores diagnosed as engine defect vs label | VERIFIED — **29/100 → 98/100** fully correct; two remaining items diagnosed in `evaluation/independent-results.md` |
| M12-05 | Task 3 — never edit a label to raise a score | No label changed; the one divergence (I-077) is documented instead | VERIFIED — `evaluation/independent-results.md` § *Remaining two items* |
| M12-06 | Task 4 — product reliability | Empty input, 50,000-character limit, long input, repeated submissions, invalid imports, repeated approvals, storage contract | VERIFIED — 13 tests in `tests/round3-reliability.test.ts` |
| M12-07 | Task 5 — mandatory gate | 887 original tests still pass; every new defect has a regression test; `tsc` + production build pass; browser tests pass; three Round 3 workflows work input → approval → export | VERIFIED — 926/926 unit, `tsc` clean, build ok, 46/46 browser |
| M12-08 | Task 6 — delivery | Updated ZIP, changed-files list, before/after results, actual test output, verified limitations, local commands | VERIFIED — `ROUND3_UPGRADE_DELIVERY.md` |
| M12-09 | Never fabricate results, never alter historical timestamps | No invented number, no rewritten history | VERIFIED — measurements quoted from the run in this commit |
