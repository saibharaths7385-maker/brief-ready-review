# Voice architecture

BriefReady turns multilingual conversations into verified requirements. The voice
module is the front door for that: it captures speech, keeps the words the client
actually used, and only lets a reviewed version of those words reach the analysis.

Written for this build. No third-party interface, wording or code was copied, and
no paid speech service is required for any path described here.

## 1. The promise, in one paragraph

A reviewer opens a panel, gives a dated consent acknowledgement, picks a language
and a microphone, and speaks. The browser's own recogniser produces words; this
application never uploads or stores audio. Those words become a transcript with a
version history: the original recognition, any correction the reviewer makes, and
what was finally approved are all kept and all addressable by exact offset. The
approved text — never the raw recognition — is what analysis reads. Numbers,
currencies and dates are interpreted *beside* the transcript, so "twenty thousand"
stays "twenty thousand" in the text while ₹20,000 appears in the reading.

## 2. Modules

Each module is independently testable and has a named test file. Nothing here
depends on a vendor SDK.

| # | module | file | responsibility | proof |
|---|---|---|---|---|
| 1 | Types and records | `src/voice/types.ts` | status union (incl. `stopping`), `TranscriptVersion`, `SpeechProvenance`, `VoiceError` codes | `tests/voice-session.test.ts` |
| 2 | Session / state machine | `src/voice/session.ts` | start, pause, resume, stop (bounded settle), cancel, restart, duration, versions, approve, post-edit tail, stale-event rejection | `tests/voice-regressions.test.ts`, `tests/voice-session.test.ts` |
| 3 | Microphone controller and audio capture | `src/voice/microphone.ts` | owns every stream, device enumeration, permission mapping, level meter, single release path | `tests/voice-microphone.test.ts` |
| 4 | Provider adapter (browser) | `src/voice/providers/browser.ts` | wraps Web Speech API; reports refusal honestly; restart cap; never fakes a result | `tests/voice-capabilities.test.ts`, `e2e/voice.spec.ts` |
| 5 | Provider adapter (manual) | `src/voice/providers/manual.ts` | the typed fallback as a first-class provider | `tests/voice-capabilities.test.ts` |
| 6 | Capability detection | `src/voice/capabilities.ts` | what this browser can do, and what it may not claim | `tests/voice-capabilities.test.ts` |
| 7 | Spoken numbers and dates | `src/voice/normalize.ts` | spoken numerals → values with offsets, never rewriting the transcript | `tests/voice-normalize.test.ts` |
| 8 | Mixed-language interpreter | `src/voice/mixed-language.ts` | project, budget, features, exclusions, conditions, dates, language mix, caveats | `tests/voice-mixed-language.test.ts`, `tests/voice-languages.test.ts` |
| 9 | Technical vocabulary | `src/voice/vocabulary.ts` | built-in dictionary, custom dictionary, suggestions with exact spans, apply-only-if-chosen | `tests/voice-vocabulary.test.ts` |
| 10 | Language registry | `src/voice/languages.ts` | the 13-language claim sheet and the honest disclosure string | `tests/voice-languages.test.ts` |
| 11 | Error matrix | `src/voice/errors.ts` | one row per failure: title, next step, text kept | `tests/voice-errors.test.ts` |
| 12 | Spoken output (TTS) | `src/voice/tts.ts` | optional read-aloud, question selection, never captured as input | `tests/voice-speech-output.test.ts` |
| 13 | Conversation driver | `src/voice/conversation.ts` | step sequencing for the assistant, copied caller questions | `tests/voice-conversation.test.ts` |
| 14 | Evaluation | `src/voice/evaluation.ts` | WER, CER, number/date preservation, latency, corpus coverage, real vs simulated labels | `tests/voice-evaluation.test.ts` |
| 15 | Panel | `src/components/voice/VoiceInput.tsx` | the interface: consent, language, device, meter, transcript, versions, reading card, suggestions, errors; cancels and releases on close | `e2e/voice.spec.ts` |
| 15a | Speech → requirement bridge | `src/engine/speech-bridge.ts` | turns the reading into requirements the engine can publish: exclusions as `excluded` constraints, budgets with `interpretedAmount`, features, conditions, objective | `tests/voice-engine-bridge.test.ts` (18), `e2e/voice.spec.ts` end-to-end brief |
| 16 | Assistant loop | `src/pages/QuestionsPage.tsx` (`Voice assistant`) | one question at a time, read aloud, dictate, record (approval), advance | `e2e/voice.spec.ts` §6 |

`src/voice/index.ts` is the only import surface used by the rest of the app.

## 3. Session state machine

```
idle ──start()──▶ requesting-permission ──accepted──▶ listening ⇄ paused
                        │                                  │
                        │ refused                          │ stop()
                        ▼                                  ▼
                      error ───────────────────────────▶ stopping
                        ▲                                  │
                        └──── startup failure ─────────────┤
                                                           ▼
                                                    stopped (versions frozen)
   cancel() from any active state → idle, versions discarded
```

Rules that are enforced by tests, not by convention:

- **`stopping` exists** because the provider's last final segment arrives *after*
  `stop()` is called. The session waits for the provider's `end` **or**
  `settleTimeoutMs` (800 ms default), whichever comes first, and appends any final
  that arrives in that window. Losing the last sentence is how a negation
  disappears.
- **A refusal never shows "Listening".** `start()` returns acceptance; a startup
  failure code moves straight to `error`.
- **`cancel()` clears versions**, not just text — otherwise the next recording
  could inherit or re-approve the previous one.
- **Stale events are ignored**: results arriving while `idle`, `error` or after
  cancel are dropped.
