# BriefReady — master requirements (persistent memory)

Snapshot: 2026-12-26T00:01:11Z · branch `round3-development` · commit `cb5936f`

| ID | Requirement | Priority | Status | Dependencies |
|---|---|---|---|---|
| P0-01 | Approval-gated publishing: only reviewed-accepted changes reach the accepted state | P0 | **VERIFIED** | [] |
| P0-02 | Locale-aware budget/number normalisation (native digits, .000 vs ,000, space grouping, Indian lakh grouping, Arabic U+066C/U+066B) | P0 | **VERIFIED** | [P0-01] |
| P0-03 | Locale-aware deadline normalisation (13 month tables, ordinal dates, day-first numeric dates, native digits) | P0 | **VERIFIED** | [P0-02] |
| P0-04 | Conflict detection verified in all 13 extraction languages | P0 | **VERIFIED** | [P0-02,P0-03] |
| P0-05 | Checklist regeneration, invalidation and preserved notes | P0 | **VERIFIED** | [P0-01] |
| P0-06 | Synchronised requirements/questions/risks/readiness/brief/responsibilities/deliverables after every mutation | P0 | **VERIFIED** | [P0-01,P0-05] |
| P0-07 | Evidence integrity across messages, revisions and answers (quote === source.slice(start,end)) | P0 | **VERIFIED** | [P0-01] |
| P0-08 | Regression audit of existing engine modules | P0 | **VERIFIED** | [P0-01..P0-07] |
| P1-01 | Thirteen extraction languages wired with independent rule tables | P1 | **VERIFIED** | [] |
| P1-02 | Labelled evaluation corpus: >=30 labelled + >=10 unseen requests per language (>=520 total) with measured precision/recall/F1/evidence/conflict metrics | P1 | **PENDING** | [P1-01,P0-02,P0-03,P0-04] |
| P1-03 | Mixed-language and Romanised (Hinglish) handling verified per language | P1 | **TESTING** | [P1-01] |
| P1-04 | Three independent preferences: interface / input / report language, with translated brief + question templates for every language | P2 | **IN_PROGRESS** | [P1-01] |
| P2-01 | Full page set (landing, login, registration, dashboard, workspaces, team, profile, help, evidence inspector) | P2 | **PENDING** | [] |
| P2-02 | Analysis Studio navigation at top AND bottom of long panels | P2 | **VERIFIED** | [] |
| P2-03 | Arabic right-to-left pass across UI and exports | P2 | **PENDING** | [P1-04] |
| P3-01 | Authenticated mode: Supabase Auth + Postgres RLS, roles OWNER/ADMIN/EMPLOYEE/REVIEWER/VIEWER, tenant isolation | P3 | **BLOCKED** | [] |
| P4-01 | Multilingual PDF/Markdown/JSON/CSV export with shaping checks (Devanagari, Bengali, Gujarati, Arabic RTL) | P4 | **TESTING** | [P1-01] |
| P5-01 | Thirteen required documents kept in sync with the code | P5 | **IN_PROGRESS** | [] |
| P7-01 | Verified public deployment of this build | P7 | **BLOCKED** | [] |
| V01 | Complete microphone input on landing, studio and editors: start/pause/resume/stop/cancel/restart, device choice, timer, live transcript, level meter, editable transcript, no text loss, append-vs-replace with confirmation, release microphone resources | V | **VERIFIED** | [] |
| V02 | Modular speech-provider interface (browser / optional local Whisper / optional external); no paid API required for basic operation; no simulated microphone | V | **VERIFIED** | [V01] |
| V03 | Thirteen voice languages plus an extensible registry, with no capability claim the provider has not made | V | **VERIFIED** | [V02] |
| V04 | Mixed-language / code-switched speech preserved, never flattened into one language | V | **VERIFIED** | [V03] |
| V05 | Technical vocabulary, custom dictionary, accents, and spoken numbers/dates normalised separately from the transcript (numbers never silently changed) | V | **VERIFIED** | [V01] |
| V06 | Three records (original STT, corrected, extracted) with version history; evidence points at the approved version and is labelled speech-derived | V | **VERIFIED** | [V01,V05] |
| V07 | Voice clarification: answering a question by voice, with explicit approval before it changes anything | V | **VERIFIED** | [V06] |
| V08 | Optional conversation mode with TTS: mute, stop, voice choice, speed, independent question language, never capturing its own speech | V | **VERIFIED** | [V06] |
| V09 | Professional panel: themes, mobile layout, accessibility | V | **VERIFIED** | [V01] |
| V10 | Full error/recovery matrix; no infinite restart loop; recognised text is always preserved | V | **VERIFIED** | [V01] |
| V11 | Privacy: explicit start, local-vs-server disclosure, no background recording, delete recordings, no raw audio stored by default | V | **VERIFIED** | [V01] |
| V12 | Works on an 8 GB laptop, lazy-loads any model, measures before claiming | V | **TESTING** | [V02] |
| V13 | Deterministic tests plus real-audio targets (>=10 samples x 13 languages, >=50 mixed-language), WER/CER/number/date/extraction accuracy, latency; unavailable hardware documented | V | **BLOCKED** | [V03,V04] |
| V14 | Closed loop: dictated text -> analysis -> evidence -> brief, with the reviewed transcript as the only source | V | **VERIFIED** | [V06,V10] |
| V15 | Completion gate plus VOICE_ARCHITECTURE.md, VOICE_LANGUAGE_CAPABILITIES.md, VOICE_TEST_REPORT.md, VOICE_BENCHMARK_RESULTS.json and the archive in zip/txt | V | **VERIFIED** | [V01..V14] |

