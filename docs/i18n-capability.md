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
| **Detect** | Detection only — script/stopwords recognised, no interface translation, no extraction (Punjabi/Gurmukhi is the only remaining language at this level) |

### Coverage level (second dimension)

| Level | Meaning |
|---|---|
| **verified** | own rule table **and** a dedicated test suite in this repository (en, hi, kn, mr, te, ta, ml) |
| **initial** | own rule table **and** hand-written cases, but no labelled corpus yet (bn, gu, ar, es, fr, de) |

The badge says *what kind of thing* the language gets; the coverage level says
*how much proof* stands behind it. Both are shown in Settings → Languages.

## Matrix

| Language | Badge | Detection | Extraction rules | Brief / questions | Notes |
|---|---|---|---|---|---|
| English `en` | **Full** | ✓ ascii/stopwords | ✓ full (the engine's source language) | ✓ full | reference language |
| हिन्दी Hindi `hi` | **Full** | ✓ Devanagari script | ✓ **genuine Hindi rules** — objectives, features, budgets (₹ amounts verbatim), dates, constraints, exclusions, responsibilities, permissions, stakeholders, vague→unclear | ✓ Hindi interface, section titles & question templates | original quotations stay in Devanagari with exact UTF-16 offsets |
| ಕನ್ನಡ `kn` | **Extract** | ✓ Kannada script | ✓ **genuine Kannada rules** — same coverage as Hindi | ✓ Kannada question templates + brief section titles; interface chrome English | extraction language reported as `kn` |
| मराठी `mr` | **Extract** | ✓ Devanagari + Marathi-vs-Hindi markers (आहे / मध्ये / नाही …) | ✓ **own Marathi rules** (`multilingual/mr.ts`) — need (पाहिजे), negation (नाही/नको), budget, payment, Marathi month dates, responsibilities | English | Hindi rules are never applied to Marathi text |
| తెలుగు `te` | **Extract** | ✓ Telugu script | ✓ **own Telugu rules** (`multilingual/te.ts`) — కావాలి/అవసరం needs, కాదు/వద్దు/లేదు negation, బడ్జెట్/ఖర్చు budget, పేమెంట్/చెల్లింపు payments, Telugu month dates, నిర్వహిస్తారు responsibilities | English | `tests/extract-mr-te-ta-ml.test.ts` |
| தமிழ் `ta` | **Extract** | ✓ Tamil script | ✓ **own Tamil rules** (`multilingual/ta.ts`) — வேண்டும்/தேவை needs, இல்லை/வேண்டாம் negation, பட்ஜெட்/செலவு budget, பேமெண்ட் payments, Tamil month dates | English | same suite |
| മലയാളം `ml` | **Extract** | ✓ Malayalam script | ✓ **own Malayalam rules** (`multilingual/ml.ts`) — വേണം/ആവശ്യം needs, അല്ല/വേണ്ട/ഇല്ല negation, ബജറ്റ്/ചെലവ് budget, പേയ്‌മെന്റ് payments, Malayalam month dates | English | same suite |
| বাংলা `bn` | **Extract** (initial) | ✓ Bengali script | ✓ **own Bengali rules** (`multilingual/bn.ts`) — দরকার/প্রয়োজন needs, নেই/নয় negation, বাজেট budget with Bengali digits (০-৯), Bengali month dates | English | `tests/extract-new-languages.test.ts` |
| ગુજરાતી `gu` | **Extract** (initial) | ✓ Gujarati script | ✓ **own Gujarati rules** (`multilingual/gu.ts`) — જોઈએ/જરૂર needs, નથી/નહીં negation, બજેટ budget with Gujarati digits (૦-૯), Gujarati month dates | English | same suite |
| العربية `ar` `rtl` | **Extract** (initial) | ✓ Arabic script | ✓ **own Arabic rules** (`multilingual/ar.ts`) — نحتاج/مطلوب needs, لا/بدون negation, ميزانية budget with Arabic-Indic digits (٠-٩), Arabic month names; extraction is clause-based so right-to-left order does not disturb offsets | English titles; `dir=rtl` for the brief | same suite |
| Español `es` | **Extract** (initial) | ✓ stopword + signature scoring, ñ/¿/¡ hints | ✓ **own Spanish rules** (`multilingual/es.ts`) — necesita/requiere needs, no/sin negation, presupuesto budget (€ / ₹), Spanish month dates | English | same suite |
| Français `fr` | **Extract** (initial) | ✓ stopword + signature scoring, accented-letter hints | ✓ **own French rules** (`multilingual/fr.ts`) — besoin/il faut needs, ne pas/pas de/sans negation, budget, French month dates | English | same suite |
| Deutsch `de` | **Extract** (initial) | ✓ stopword + signature scoring, ß hint | ✓ **own German rules** (`multilingual/de.ts`) — braucht/benötigt/muss needs, kein/nicht/ohne negation, Budget, German month dates | English | same suite |
| ਪੰਜਾਬੀ Punjabi `pa` | **Detect** | ✓ Gurmukhi script | ✗ none — **this is the only language that takes the honest "unsupported" path** | English | used by `tests/multilingual.test.ts` to prove the unsupported path still works |

## What is guaranteed

- **Thirteen extraction languages, one table each.** `EXTRACTION_LANGUAGES` in
  `src/engine/multilingual/index.ts` is the single source of truth; a language
  cannot be listed as supported there without a table, and
  `tests/multilingual.test.ts` asserts every locale's claimed capability against
  the engine.
- **Native digits are matched, never rewritten.** Amount/date/duration patterns
  run against a same-length ASCII-digit copy of the clause; the stored quote and
  its offsets always keep the original characters (০ / ૦ / ٠ …).
- **Exact original-language quotations.** Every extracted requirement carries
  `evidence.quote === original.slice(start, end)` (UTF-16 offsets) — asserted for
  every requirement in every Hindi and Kannada test case. Quotations are never
  translated or altered; Hindi briefs label them `स्रोत: “…”`, Kannada `ಮೂಲ: “…”`.
- **What “genuine rules” does not mean yet.** The ten initial-coverage
  languages are handled by deterministic rule tables and focused tests, not by
  the larger labelled corpus available for the core languages. This is bounded
  rule-based extraction, not a claim of general language understanding or
  native-speaker-level coverage; see `docs/round3-limitations.md`.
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
- **Bounded evaluation, not universal accuracy.** The current 520-request
  multilingual benchmark reports 100% budget recall and evidence offsets, but
  budget precision is 77.4%; the independent 100-request corpus is fully correct
  on 98 items. See the current [test report](round3-test-report.md) and
  [independent-corpus results](../evaluation/independent-results.md) for scope and
  diagnosed divergences.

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
- A labelled evaluation corpus for every extraction language, and full
  interface translation for `kn/mr`.
