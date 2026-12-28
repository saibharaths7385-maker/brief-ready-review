# Development log — autonomous loop

## Session 1 (2026-12-26T00:01:25Z) — commit chain `3d3ae4e` → `fb4aff2` → `40be2c4` → `818b13e` → `d822181` → `cb5936f`

### 1. Multilingual expansion (P1-01) — `3d3ae4e`
Six new extraction languages (bn, gu, ar, es, fr, de) with their own rule
tables, native-digit normalisation, rebuilt Latin-language detection, honest
capability matrix (verified vs initial coverage). 35 new cases.

### 2. P0.3 conflict reliability — `fb4aff2`
`applyConflictResolution` reports `outcome` + `needsManualReview`; the app no
longer marks a conflict resolved when it could not identify the statement.

### 3. Deliverables note editor — `40be2c4`
`window.prompt` removed.

### 4. Documentation — `818b13e`
Capability matrix + phase log.

### 5. P0-02 / P0-03 / P0-04 — `d822181`
Locale-aware figures (`engine/conflicts/numbers.ts`) and dates for all 13
languages; clause splitting keeps ordinal dates intact; conflicts verified
per language (25 cases). 527 tests.

### 6. P0-01 — `cb5936f`
Approval-gated publishing (`engine/scope/publish.ts`), explicit bulk approval,
evidence retention (`Evidence.sourceText`), and three comparator defects found
while proving it (page-count entity collision, weak requirement identity,
omit+rewrite not recognised as a modification). Also persisted
`Task.requirementKey`, which the checklist merge needs in the browser.

Verification after each commit was run, not assumed:
`tsc` clean · `vitest` 535/535 · `vite build` ok · `playwright` 21/21.

### Defects found by the loop itself (see BUG_TRACKER.md)
B-01 … B-13. Six of them (B-03 … B-07, B-10) were discovered only because the
browser tests were re-run against the new behaviour rather than trusting the
unit tests alone.

### Blocked
- P3-01 authenticated mode: needs Supabase credentials; must not be faked in
  LocalStorage.
- P7-01 deployment: needs a Vercel token; the live URL still serves Round 2.

## 2026-12-26 — voice module (V01–V15) and two externally reported defects

**Defects first (as reported):**
1. `anchorEvidence` re-pointed a carried quotation at the newest message without
   checking the sentence existed there, so evidence offsets were corrupted after
   the second publish. Fixed with ordered anchoring (current message → proven
   earlier source → relocate → pin source text → leave alone) and proven by
   `tests/revision-regressions.test.ts`.
2. Conditional requirements became mandatory after publishing because the change
   record had no disposition and `applyAcceptedChange` rebuilt requirements with
   `optional/conditional/... = false`. Fixed across `ScopeChangeValue`,
   `dispositionOf()`, `apply.ts` and a publish-time reconciliation, proven by the
   same suite (5 cases, each failing before the fix).

**Voice module:** built `src/voice/` (types, capabilities, providers, session,
normalize, tts, conversation) and `src/components/voice/VoiceInput.tsx`; wired
the panel into the Analysis Studio with `SpeechProvenance`, added the dictated
answer path on the Questions page and optional read-aloud.

Traps found while wiring the browser adapter:
- Chromium exposes both `SpeechRecognition` and `webkitSpeechRecognition`;
  replacing only the webkit alias in a test leaves the real recogniser running.
  The e2e fakes replace both.
- The panel must require a *recogniser* before offering the microphone;
  `MediaRecorder` alone produced a button that could record audio nobody could
  read (B-16).
- Versions created only at stop meant a correction typed mid-recording was
  discarded (B-17). Versions are now created on first edit and edited versions
  are never overwritten.
- A recogniser that ends immediately could emit `onend` twice and restart past
  the cap (B-18). An `ended` guard plus `MAX_RESTARTS` bounds it.

Commands run: `npx tsc --noEmit` (clean) → `npx vitest run` (593/593, 32 files)
→ `npx vite build` (ok) → `npx playwright test` (26/26).

## 2026-12-22 — voice intelligence round (W01–W11)

- §1 confirmed the four audited microphone fixes with `tests/voice-regressions.test.ts` (13).
- §2 split the module into sixteen testable units; added `voice/microphone.ts` and
  `voice/vocabulary.ts`, and moved every stream into the controller (B-26).
- §3 added `voice/languages.ts` (13-row claim sheet) and `tests/voice-languages.test.ts`,
  which found three real defects (B-23, B-24, B-25) and forced romanised markers for
  eight Indian languages.
- §4 kept the mixed-language interpreter; added its browser case.
- §5 mounted the panel on the landing page and in the assistant; five theme cases.
- §6 built the assistant loop on the Questions page: read aloud, dictate, review,
  record (approval), advance — nothing auto-approved.
- §7 attached `SpeechProvenance` to answers and persisted it in the zod schema.
- §8 added dated consent with withdrawal, the audio-source disclosure, the
  exhaustive error matrix (`voice/errors.ts`), and release on pagehide/visibility.
- §9 built `voice/evaluation.ts`, its tests, the corpus manifest and the runner that
  refuses an empty corpus. Real audio remains BLOCKED (0/130, 0/50).
- §10/§11 updated every tracker and the three voice documents; repackaged.

Result: unit 697/697 (42 files), browser 40/40, types clean, build ok.