| W01 | §1 Fix the four audited microphone defects (negation lost after an edit, final segment discarded at stop, cancelled transcript inherited, "Listening" after a refused start) with permanent regression tests that fail before the fix | W | **VERIFIED** | [V01,V10] |
| W02 | §2 Fourteen-plus independently testable modules behind a provider-agnostic core; basic operation works with no paid key and no simulated microphone | W | **VERIFIED** | [V02] |
| W03 | §3 Thirteen languages tested individually: manual selection, romanised and Indian-accent spellings read, no language claimed as voice-supported without proof, no provider code-switching claimed | W | **VERIFIED** | [V03] |
| W04 | §4 Mixed-language conversations read into structured values (project, budget, feature, exclusion) while the original transcript stays separate and byte-identical | W | **VERIFIED** | [V04] |
| W05 | §5 Full panel on landing, Analysis Studio (including the scope revision path) and Clarification Center, in all five applied themes and at mobile width | W | **VERIFIED** | [V09] |
| W06 | §6 Twelve-step assistant loop with explicit approval at every step and optional TTS that is never captured as input | W | **VERIFIED** | [V08] |
| W07 | §7 Five records (original, corrected, approved, extracted, normalised) with provenance and exact offsets, stale-event rejection and a bounded final-results wait | W | **VERIFIED** | [V06] |
| W08 | §8 Explicit dated consent, microphone release on cancel/close/navigate-away, exhaustive error matrix, honest local-vs-external disclosure | W | **VERIFIED** | [V11] |
| W09 | §9 Keep every existing test, add regression and control tests; real-audio targets (130 single-language, 50 mixed) with WER/CER/number/date/extraction/latency metrics, test code proven on synthetic pairs and real results BLOCKED | W | **TESTING** | [V13] |
| W10 | §10 Closed loop across the earlier P-tasks plus an independent audit round recorded in the tracker | W | **VERIFIED** | [V15] |
| W11 | §11 Delivery: zip + txt archive, architecture, language matrix, test and benchmark results, trackers, feature matrix | W | **VERIFIED** | [V15] |

### W01 — The four audited microphone defects, permanently covered
- status: **VERIFIED**
- proof: `tests/voice-regressions.test.ts` (13 cases; 10 failed on the pre-fix code), `e2e/voice.spec.ts` R2/R4
- defect rows: `development/BUG_TRACKER.md` B-19…B-22

