# Voice test report

Commit `822557f` · 2026-12-22 · this workspace only.

| suite | command | result |
|---|---|---|
| unit + integration | `npx vitest run` | **731 passed / 0 failed** (45 files) |
| browser | `npx playwright test` | **44 passed / 0 failed** (after `npx vite build`) |
| voice unit only | `npx vitest run tests/voice-*.test.ts` | **165 passed / 0 failed** (13 files) |
| types | `npx tsc --noEmit` | clean |
| build | `npx vite build` | ok |
| evaluation runner | `node scripts/voice-eval.mjs voice-evaluation/corpus.example.json --source real` | exits 1 and writes nothing — corpus empty (by design) |

## Voice test files

| file | tests | proves |
|---|---|---|
| `tests/voice-regressions.test.ts` | 13 | the four audited defects R1–R4 (all 13 failed before their fix) |
| `tests/voice-session.test.ts` | 14 | session lifecycle, versions, pause/resume, restart cap, duration |
| `tests/voice-mixed-language.test.ts` | 16 | §4 reading: project, budget, features, exclusions, conditions, dates, caveats, transcript untouched |
| `tests/voice-microphone.test.ts` | 9 | one release path, permission/no-device mapping, device list, level meter, no-stream guard |
| `tests/voice-vocabulary.test.ts` | 7 | suggestions with exact spans, opt-in apply, custom dictionary |
| `tests/voice-languages.test.ts` | 16 | 13-language matrix integrity, nine romanised sentences read, four unsupported languages left untouched |
| `tests/voice-evaluation.test.ts` | 12 | WER/CER maths, number/date preservation, latency percentiles, coverage gaps, real-vs-simulated labelling |
| `tests/voice-errors.test.ts` | 5 | error matrix exhaustive over all ten codes, text kept, no false retry promise |
| `tests/voice-capabilities.test.ts` | 13 | capability probe: no recording without a recogniser, honest reasons, provider language lists |
| `tests/voice-normalize.test.ts` | 8 | spoken numerals and dates to values, with offsets, transcript untouched |
| `tests/voice-speech-output.test.ts` | 10 | optional read-aloud, question selection, independent language and rate, never captured |
| `tests/voice-conversation.test.ts` | 8 | assistant step sequencing, copied caller questions, mute/stop behaviour |
| `tests/voice-races.test.ts` | 13 | cancel during start/stop/resume, startup failures of every code, release on close (9 failed before the fix) |
| `tests/voice-engine-bridge.test.ts` | 18 | the reading reaching `analyzeRequest`, `processAnswer` and `compareSnapshots`; typed path unchanged; a reading that understood nothing changes nothing |
| `tests/voice-persistence.test.ts` | 3 | schema round-trip of `interpretedAmount`, `excluded` and the full scope-change framing |
| `e2e/voice.spec.ts` | 20 | real browser: dictation → editable → confirmed → analysed; refusal; no restart loop; mobile; V07 approval; R2/R4; §4 code-switching; §5 landing; §6 assistant; §7 provenance; §8 consent and disclosure; five themes |

## What is proven

0. **The analysis agrees with the panel.** A dictated code-switched sentence
   produces ₹20,000 (with the assumed-currency note), Kannada support as a wanted
   feature, and the payment gateway as an exclusion — in the studio, in a
   clarification answer, in a scope comparison and in the brief. Proven end to end
   in the browser, not only in unit tests.
1. **Speech-derived text is preserved and reviewed.** Nothing reaches analysis
   until the reviewer accepts it; correction is versioned; a negation spoken after
   a correction is not lost (R1).
2. **The last words survive Stop.** The provider's final segment arriving after
   `stop()` is kept (R2), bounded by an 800 ms settle window.
3. **Cancel and refusal are honest.** A cancelled session cannot be re-approved,
   and a refused microphone never displays "Listening" (R3, R4).
4. **Mixed-language requests are read without being rewritten.** The §4 sentence
   yields an attendance website, ₹20,000 (currency assumed and disclosed), Kannada
   support, and payment gateway excluded — while the transcript keeps `ಬೇಕು` and
   `nahi chahiye` byte for byte.
5. **Nine languages are read in native script and romanised spelling.** One
   executed sentence per language; four other languages are provably not
   interpreted and their transcripts are kept verbatim.
6. **Provenance survives a reload.** A dictated answer keeps its provider,
   language and transcript version, and is badged speech-derived.
7. **The microphone is released.** Every stream is owned by one controller; release
   is tested on stop, cancel, error, unmount, page hide and visibility change.
8. **Consent is explicit, dated and withdrawable**, and the disclosure states that
   the browser's service performs recognition.
9. **The panel is legible in all five applied themes** and usable at 380 px.

## What is simulated, and must be labelled so

Every recognition event in these suites comes from a scripted provider injected
into the page. That proves the *application's* behaviour — state, ordering,
persistence, approval — and says nothing about how well speech is recognised. No
test in this repository has ever listened to a recording.

The metric code in `src/voice/evaluation.ts` is tested on synthetic pairs and its
summaries are stamped `simulated`. Those are tests of the measurement, not
measurements.

## What is BLOCKED

| item | why | what would unblock it |
|---|---|---|
| WER / CER for 13 languages (130 samples) | no recorded audio in this workspace | record 10 samples per language, hand-transcribe, run `scripts/voice-eval.mjs` |
| mixed-language accuracy (50 samples) | same | record 50 code-switched samples |
| latency (first partial, final segment) | needs a real provider session with timestamps | instrument one real session per browser |
| browser recognition support per language | depends on the user's browser build | run the capability probe on the target browser and record the result |
| 8 GB laptop performance | no such machine here | measure on one, then claim |

Nothing above has been estimated, averaged or inferred. Where a number would be
needed and is not measured, the value is `null` with the reason attached
(`VOICE_BENCHMARK_RESULTS.json`).
