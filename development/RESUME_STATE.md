# RESUME STATE — read this first

**Updated** 2026-12-26 · **Commit** `0146408` (Round 3 corrective round on top of the final completion round)
**Green at this commit** `npx tsc --noEmit` clean · `npx vitest run` **926/926** (56 files) · voice-only **165/165** · `npx playwright test` **46/46** · `npm run build` ok, no circular-chunk warning

## Round 3 corrective round — read this second

Independent testing reported 130/195 exclusions and 690/1014 feature markers. Both
reproduced and both fixed: **195/195** and **1014/1014**, with the evaluation
methodology corrected to entity level (`MULTILINGUAL_EVALUATION_REPORT.md`), the
HTML export now marking excluded items, and the `language → engine` circular chunk
removed. New regression guards: `tests/round3-multilingual-recall.test.ts` (44),
`tests/round3-exclusion-boundaries.test.ts` (36),
`tests/round3-commitments.test.ts` (9). Nothing was redesigned and no test was
weakened; the two tests that assert an excluded Hindi/Kannada clause keeps its
feature category still pass unchanged.

## Final completion round — where to look

- `FINAL_TASK_TRACKER.md` — every module-1…10 task, its acceptance criterion and
  its measured status. Read this before touching anything.
- `MULTILINGUAL_EVALUATION_REPORT.md` + `evaluation/results.json` — the 520-request
  corpus and its measured precision/recall/F1, evidence, conflict and scope
  numbers: feature recall, entity-level exclusion, leaks, fabrication and exact
  evidence offsets at their best values in all 13 languages; the remaining weak
  spots (kn/ar conflict precision 53.8%, budget precision 77.4% from unlabelled
  second figures) are published, not hidden.
- `SECURITY_REPORT.md` — local-storage inventory, no-secrets audit, and the
  explicitly BLOCKED workspace/tenant-isolation item.
- `DEPLOYMENT_GUIDE.md` — static build, free-hosting steps, bundle sizes, and the
  RLS/authz plan for the day credentials exist.
- `VOICE_ACCURACY_REPORT.md` — what is measured (798/165/46 deterministic cases)
  and what is not (any recognition accuracy: 0 recordings).

Language reality at this commit (computed by `src/i18n/coverage.ts`): 13 locales
listed, 2 with a complete interface (en, hi), 13 with the 37-string core shell,
13 with extraction tables, 9 read by the voice interpreter.

Read in this order: `VOICE_ARCHITECTURE.md` → `VOICE_LANGUAGE_CAPABILITIES.md` →
`VOICE_TEST_REPORT.md` → `VOICE_BENCHMARK_RESULTS.json` → this file.

## Voice module (permanent, added by the second master prompt)

The multilingual voice intelligence module V01–V15 lives beside the P-task list;
it never replaces it. Read `VOICE_ARCHITECTURE.md` first, then
`VOICE_LANGUAGE_CAPABILITIES.md`, `VOICE_TEST_REPORT.md`,
`VOICE_BENCHMARK_RESULTS.json`.

- Code: `src/voice/{types,session,microphone,capabilities,normalize,mixed-language,vocabulary,languages,errors,tts,conversation,evaluation,index}.ts`,
  `src/voice/providers/{browser,manual}.ts`, `src/components/voice/VoiceInput.tsx`;
  wired into the landing client-request box, the Analysis Studio (also the scope
  revision path) and the Clarification Center (answer box + Voice assistant).
- VERIFIED by executed tests: V01–V11, V14, V15 (V13 remains BLOCKED on audio).
- Round W01–W11: microphone defects B-19…B-22 fixed with 13 regression tests;
  16 modules; 13-language matrix with 9 languages proven readable; mixed-language
  interpretation; assistant loop; provenance on answers; consent + disclosure +
  exhaustive error matrix; evaluation harness (metric code tested, real results
  BLOCKED).
