# Test results (actual runs, this workspace)

Last run: 2026-12-26 · commit `0146408` (Round 3 corrective round)

## Commands and outcomes

| command | result |
|---|---|
| `npx tsc --noEmit` | clean (0 errors) |
| `npx vitest run` | **926 passed / 926** (56 files, 0 failed) |
| `npx vitest run tests/voice-*.test.ts` | **165 passed / 165** (13 files, 0 failed) |
| `npx vite build` | ok |
| `npx playwright test` | **46 passed / 46** (0 failed; `e2e/voice.spec.ts` alone 20) |
| `node scripts/voice-eval.mjs voice-evaluation/corpus.example.json --source real` | exit 1, nothing written — corpus empty, by design |

> Run order matters: port 4173 is served by `vite preview` from `dist/`.
> `npx vite build` must run **before** `npx playwright test`, otherwise the
> browser tests exercise a stale bundle.

## Voice module suites (new this round)

| suite | cases | what it proves |
|---|---|---|
| `tests/voice-normalize.test.ts` | 8 | spoken amounts/percentages/dates/durations interpreted additively; transcript byte-identical; caveats on uncertainty |
| `tests/voice-capabilities.test.ts` | 13 | honest capability reporting; provider languages never derived from the text engine; device selection; no recording without a recogniser |
| `tests/voice-session.test.ts` | 14 | start/pause/resume/stop/cancel/restart; text never lost; mic released; correction survives stop; restart cap |
| `tests/voice-speech-output.test.ts` | 10 | spoken questions off by default; recognition paused while speaking; mute/rate/language independent |
| `tests/voice-conversation.test.ts` | 8 | one question at a time; only confirmed answers accepted; stop stays stopped |
| `e2e/voice.spec.ts` | 5 | real browser: dictation → edit → append → analyse; honest unavailable state; no restart loop; 390 px layout; dictated clarification answer still needs approval |

## Suites that carry the P0 evidence

| suite | cases | what it proves |
|---|---|---|
| `tests/scope-publish.test.ts` | 13 | approved-only publishing, held-back rejected/undecided, evidence retention and re-anchoring |
| `tests/revision-regressions.test.ts` | 5 | BUG 1 (evidence across revisions) and BUG 2 (dispositions) each failing before the fix |
| `e2e/publish-approval.spec.ts` | 2 | in the browser: rejected and undecided changes stay out; derived artifacts follow |
| `tests/multilingual-numbers-dates.test.ts` | 20 | native digits, European/French/Indian grouping, decimals, 13-language dates |
| `tests/conflicts-all-languages.test.ts` | 25 | budget + deadline contradictions in 13 languages; consistent requests produce none |
| `tests/romanised.test.ts` | 10 | Hinglish/Tanglish/Tenglish identified as romanised, English rules disclosed, figures still found |
| `tests/module-audit.test.ts` | 10 | one invariant per engine module (P0-08 audit) |
| `e2e/final-round.spec.ts` | 5 | draft isolation, publish re-derivation, tick invalidation, note preservation |
| `e2e/audit-round2.spec.ts` | 6 | scope/conflict/Telugu/ambiguity browser behaviour |
| `e2e/round3.spec.ts` | 3 | conflicts → clarification → approval → scope revision; export/re-import; mobile reachability |

## Not executed (BLOCKED)

| target | reason |
|---|---|
| real-audio recognition accuracy (WER/CER, ≥10 samples × 13 languages, ≥50 mixed-language) | no reference audio, recording hardware or provider key in this workspace |
| recognition latency on an 8 GB laptop | no such machine |
| Supabase RLS with two accounts | no credentials (P3-01) |
| deployed-URL verification | no Vercel token (P7-01) |

Nothing in this repository claims any of the blocked results.

## Voice intelligence round (2026-12-22, commit `9e9a4f3`)

New suites: `voice-microphone.test.ts` (9), `voice-vocabulary.test.ts` (7),
`voice-languages.test.ts` (16), `voice-evaluation.test.ts` (12),
`voice-errors.test.ts` (5). `e2e/voice.spec.ts` grew from 7 to 16 cases: landing
panel, assistant loop, answer provenance, consent/disclosure, and the panel in
five themes.

