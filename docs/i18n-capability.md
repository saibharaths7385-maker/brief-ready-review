# Multilingual capability matrix (honest, this round)

Three different things are often confused. BriefReady keeps them separate:

1. **Interface language** — which language the buttons/menus are shown in.
2. **Detection** — identifying what language a pasted request is written in.
3. **Extraction** — actually parsing requirements out of that language.

**A translated interface is NOT a multilingual engine.** The table below states
exactly what each language gets today.

## Capability levels (badge labels)

| Badge | Meaning |
|---|---|
| **Full** | Interface translated **and** genuine extraction rules for the language |
| **Extract** | Genuine extraction rules (questions/brief may be translated too); interface chrome still English |
| **UI** | Interface translated only; no extraction rules (none of the current languages are at this level) |
| **Detect** | Detection only — script/stopwords recognised, no interface translation, no extraction |

## Matrix

| Language | Badge | Detection | Extraction rules | Brief / questions | Notes |
|---|---|---|---|---|---|
| English `en` | **Full** | ✓ ascii/stopwords | ✓ full (the engine's source language) | ✓ full | reference language |
| हिन्दी Hindi `hi` | **Full** | ✓ Devanagari script | ✓ **genuine Hindi rules** — objectives, features, budgets (₹ amounts verbatim), dates, constraints, exclusions, responsibilities, permissions, stakeholders, vague→unclear | ✓ Hindi interface, section titles & question templates | original quotations stay in Devanagari with exact UTF-16 offsets |
| ಕನ್ನಡ `kn` | **Extract** | ✓ Kannada script | ✓ **genuine Kannada rules** — same coverage as Hindi | ✓ Kannada question templates + brief section titles; interface chrome English | extraction language reported as `kn` |
| मराठी `mr` | **Extract** | ✓ Devanagari + Marathi stopwords | ◐ reuses the Devanagari (Hindi) rules — shared script, Marathi-specific vocabulary not separately tuned | English | honest partial: extracted where the shared rules match |
| తెలుగు `te` · தமிழ் `ta` · മലയാളം `ml` · বাংলা `bn` · ગુજરાતી `gu` | **Detect** | ✓ Unicode script | ✗ none | English | studio shows “Detected language: …” plus the honest notice |
| العربية `ar` `rtl` | **Detect** | ✓ Arabic script | ✗ none | English titles; brief `dir=rtl` set when chosen | RTL layout ready; no Arabic catalog |
| Español `es` · Français `fr` · Deutsch `de` | **Detect** | ✓ stopword heuristics | ✗ none — pure Latin non-English input takes the **unsupported** path | English | detection is not claimed as extraction |

## What is guaranteed

- **Exact original-language quotations.** Every extracted requirement carries
  `evidence.quote === original.slice(start, end)` (UTF-16 offsets) — asserted for
  every requirement in every Hindi and Kannada test case. Quotations are never
  translated or altered; Hindi briefs label them `स्रोत: “…”`, Kannada `ಮೂಲ: “…”`.
- **Currency, numbers, dates and technical terms survive verbatim** —
  `₹40,000`, `2,50,000`, `15 मार्च 2027`, `25/12/2027`, `1000`, `OTP`,
  `WhatsApp` are copied exactly as the client wrote them.
- **Mixed-language input is labelled honestly** (`hi+en`, `kn+en`, …) when
  Latin technical terms or English clauses appear alongside; extraction still
  runs and evidence stays exact.
- **Report output language is independent of the input language.** The brief
  locale (Settings) chooses the language of questions and brief sections; a
  Hindi request can produce an English questionnaire and vice versa — the
  extraction language is reported separately (`extractionLanguage`).
- **Unsupported languages get an honest empty analysis**: zero requirements,
  zero risks, readiness score 0 with a disclaimer naming the supported
  languages, and exactly one critical question (“… not in a supported
  extraction language … Nothing was extracted …”). Nothing is fabricated.
- **Missing translations fall back to visible English**, never to raw keys or
  to a machine guess. No translation API is called; the core app works offline.
- **English behaviour is untouched** — the dev dataset still scores
  P/R/F1/evidence 1.000 and all English regressions pass.

## Test evidence

- `tests/dataset.hi.ts` + `tests/extract-hi.test.ts` — **22 independently
  specified Hindi cases** with exact-evidence assertions.
- `tests/dataset.kn.ts` + `tests/extract-kn.test.ts` — **22 independently
  specified Kannada cases** with exact-evidence assertions.
- `tests/multilingual.test.ts` (25 tests) — detection, capability honesty,
  unsupported-language shape, mixed input, independent output language,
  Hindi/Kannada extraction end-to-end, byte-stable English briefs.

## Not implemented (documented, not promised)

- An **optional local translation provider** (the spec allows one; none is
  bundled — nothing in the UI claims otherwise).
- Extraction rules for `te/ta/ml/bn/gu/ar/es/fr/de`, and full interface
  translation for `kn/mr`.