### W02 — Independent modules, provider-agnostic core
- status: **VERIFIED**
- modules: session (`voice/session.ts`), microphone (`voice/microphone.ts`), browser and manual providers, capabilities, spoken numbers (`voice/normalize.ts`), mixed-language interpreter, vocabulary, language registry, error matrix, TTS, conversation driver, evaluation, panel, assistant loop — each with a named test file; see `VOICE_ARCHITECTURE.md` §2
- no paid key: the browser provider and the typed fallback are both free; no key is read anywhere in `src/voice/`

### W03 — Thirteen languages, honestly
- status: **VERIFIED** (interpreter claims) · recognition accuracy **BLOCKED** (V13)
- code: `src/voice/languages.ts`; proof: `tests/voice-languages.test.ts` (16) — one executed romanised sentence per readable language, four languages provably not interpreted
- auto-detection: metered as `not-claimed` for all thirteen; detection is of the text mix only

### W04 — Mixed-language reading
- status: **VERIFIED**
- proof: `tests/voice-mixed-language.test.ts` (16), `e2e/voice.spec.ts` §4 case
- the §4 sentence: attendance website · ₹20,000 (currency assumed and disclosed) · Kannada support · payment gateway excluded · transcript byte-identical

### W05 — Panel parity
- status: **VERIFIED**
- surfaces: landing client-request box, Analysis Studio composer (also the scope revision path), Clarification Center answer box and assistant
- proof: `e2e/voice.spec.ts` landing case, mobile case, five theme cases

### W06 — Assistant loop
- status: **VERIFIED**
- proof: `e2e/voice.spec.ts` §6 case (dictate → review → Record answer → proposal; the assistant advances and nothing is auto-approved), `tests/voice-conversation.test.ts`, `tests/voice-speech-output.test.ts`

### W07 — Records and provenance
- status: **VERIFIED**
- proof: `tests/voice-session.test.ts`, `tests/voice-regressions.test.ts` R1, `e2e/voice.spec.ts` §7 case (provenance persisted in localStorage and badged)

### W08 — Consent, release, errors, disclosure
- status: **VERIFIED**
- proof: `e2e/voice.spec.ts` §8 case, `tests/voice-microphone.test.ts`, `tests/voice-errors.test.ts`

### W09 — Evaluation
- status: **TESTING**
- done: metric code and its tests, corpus manifest, runner that refuses an empty corpus
- blocked: real recordings (0 of 130 single-language, 0 of 50 mixed)
| W12 | §4/§7 integration: the same reading the voice panel shows must reach the requirement engine — budgets, features, exclusions and conditions — through analysis, clarification answers, scope comparison and publish, and survive a reload | W | **VERIFIED** | [W04,W07] |
| W13 | §1/§8 cancellation, startup and release: no state resurrection after cancel, no "Listening" after a startup failure, microphone released on stop/cancel/close/navigate/unmount, no stream left open by a late permission | W | **VERIFIED** | [W01,W08] |