Defects found by those tests and fixed: B-23…B-27 (`development/BUG_TRACKER.md`) —
clause splitting after an amount, mis-scripted project markers, a language matrix
claiming more than the code did, microphone ownership, and one spec that seeded
the wrong storage key (recorded as a test defect, not an app defect).

**Not measured, and not to be quoted as measured:** recognition accuracy in any
language. Real-audio evaluation needs 130 single-language and 50 mixed recordings;
there are 0. See `VOICE_TEST_REPORT.md` ("What is BLOCKED").

## Integration and race round (2026-12-22, commit `822557f`)

Reported: the voice reading was right and the analysis was wrong for the same
words. Fixed and covered by `tests/voice-engine-bridge.test.ts` (18 cases through
`analyzeRequest`, `processAnswer` and `compareSnapshots`), `tests/voice-persistence.test.ts`
(3 schema round-trip cases) and an end-to-end browser case that dictates the
sentence, analyses it, and reads the brief.

Reported: cancellation and startup races. Fixed by a generation counter
(`tests/voice-races.test.ts`, 13 cases, 9 failed before) and by the panel cancelling
and releasing on close and on a late permission (`e2e/voice.spec.ts`, three
browser cases that failed before).

Found while fixing those: a dictated answer was rejected for stating "no positive
figure", a false high-severity contradiction was raised against the client's own
exclusion, the proposal summary called an exclusion a requirement, and a saved
scope change lost every disposition flag so publishing could promote an exclusion
(B-34, B-35).

## Final completion round — measured at `3436d2a` (2026-12-22)

| Suite | Command | Result |
|-------|---------|--------|
| Unit + integration | `npx vitest run` | **798 passed / 798**, 50 files |
| Voice only | `npx vitest run tests/voice-*.test.ts` | **165 passed / 165**, 15 files |
| Browser | `npx playwright test` after `npx vite build` | **46 passed / 46** |
| Types | `npx tsc --noEmit` | clean |
| Build | `npx vite build` | ok — 24 chunks, 864 kB JS, 232 kB gzip |
| Multilingual corpus | `npx vitest run tests/multilingual-eval-520.test.ts` | 12 passed; writes `evaluation/results.json` |

Growth: 731 → 798 unit tests (+67), 44 → 46 browser tests (+2). No test was
deleted, skipped or loosened; one stale expectation in `tests/multilingual.test.ts`
(French falling back to English) was updated to assert the new, stricter
requirement that French is actually translated.

New in this round: `i18n-coverage` (17), `i18n-format` (16),
`i18n-direction-and-settings` (11), `multilingual-eval-520` (12),
`extraction-imperative` (11).

Red → green evidence for the four fixes this round: removing the `dir`/`lang`
wiring fails 5 unit tests; removing the imperative extraction rule fails 8 of 11;
the B-39 commercial-tail case fails without the guard; the Arabic RTL and
three-preference browser cases are new coverage of behaviour that previously did
not exist.

Still not measurable here: real-audio speech accuracy, 8 GB Windows performance,
and any deployed URL.

## Round 3 corrective round — measured at `0146408` (2026-12-26)

Independent testing of the previous build reported 130/195 exclusions and
690/1014 feature markers. The corrective round reproduced both, fixed both, and
re-measured. No new feature was added; four defects and one build warning were
fixed, and the evaluation methodology was corrected to measure what the claims
say.

| Suite | Command | Result |
|-------|---------|--------|
| Unit + integration | `npx vitest run` | **926 passed / 926**, 56 files |
| Voice only | `npx vitest run tests/voice-*.test.ts` | **165 passed / 165**, 15 files |
| Browser | `npx playwright test` after `npx vite build` | **46 passed / 46** |
| Types | `npx tsc --noEmit` | clean |
| Build | `npm run build` | ok — 21 chunks, 892 kB JS raw, no circular-chunk warning |
| Multilingual corpus | `npx vitest run tests/multilingual-eval-520.test.ts` | 12 passed; rewrites `evaluation/results.{md,json}` |

