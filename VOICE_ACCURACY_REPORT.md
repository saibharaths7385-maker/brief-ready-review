# Voice accuracy report — what is measured and what is not

Measured at commit `3436d2a` on 2026-12-22. Read the last section first: **no
speech-recognition accuracy figure exists in this project, because no real audio
was ever recorded.** Everything else here is deterministic behaviour, which is
genuinely measured.

## 1. Deterministic results (real runs, quoted)

| Suite | Command | Result |
|-------|---------|--------|
| All unit/integration | `npx vitest run` | **926 passed / 926** (56 files) |
| Voice-only unit | `npx vitest run tests/voice-*.test.ts` | **165 passed / 165** (15 files) |
| Browser | `npx playwright test` | **46 passed / 46** (`e2e/voice.spec.ts` 20) |
| Types | `npx tsc --noEmit` | clean |
| Build | `npx vite build` | ok |

The browser suite uses an injected fake recogniser: it exercises the provider
contract, not a vendor's speech engine. That is stated here so nobody reads "20
voice browser cases" as "20 recognition benchmarks".

## 2. What the voice system is verified to do

- **Lifecycle:** microphone released on cancel, stop, unmount, navigation, panel
  close, tab backgrounding, permission failure and provider failure (20 browser
  cases; 13 engine race cases for the ones that only appear under timing).
- **Review gate:** a transcript is never applied without explicit approval; the
  approved text, its language and its provenance are carried into the analysis.
- **Chain:** Voice → transcript review → extraction → conflicts → clarification →
  scope → report, walked end to end for the dictated attendance-website example.
- **Code-switching:** Hindi/Kannada/Telugu/Tamil + English and Hindi+Kannada+English
  are read by the mixed-language interpreter, with the verbatim transcript kept.
- **Language honesty:** nine languages are read by the interpreter
  (`en hi kn ta te ml mr bn gu`); Arabic, Spanish, French and German transcripts are
  preserved verbatim and nothing is extracted from them. The UI says so on screen.
- **Speech bridge:** a dictated request reaches the analysis engine with its figures
  and dates read out of spoken forms ("bees hazaar" → 20,000) while the requirement
  text stays verbatim.

## 3. Recognition accuracy: unverified, deliberately

`node scripts/voice-eval.mjs voice-evaluation/corpus.example.json` was run for this
report and exited without writing results:

```
Cannot produce real-speech results:
 - languages below target: en 0/10, hi 0/10, kn 0/10, te 0/10, ta 0/10, ml 0/10,
   mr 0/10, bn 0/10, gu 0/10, ar 0/10, es 0/10, fr 0/10, de 0/10
 - mixed-language samples 0/50
No results were written. Simulated numbers must never stand in for recognition accuracy.
```

So the honest status is `BLOCKED (V13)`:

| Metric | Target | Measured |
|--------|--------|----------|
| Word error rate per language | 10 recordings × 13 languages | **not measured** (0 recordings) |
| Code-switched WER (hi+en, hi+kn+en) | 50 recordings | **not measured** (0 recordings) |
| Figure/date accuracy after recognition | derived from the above | **not measured** |
| Browser-provider support per language | provider-dependent | **not claimed** — the UI discloses this per language |

Substituting text fixtures for audio, or replaying a canned "recognised" string and
reporting it as accuracy, would be fabrication; the runner refuses to write output
rather than do that.

## 4. How to make these numbers real

1. Record the prompts in `voice-evaluation/corpus.example.json` (10 utterances per
   language, 50 mixed-language utterances), 16 kHz mono, one file per prompt, in a
   quiet room and in a normal office, so the report can show both.
2. Fill in each sample's `audio` path and `transcript` in the manifest.
3. Run `node scripts/voice-eval.mjs <manifest> --source real` with a provider
   plugged in, then compute WER against the human transcript.
4. Publish per-language WER with the recording conditions, and mark any language
   with fewer than ten recordings as insufficient.

Until steps 1–4 happen, this project claims **no** recognition accuracy, in the UI,
in the benchmark JSON, and here.