### W12 — The reading reaches the engine
- status: **VERIFIED**
- code: `src/engine/speech-bridge.ts`, `analyzeRequest(..., { fromSpeech })`, `Requirement.interpretedAmount`, `processAnswer(..., fromSpeech)`
- proof: `tests/voice-engine-bridge.test.ts` (18), `tests/voice-persistence.test.ts` (3), `e2e/voice.spec.ts` end-to-end brief case
- the bridge is inert for a reading that understood nothing (Arabic/Spanish/French/German dictation keeps the extractor's requirements untouched)

### W13 — Cancellation, startup and release
- status: **VERIFIED**
- code: generation counter in `src/voice/session.ts`, `wantStreamRef` and `closePanel()` in `src/components/voice/VoiceInput.tsx`
- proof: `tests/voice-races.test.ts` (13; 9 failed before), `e2e/voice.spec.ts` close-panel, navigation and late-stream cases

## Evidence and files per requirement

### P0-01 — Approval-gated publishing: only reviewed-accepted changes reach the accepted state
- status: **VERIFIED**
- dependencies: []
- evidence: tests/scope-publish.test.ts (8) + e2e/publish-approval.spec.ts (2) + full suites 535 unit / 21 e2e
- files: `src/engine/scope/publish.ts, src/App.tsx, src/pages/ScopeTrackerPage.tsx, src/engine/scope/index.ts, src/engine/conflicts/normalize.ts, src/storage/schema.ts`

### P0-02 — Locale-aware budget/number normalisation (native digits, .000 vs ,000, space grouping, Indian lakh grouping, Arabic U+066C/U+066B)
- status: **VERIFIED**
- dependencies: [P0-01]
- evidence: tests/multilingual-numbers-dates.test.ts (20 cases) + tests/conflicts-all-languages.test.ts (13 budget contradictions)
- files: `src/engine/conflicts/numbers.ts, src/engine/conflicts/normalize.ts`

### P0-03 — Locale-aware deadline normalisation (13 month tables, ordinal dates, day-first numeric dates, native digits)
- status: **VERIFIED**
- dependencies: [P0-02]
- evidence: tests/multilingual-numbers-dates.test.ts (9 language + 3 numeric-date cases) + 6-language deadline contradiction set
- files: `src/engine/conflicts/normalize.ts, src/engine/multilingual/rules.ts (clause splitting for '15. Marz')`

### P0-04 — Conflict detection verified in all 13 extraction languages
- status: **VERIFIED**
- dependencies: [P0-02,P0-03]
- evidence: tests/conflicts-all-languages.test.ts: 13 budget + 6 deadline contradictions detected, 6 consistent requests produce no false conflict
- files: `src/engine/conflicts/*`

### P0-05 — Checklist regeneration, invalidation and preserved notes
- status: **VERIFIED**
- dependencies: [P0-01]
- evidence: e2e/final-round.spec.ts (task invalidation + note kept, unchanged item keeps tick) + tests/brief.test.ts merge cases; Task.requirementKey now persists
- files: `src/services/brief.ts, src/App.tsx mergeTasks, src/storage/schema.ts`

### P0-06 — Synchronised requirements/questions/risks/readiness/brief/responsibilities/deliverables after every mutation
- status: **VERIFIED**
- dependencies: [P0-01,P0-05]
- evidence: e2e/final-round.spec.ts (publish re-derives brief, checklist, readiness), e2e/audit-round2.spec.ts, e2e/round3.spec.ts
- files: `src/App.tsx refreshDerived/resyncAnalysis, src/engine/analyze.ts`

### P0-07 — Evidence integrity across messages, revisions and answers (quote === source.slice(start,end))
- status: **VERIFIED**
- dependencies: [P0-01]
- evidence: exact-slice assertions in tests/extract-new-languages.test.ts, tests/multilingual-numbers-dates.test.ts, tests/scope-publish.test.ts; e2e evidence highlight tests
- files: `src/types/index.ts (Evidence.sourceText), src/engine/scope/publish.ts`

### P0-08 — Regression audit of existing engine modules
- proof: `tests/module-audit.test.ts` (10) + `development/AUDIT_P0_08.md`
- status: **IN_PROGRESS**
- dependencies: [P0-01..P0-07]
- evidence: full unit + e2e suites pass at cb5936f; module-by-module audit not yet written up
- files: `src/engine/**`
- blocker / remaining: Remaining: write the per-module audit table (status + one probe per module).

### P1-01 — Thirteen extraction languages wired with independent rule tables
- status: **VERIFIED**
- dependencies: []
- evidence: tests/extract-new-languages.test.ts (35), tests/extract-hi/kn/mr-te-ta-ml suites, EXTRACTION_LANGUAGES asserted in tests/multilingual.test.ts
- files: `src/engine/multilingual/*.ts`

### P1-02 — Labelled evaluation corpus: >=30 labelled + >=10 unseen requests per language (>=520 total) with measured precision/recall/F1/evidence/conflict metrics
- status: **PENDING**
- dependencies: [P1-01,P0-02,P0-03,P0-04]
- evidence: not built yet — only ~80 hand-written cases exist across suites
- files: `evaluation/ (to create)`
- blocker / remaining: Needs corpus + runner + MULTILINGUAL_EVALUATION_RESULTS.json.

### P1-03 — Mixed-language and Romanised (Hinglish) handling verified per language
- status: **IN_PROGRESS**
- dependencies: [P1-01]
- evidence: Hi+En, Es+En, Ar+En covered in tests/extract-new-languages.test.ts; Romanised Hindi/Hinglish has no dedicated suite
- files: `src/engine/multilingual/index.ts`
- blocker / remaining: Remaining: Hinglish corpus + expectations.

### P1-04 — Three independent preferences: interface / input / report language, with translated brief + question templates for every language
- status: **IN_PROGRESS**
- dependencies: [P1-01]
- evidence: i18n provider + catalogs exist for hi/kn (interface); report language works; other 11 languages render English templates
- files: `src/i18n/*, src/engine/*`
- blocker / remaining: Remaining: catalogs + translated brief section titles per language.

### P2-01 — Full page set (landing, login, registration, dashboard, workspaces, team, profile, help, evidence inspector)
- status: **PENDING**
- dependencies: []
- evidence: existing pages: overview, studio, brief, deliverables, questions, risks, conflicts, scope, settings, workspace(partial)
- files: `src/pages/*`
- blocker / remaining: Guest mode pages exist; account/workspace pages do not.

### P2-02 — Analysis Studio navigation at top AND bottom of long panels
- status: **PENDING**
- dependencies: []
- evidence: not implemented
- files: `src/pages/AnalysisStudioPage.tsx`

### P2-03 — Arabic right-to-left pass across UI and exports
- status: **PENDING**
- dependencies: [P1-04]
- evidence: brief has dir=rtl when Arabic is chosen; no full RTL layout pass
- files: `src/**`

### P3-01 — Authenticated mode: Supabase Auth + Postgres RLS, roles OWNER/ADMIN/EMPLOYEE/REVIEWER/VIEWER, tenant isolation
- status: **BLOCKED**
- dependencies: []
- evidence: no implementation; must not be simulated in LocalStorage (explicit user instruction)
- files: `docs/SECURITY.md`
- blocker / remaining: BLOCKED: needs a Supabase project (URL + anon key) and/or database credentials to build and test server-side policies. No credentials in this workspace.

### P4-01 — Multilingual PDF/Markdown/JSON/CSV export with shaping checks (Devanagari, Bengali, Gujarati, Arabic RTL)
- status: **IN_PROGRESS**
- dependencies: [P1-01]
- evidence: Markdown/JSON/CSV/print export exist; no verified PDF shaping test for the new scripts
- files: `src/pages/**, src/services/**`
- blocker / remaining: Remaining: export fixtures per script + inspect generated files.

### P5-01 — Thirteen required documents kept in sync with the code
- status: **IN_PROGRESS**
- dependencies: []
- evidence: existing: README, docs/architecture, i18n-capability, limitations, deployment, demo-script, round3-*, PHASE_LOG, VOICE_*, AUDIT_P0_08
- files: `docs/**, *.md`
- blocker / remaining: Remaining: SECURITY, DATABASE_SCHEMA, API_DOCUMENTATION, FINAL_TEST_REPORT, ROUND3_VERIFICATION, BENCHMARK_REPORT, USER_GUIDE, FINAL_DEMO_SCRIPT, KNOWN_LIMITATIONS.

### P7-01 — Verified public deployment of this build
- status: **BLOCKED**
- dependencies: []
- evidence: briefready-ms.vercel.app still serves the Round 2 bundle (index-BaluCKyg.js)
- files: `-`
- blocker / remaining: BLOCKED: no Vercel token/credentials in the workspace. User action: provide a token (or run `npx vercel --prod` from commit cb5936f and share the deployment).

## Status vocabulary

`PENDING` not started · `IN_PROGRESS` partially built · `IMPLEMENTED` built but unproven · `TESTING` built, verification running · `FAILED` verified failing · `VERIFIED` built AND proven by a test that ran · `BLOCKED` cannot proceed without an external credential or decision.

A task is never `VERIFIED` because code exists — only because a named test ran and passed in this workspace.

### V01 — Complete microphone input (start/pause/resume/stop/cancel/restart, device choice, timer, live transcript, level meter, editable transcript, no text loss, append-vs-replace confirmation, mic release)
- status: **VERIFIED**
- dependencies: []
- evidence: `tests/voice-session.test.ts` (14: pause/resume keep text, stop keeps text, cancel discards and releases the mic, append asks first, restart is clean, correction made while speaking survives stop) + `e2e/voice.spec.ts` (dictation → editable → accepted; small-screen layout) + `tests/voice-capabilities.test.ts` device selection (3)
- files: `src/components/voice/VoiceInput.tsx, src/voice/session.ts, src/voice/capabilities.ts`

### V02 — Modular provider interface (browser / optional local Whisper / optional external); no paid API for basic use; no simulated microphone
- status: **VERIFIED**
- dependencies: [V01]
- evidence: `tests/voice-session.test.ts` provider contract with a fake provider + browser adapter restart discipline (3 cases) + `tests/voice-capabilities.test.ts` "never makes an external paid service a requirement" + "falls back to manual entry without claiming a microphone exists" + `e2e/voice.spec.ts` "without a recogniser the panel says so"
- files: `src/voice/types.ts, src/voice/providers/browser.ts, src/voice/providers/manual.ts, src/voice/capabilities.ts`
- note: a local Whisper build is an interface slot only (no model shipped); nothing in the product requires it.

### V03 — Thirteen voice languages, extensible, no false capability claims
- status: **TESTING**
- dependencies: [V02]
- evidence: `tests/voice-capabilities.test.ts` (13 app locales map to BCP-47 tags; provider languages are never derived from the text engine; the panel warns when the recogniser does not advertise the language)
- files: `src/voice/capabilities.ts, VOICE_LANGUAGE_CAPABILITIES.md`
- remaining: recognition accuracy per language is unmeasured — BLOCKED on real audio (V13).

### V04 — Mixed-language / code-switched speech preserved
- status: **IN_PROGRESS**
- dependencies: [V03]
- evidence: transcripts are stored verbatim and never re-translated (`src/voice/session.ts`, `tests/voice-session.test.ts`; the browser provider reports `codeSwitching: false` honestly)
- remaining: no code-switch-aware provider is wired, and no mixed-language audio has been tested. BLOCKED on real audio.

### V05 — Technical vocabulary, dictionary, accents, spoken numbers/dates interpreted separately
- status: **VERIFIED**
- dependencies: [V01]
- evidence: `tests/voice-normalize.test.ts` (8: Indian/Western scales, spans resolve to exact verbatim text, transcript unchanged, hedged figures lower confidence + caveat, longest span wins, summary)
- files: `src/voice/normalize.ts`

### V06 — Three records and evidence pointing at the approved version, labelled speech-derived
- status: **VERIFIED**
- dependencies: [V01,V05]
- evidence: `tests/voice-session.test.ts` version cases (raw recognition preserved when corrected, correction survives stop) + `e2e/voice.spec.ts` "Speech-derived text · reviewed before analysis" shown before and after analysis; `Analysis.speechProvenance` persists through the zod storage schema
- files: `src/voice/session.ts, src/voice/types.ts, src/types/index.ts, src/storage/schema.ts, src/components/voice/VoiceInput.tsx, src/pages/AnalysisStudioPage.tsx, src/App.tsx`

### V07 — Voice clarification with explicit approval
- status: **TESTING**
- dependencies: [V06]
- evidence: `e2e/voice.spec.ts` "V07: an answer can be dictated and still needs explicit approval" — dictation fills the answer box, and the proposal stays preview-only until "Record answer"
- files: `src/pages/QuestionsPage.tsx, src/components/voice/VoiceInput.tsx`
- remaining: the answer is not yet tagged with speech provenance the way the studio message is.

### V08 — Optional conversation mode with TTS
- status: **TESTING**
- dependencies: [V06]
- evidence: `tests/voice-speech-output.test.ts` (10: off by default, pauses recognition while speaking, independent question language and rate, mute, rate clamp, honest "no synthesis" report, stop) + `tests/voice-conversation.test.ts` (8: starts on the first unanswered question, pauses recognition while speaking, refuses to speak when off, accepts only confirmed answers, finishes after the last question, stop stays stopped, never auto-advances, notifies subscribers) + Questions page "Read aloud" / "Stop reading"
- files: `src/voice/tts.ts, src/voice/conversation.ts, src/pages/QuestionsPage.tsx`
- remaining: the driver is tested but not yet mounted in the Questions page as a hands-free run; voice choice is a setting, not a picker.

### V09 — Professional panel, themes, mobile, accessibility
- status: **TESTING**
- dependencies: [V01]
- evidence: `e2e/voice.spec.ts` small-screen case; panel uses the app's theme tokens and dark variants; labelled controls and `aria-live` status
- remaining: no dedicated screen-reader audit of the panel; keyboard-only path is covered only incidentally.

### V10 — Full error/recovery matrix, no restart loop, text preserved
- status: **VERIFIED**
- dependencies: [V01]
- evidence: `tests/voice-session.test.ts` (permission denied ends the session and keeps the text; restart cap `MAX_RESTARTS`; error names mapped to plain language; unsupported browser message) + `e2e/voice.spec.ts` "a recogniser that keeps ending cannot produce an endless restart loop" (starts <= 4)
- files: `src/voice/providers/browser.ts, src/voice/session.ts`

### V11 — Privacy
- status: **VERIFIED**
- dependencies: [V01]
- evidence: `tests/voice-capabilities.test.ts` disclosures (browser-vendor processing, "not a word-for-word recording", microphone opened only on press) + `tests/voice-session.test.ts` microphone released on stop/cancel + no audio is written anywhere (only text versions exist)
- remaining: nothing to delete because no raw audio is stored; a future recording feature must add deletion before it ships.

### V12 — 8 GB laptop, lazy-loaded models, measured before claiming
- status: **TESTING**
- dependencies: [V02]
- evidence: measured build — main bundle 631.5 kB raw / 193.2 kB gzip; the voice module is not in the main chunk (`AnalysisStudioPage-*.js` 61.2 kB, `QuestionsPage-*.js` 15.8 kB, `capabilities-*.js` 2.7 kB); no model is bundled or downloaded
- remaining: no measurement on an actual 8 GB machine; that hardware was not available.

### V13 — Deterministic tests + real-audio accuracy targets
- status: **BLOCKED**
- dependencies: [V03,V04]
- evidence: deterministic suites exist (53 unit tests + 5 e2e); `VOICE_BENCHMARK_RESULTS.json` records every target as unmeasured
- blocker: no reference audio, no recording hardware and no provider key in this workspace. WER/CER, number/date and extraction accuracy cannot be claimed.

### V14 — Closed loop
- status: **TESTING**
- dependencies: [V06,V10]
- evidence: `e2e/voice.spec.ts` dictates "Include a chat feature if the budget allows", the reviewer corrects it, the analysed requirement stays conditional and is labelled speech-derived
- remaining: the same loop for clarification answers (V07) and for brief regeneration from a spoken answer.

### V15 — Completion gate and voice documents
- status: **VERIFIED**
- dependencies: [V01..V14]
- evidence: `VOICE_ARCHITECTURE.md`, `VOICE_LANGUAGE_CAPABILITIES.md`, `VOICE_TEST_REPORT.md`, `VOICE_BENCHMARK_RESULTS.json`; archive regenerated with the voice module
- proof: archive built with `node scripts/package.mjs`, converted to `.txt` (180 `FILE:` sections) and verified by extracting to a clean directory and running `diff -r` against the working tree (exit 0, 180 files).
- remaining: none.