Growth: 798 → 926 unit tests (+128, all new coverage; none deleted, skipped or
loosened). The 798 previous tests all still pass, including the two that assert an
excluded Hindi/Kannada clause keeps its feature category — that expectation was
kept, and the fix was made in the negation tables instead of by rewriting the
contract.

### What was broken, and the red → green evidence

| Defect | Before | After | Guard that fails without the fix |
|---|---|---|---|
| Imperative exclusions in hi/te/ml/mr/gu ("शामिल न करें", "చేర్చకండి", "ഉൾപ്പെടുത്തരുത്", "समाविष्ट करू नका", "સામેલ ન કરો") were emitted as *approved* commercial requirements | 130/195 (66.7%) | **195/195** | `tests/round3-exclusion-boundaries.test.ts` — 8 languages, excluded entity must be named and must not appear unmarked |
| Blog / contact-form / slot / profile nouns missing from all 13 `objects` tables; no imperative "add" verb; include-list head dropped | 720/1014 (this harness) · 690/1014 (reported) | **1014/1014** | `tests/round3-multilingual-recall.test.ts` — per-language, every marker must reach a requirement |
| Negation matched *inside* ordinary words (bn `না` in `নাম`, gu `ના` in `નામ`, es `no ` in `teléfono`, ar `دون` in `مدونة`, mr `बंद`) — requested features read as exclusions | 9 requests in 5 languages | **0** | same file — "a requested feature is not mistaken for an exclusion", 6 languages |
| HTML/PDF export printed a ruling-out as a plain requirement | no marking | class + tag + meta token | same file — HTML item must carry `class="excluded"` |
| `Circular chunk: language -> engine -> language` in the production build | warning | gone | `vite.config.ts`: `i18n/coverage.ts` moved into the `engine` chunk |

### Evaluation methodology, corrected (was measuring the wrong thing)

- **Exclusions are now entity-level.** A request counts only when the excluded
  clause *names* the thing the client ruled out. The old metric counted the
  existence of any excluded requirement — which is why the previous report showed
  88.3% while independent testing found 66.7%: both were "right" about different
  questions. The new figure is 100.0%.
- **Leaks** (required capability marked excluded; excluded wording reaching an
  unmarked feature) and **fabricated requirements** (quoting text not in the
  request) are counted separately and are 0.
- **Evidence offsets** are now exact: the recorded span must slice the request
  into exactly its quote. 100.0%.
- Two gold labels that were typos (Tamil `சுயவிவரம்`, Arabic `المواعيد` — not
  substrings of their own fragments) were corrected before measuring. Disclosed in
  `MULTILINGUAL_EVALUATION_REPORT.md`.

### Commitments re-verified end to end

`tests/round3-commitments.test.ts` (9 cases) walks the three Round 3 paths:

1. **Requirement Conflict Intelligence** — two contradictory budgets produce one
   `budget`/`high`/`confirmed` conflict whose sides quote the request, and
   `applyConflictResolution` yields a resolvable analysis.
2. **Scope Change Tracker** — a follow-up message yields added / modified /
   unchanged counts, both sides of every change as text, and snapshots that are
   frozen at creation.
3. **Interactive Clarification Engine** — a thin request yields 9 questions at
   readiness 16/100; an answer is turned into a *pending proposal*, never applied
   silently; approval is refused for an unknown proposal.

### Microphone and export verification (unchanged claims)

The 165 voice tests and the voice suite in `e2e/voice.spec.ts` (panel, consent,
dictation → edit → analyse, panel close releasing the microphone, 390 px layout)
pass. Export re-verified for all thirteen languages, and the HTML export now marks
excluded items. **No real-audio accuracy figure is claimed anywhere in this
report**: there are still zero recordings and no provider key, so WER/CER is
BLOCKED, not estimated.

### Still BLOCKED, unchanged

| target | reason |
|---|---|
| real-audio recognition accuracy (WER/CER) | no reference audio, no recording hardware, no provider key |
| recognition latency on an 8 GB machine | no such machine |
| Supabase RLS with two accounts | no credentials |
| deployed-URL verification | no Vercel token |

Nothing in this repository claims any of these results.