- **Nothing is overwritten**: an edited version is never replaced by raw
  recognition at stop; later finals are appended to the approved text and kept as
  `postEditRecognition`, and a fresh correction folds that tail in.

## 3a. The reading is not a preview — it is the analysis

`analyzeRequest` takes `{ fromSpeech: true }` when the message came from a reviewed
dictation (the studio passes exactly that, from the transcript's provenance). On
that path `src/engine/speech-bridge.ts` re-reads each clause with the interpreter:

1. an exclusion's clause wins — requirements read from it are removed and one
   `excluded` constraint replaces them, quoting the clause;
2. an entry that is only a language marker ("ಬೇಕು") is not a requirement;
3. a requirement that quotes the entire request is a failed match, not a request;
4. a spoken budget becomes a budget requirement with `interpretedAmount`
   (`₹20,000`, `assumed: true`) and its wording untouched; anything else read from
   the same clause is dropped so the amount is not also a "feature";
5. wanted features and stated conditions are added or attached;
6. the objective is the project the client named.

The same gate serves clarification answers (`processAnswer(..., fromSpeech)`) and
therefore the proposals and the brief that follow them. A reading that understood
nothing — Arabic, Spanish, French or German dictation — returns the extractor's
requirements untouched.

Typed requests do not take this path: their extraction is byte-for-byte what it
was. That is deliberate and tested.

## 3b. Cancellation, startup and release

`start()`, `resume()` and `stop()` are asynchronous, so a cancel can land while a
provider call is in flight. `VoiceSession` keeps a generation counter: each call
captures it, and publishes nothing once a cancel has moved it on. Consequences a
reviewer sees:

- cancel while starting → the panel stays idle, even if the provider accepts later;
- cancel while finalising → never flips to "Stopped";
- any error before recognition is confirmed (network, vendor, unknown, not-allowed)
  ends the session instead of continuing into "Listening";
- closing the panel cancels the session and releases the microphone, and a
  microphone that answers *after* the panel closed is released rather than held.

## 4. Records and provenance (§7)

| record | where | immutable? |
|---|---|---|
| original recognition | `TranscriptVersion` with `edited: false` | yes — every later edit creates a new version |
| corrected transcript | `TranscriptVersion` with `edited: true` | yes |
| approved transcript | `session.approvedText()` → analysis message + evidence offsets | yes |
| extracted requirements | `Requirement` records with `start`/`end` into the approved text | yes — evidence re-slices to the words |
| normalised values | `Requirement.interpretedAmount`, `SpeechValue` (amounts, dates) | derived, labelled, never substituted into the text; carried through scope changes and publishing |

`SpeechProvenance` (`provider`, `language`, `transcriptVersionId`, `approvedAt`,
`edited`) travels with the analysis message and with every clarification answer
(persisted in the zod schema), so a requirement can always be traced to "this
version of these words". A dictated answer is badged **speech-derived** in the
question card.

Boundaries: the settle window (above) bounds the final-results wait; proposals
carry `basedOnUpdatedAt` and are rejected as stale if the project changed after
they were generated.

## 5. Where the microphone can be used (§5)

- Landing page client-request box (`#home-request`).
- Analysis Studio composer, including the revision path — the scope revision
  editor *is* the studio composer, reachable from Scope Tracker → "Edit the
  request".
- Clarification Center: the answer box on each question, and the Voice assistant
  panel that walks the queue.
- Every location uses the same panel, so the consent, language, disclosure and
  error behaviour cannot drift between screens.
- Themes: light, dark, midnight, warm, contrast are each exercised in
  `e2e/voice.spec.ts`; mobile layout at 380 px in the same file.

## 6. Privacy and consent (§8)

- No audio is uploaded by this application and no audio is stored anywhere.
- The panel says where the words come from: the browser's speech service. In
  Chrome and Edge that means audio is sent to the vendor to be transcribed. The
  disclosure is on screen, not buried in documentation.
- The first recording requires an acknowledgement ("I have the client's
  permission"), stored with its date in `localStorage` under
  `briefready.voice.consent.v1`, shown back as "Consent recorded <date>" and
  withdrawable.
- The microphone is released on stop, cancel, error, unmount, `pagehide`,
  `beforeunload` and `visibilitychange`. One controller owns every stream, so
  "released" is a property of the object rather than a hope about cleanup order.
- Nothing is recorded in the background, and the product works fully with the
  microphone unavailable.

## 7. Evaluation (§9)

`src/voice/evaluation.ts` computes WER, CER, number preservation, date
preservation, latency percentiles and corpus coverage from `(reference,
hypothesis)` pairs, and stamps every summary `source: 'real' | 'simulated'`.
`voice-evaluation/README.md` defines the corpus (10 samples × 13 languages + 50
mixed), and `scripts/voice-eval.mjs` refuses to write results while the corpus is
incomplete. **There is no audio in this workspace**, so recognition accuracy is
BLOCKED, not estimated. What *is* measured and reproducible is the interpreter's
behaviour on literal transcripts (`VOICE_BENCHMARK_RESULTS.json`,
`interpreterReadings`).

## 8. Known limits, stated plainly

- Recognition quality is the browser's; this build makes no accuracy claim.
- The interpreter reads English plus eight Indian languages (native script and
  romanised). Arabic, Spanish, French and German transcripts are kept verbatim and
  deliberately not interpreted — `languageDisclosure()` says so in the panel.
- Provider code-switching is not used and not claimed. Mixed speech is handled
  *after* recognition, by reading the transcript's language mix.
- Device selection governs the level meter; the browser's recogniser always uses
  the system default input. The panel says that next to the selector.