## 2026-12-22 — integration and race round (W12–W13), from the reported review

- Reproduced the reported split: the panel read the specification sentence while
  `analyzeRequest` produced no budget, a "ಬೇಕು" feature and a wanted payment
  gateway. Built `src/engine/speech-bridge.ts` and gated it on `fromSpeech`.
- `Requirement.interpretedAmount` added, persisted, rendered in the studio and in
  the brief; the brief now labels exclusions and states assumed currency.
- Chased the same class of defect into clarification answers (validator counted
  digits only; false contradiction from a whole-request objective; summary wording
  called an exclusion a requirement) and into scope publishing (the persisted
  change shape dropped every disposition flag, and a reworded budget lost its
  amount).
- Closed the cancellation races with a generation counter, widened startup-failure
  handling to every error before recognition is confirmed, and made closing or
  leaving the panel cancel the session and release the microphone.
- Guarded the bridge so a reading that understood nothing leaves the extractor's
  requirements untouched (Arabic/Spanish/French/German dictation).
- Result: unit 731/731 (45 files), browser 44/44, types clean, build ok.

## Session (2026-12-22) — final completion round, commits `7f7303e` → `3436d2a`

### 1. Thirteen-language interface — `7f7303e`
37 core shell strings authored for all 13 locales (Arabic RTL included), merged
under each catalog; measured coverage module; locale formatting; **B-37** (the
`html[dir='rtl']` rule had never matched anything); third language preference
with migration; native script font stacks.

### 2. 520-request evaluation and the defects it found — `3436d2a`
Hand-authored per-language fragments → 30 labelled + 10 held-out requests per
language; metrics harness writes `evaluation/results.json`. The corpus exposed
**B-38** (English dropped imperative feature clauses: recall 64.0% → 80.8%, scope
capture 0% → 56%) and **B-39** (a commercial tail read as a feature). Bundle split
into cacheable chunks; five new reports written.

## Session (2026-12-26) — Round 3 corrective round, commit `0146408`

Scope, in the user's words: fix the two measured multilingual defects, correct the
evaluation methodology, remove the build warning, re-verify the three Round 3
commitments, verify microphone workflows and exports, run everything. No new
features, no redesign, tests only added.

### 1. Reproduce before touching anything
A temporary harness measured the existing build against the 520-request corpus:
**130/195 exclusions (66.7%)** and **720/1014 feature markers (71.0%)**. The
exclusion figure matched the independent report exactly; the feature figure did
not (690 reported), and the difference is documented rather than smoothed over.

### 2. Exclusions — the ordering defect (B-40)
`classifyClause()` checks `rules.negation` first, but the hi/te/ml/mr/gu tables
listed only declarative negations. Imperative exclusions therefore fell through to
`paymentWords` and were emitted as approved commercial requirements. Added the
imperative families; **195/195**.

### 3. Negation matched inside words (B-41)
Found while fixing the above: bn `না` in `নাম`, gu `ના` in `નામ`, es `no ` in
`teléfono`, ar `دون` in `مدونة`, mr `बंद`. A requested feature was being filed as
an exclusion — the worst error class in the product. Whole-word anchoring in all
five; 9 wrong requests → 0.

### 4. Required-feature extraction (B-42)
Blog / contact form / profile / slot nouns added to every `objects` table; an
`addVerb` (imperative "add") added per locale and checked before the audience rule;
an imperative request with no recognised object kept as a feature instead of
becoming the project objective; the head of an include list kept alongside its
items. **1014/1014**.

### 5. Evaluation methodology (B-43)
Exclusions are now entity-level; new counters for exclusion leaks, negation leaks,
fabricated requirements and exact evidence offsets. The old 88.3% and the reported
66.7% were answers to different questions — the metric was the defect.

### 6. Exports and build (B-44, B-45)
The HTML/PDF export now marks excluded items (class, tag, meta token). The
`language → engine → language` circular chunk was removed by grouping
`i18n/coverage.ts` with the engine it describes.

### 7. Re-verification
`tests/round3-commitments.test.ts` walks conflict → resolution, snapshot →
comparison, question → proposal → approval gate. Voice suites 165/165 and the
browser voice cases still pass; no audio result is claimed anywhere.

- Result: unit **926/926** (56 files), voice-only **165/165**, browser **46/46**,
  `tsc` clean, `npm run build` ok with no warning.

### 8. Targeted upgrade pass (Task 1–6)
Extraction, classification, conflict scope and version comparison were corrected
against a new 100-request independent corpus (`evaluation/independent-corpus.ts`),
never against the shipped 520-request benchmark. Money scopes are now decided by
the cue nearest the figure inside its own clause; two statements of one fact can
finally disagree; two dates in one sentence are both recorded; capacities and
month-year launch statements are extracted; the month "May" is no longer read as
a modal. Version comparison merges a fixed entity stated twice, so a real budget
change is applied instead of collapsing into `needs-review`.

- Independent corpus: **29/100 → 98/100** fully correct; false confirmations 0,
  fabricated 0 (before and after).
- Shipped 520-request benchmark: quality metrics identical (budget F1 87.3,
  conflict F1 93.8, evidence 100, fabricated 0); `averageRequirements` 5.03 → 5.78.
- Result: unit **926/926** (56 files: 887 original + 24 regressions + 13
  reliability + 2 independent), browser **46/46**, `tsc` clean, build ok.