- W12 integration: `src/engine/speech-bridge.ts` makes the *analysis* read what the
  panel reads — budget with `interpretedAmount`, features, exclusions, conditions —
  and the same bridge serves clarification answers and scope comparisons. Proven
  end to end in `e2e/voice.spec.ts` (dictate → analyse → brief) and by
  `tests/voice-engine-bridge.test.ts` + `tests/voice-persistence.test.ts`.
- W13 races: generation counter in `VoiceSession` (cancel can no longer resurrect
  `listening` or `stopped`), any error before recognition counts as a startup
  failure, and the panel cancels + releases on close, unmount and a late
  permission (`tests/voice-races.test.ts`, three browser cases).
- BLOCKED: V13 real audio (0/130 single, 0/50 mixed), V12 hardware, P3-01 Supabase,
  P7-01 deployment. Never estimate these.
- Translations: 3 of 13 interface locales have catalogs (en, hi, kn); the other ten
  fall back to English strings — P1-04 stays IN_PROGRESS, and no document claims
  otherwise.

## Where the work stands

VERIFIED (built and proven by tests that ran):
P0-01 approved-only publishing · P0-02 number/currency normalisation ·
P0-03 deadline normalisation · P0-04 conflicts in 13 languages ·
P0-05 checklist invalidation + notes · P0-06 derived-state sync ·
P0-07 evidence integrity · P1-01 thirteen extraction languages.

IN PROGRESS: P0-08 module audit · P1-03 Romanised/Hinglish · P1-04 language
preferences & report catalogs · P4-01 export shaping · P5-01 documents.

PENDING: P1-02 evaluation corpus (>=520) · P2-01 full page set · P2-02 studio
bottom navigation · P2-03 Arabic RTL pass.

BLOCKED (external): P3-01 authenticated mode (Supabase credentials) ·
P7-01 deployment (Vercel token).

## Exact next action

1. `cd BriefReady && git status` — expect a clean tree at `cb5936f`.
2. `npx tsc --noEmit && npx vitest run` — expect 619/619. **Then** `npx vite build`
   **before** `npx playwright test` (port 4173 serves `dist/`; an unbuilt bundle
   makes the browser tests lie).
3. Remaining P-work: **P1-02** corpus, **P4-01** export shaping, **P1-04** catalogs, **P2-01** shells, **P5-01** documents. Start with **P1-02**: create `evaluation/corpus/<lang>.ts` for all 13 languages
   (30 labelled + 10 unseen each, >=520 total), plus `evaluation/run.ts` that
   writes `MULTILINGUAL_EVALUATION_RESULTS.json` with per-language precision,
   recall, F1, evidence-integrity rate, budget/date accuracy, conflict
   precision/recall, false-positive/negative rates and timings.
4. Then P0-08 (module audit), P1-03 (Hinglish), P4-01 (export shaping),
   P2-02 (studio nav), P5-01 (documents).

## Voice module — exact next action

0a. `npx vitest run tests/voice-*.test.ts && npx playwright test e2e/voice.spec.ts`
    (build first) — expect 53 unit + 5 e2e, all green.
0b. **V07 done for the answer path**; next attach `SpeechProvenance` to recorded answers so the brief can label them.
0c. Then **V08** conversation mode, **V14** answer loop, **V09** a11y audit.
0d. **V13 stays BLOCKED** until real audio exists; never estimate WER.

## Do not repeat

- Do not rebuild the project; continue from this commit.
- Do not restore the old expectations in `tests/brief.test.ts`
  ("mergeTasks keeps old wording") or the old "Publish revision" flow — both
  encoded defects that are now fixed.
- Do not claim a language is fully supported, a metric achieved, or a
  deployment live without the test/URL in this workspace.

## Archive (V15)

`BriefReady-FINAL-Complete.zip` (183 files) and `.txt` (183 `FILE:` sections) are
regenerated from the clean tree with `node scripts/package.mjs` and verified by
extracting into a fresh directory and running `diff -r` against the working tree
(exit 0). Any later edit re-opens that verification — rerun both steps.
