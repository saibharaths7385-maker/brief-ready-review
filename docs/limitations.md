# Known limitations

> **Superseded for language coverage.** This document records the state of an
> earlier round. Extraction rule tables now exist for all thirteen languages and
> the interface carries a translated core shell in all thirteen; the current,
> measured per-language reality is computed by `src/i18n/coverage.ts` and reported
> in [`MULTILINGUAL_EVALUATION_REPORT.md`](../MULTILINGUAL_EVALUATION_REPORT.md).
> Statements below such as "detection-only" describe the earlier build, not this one.

Honest boundaries of the current Round 2 implementation. Nothing here is hidden behind
marketing language; review every analysis against the original client message.

## Analysis engine

1. **Rule-based, English-oriented.** The engine uses deterministic regular expressions,
   clause segmentation, and context templates. It is not a language model: paraphrases,
   idioms, non-English text, and unusual grammar will be missed or misclassified.
2. **Clause segmentation is punctuation-driven.** Sentences are split on `. ! ? ;` with
   dots protected inside tokens like `Next.js` and `1,299.99`. Unconventional formatting
   (bullets without periods, run-on clauses) can merge or split requirements unexpectedly.
3. **Feature lists depend on explicit triggers** (`include`, `with`, `must have`, …).
   Lists introduced any other way are extracted only as whole-clause functional
   requirements, not as individual items.
4. **Ambiguity vocabulary is finite.** Twelve vague-phrase rules with contextual gates;
   new vague wording (“robust”, “seamless”, “pixel-perfect”) is not yet covered. Gates
   deliberately reduce false positives, which can also suppress true positives in unusual
   contexts.
5. **Financial extraction covers common English commercial phrasing** across major
   currencies, ranges, limits, approximations, recurring costs, and payment terms — but
   not word-numbers (“five thousand dollars”) or exotic formats. Product/subscription
   pricing is excluded from project budgets using subject heuristics; unusual phrasings
   may still be misread.
6. **Deadlines are preserved verbatim, never resolved.** “Within two weeks” stays
   relative; the engine does not compute a calendar date and does not know “today”.
7a. **Mixed clauses are split at the first negation word.** "Use Vue, not React" is
   handled correctly, but a clause with several interleaved positive and negative parts
   is approximated by a single split; very complex sentences may attribute evidence to a
   whole clause rather than a sub-phrase.

7. **Evidence support is lexical-semantic, not rhetorical.** Exact offsets plus negation,
   number, key-phrase and conditional checks. A quotation can pass these checks and still
   not prove intent — human review remains required.
8. **Classification of confirmed vs. unclear** uses a fixed vague-word list; a requirement
   the client stated precisely can still be marked unclear if it contains one of those
   words in a qualifying category (safe-direction error).
9. **Project-type classification is keyword-weighted.** Ten types with fixed patterns;
   hybrid requests can be assigned the wrong context template, which changes which
   missing-information questions are asked (the manual override exists for this reason).
10. **Readiness measures completeness of tracked topics only** — see
    `docs/scoring-rules.md`. It is not a success probability and not a contract-readiness
    legal review.

## Storage and privacy

1. **LocalStorage is not encrypted.** Other users of the same browser profile may read
   it; browser settings can clear it silently. Export JSON backups regularly.
2. **Storage is per-browser, per-device.** No sync, no accounts, no recovery if the
   browser profile is deleted without a backup.
3. **Import trusts local validation, not intent.** Zod schema checks structure and
   limits (200 projects, 10 MB import cap); a structurally valid but semantically wrong
   file will be accepted.

## Interface and platform

1. **Automated browser coverage is Chromium-only** (Playwright). Chrome and Edge are
   Chromium-based and expected to match; Firefox and Safari are untested here.
2. **Mobile layouts were verified by responsive CSS review, not on physical devices.**
3. **Print-to-PDF depends on the browser's print dialog** and its page-breaking rules.
4. **Clipboard paste** falls back to a manual Ctrl+V hint when permission is denied.

## Language support (honest boundaries)

1. **Genuine extraction this round: English, हिन्दी (Hindi) and ಕನ್ನಡ
   (Kannada);** मराठी (Marathi) is detected and parsed with the shared
   Devanagari rules (honest partial — Marathi-specific vocabulary is not
   separately tuned). Objectives, features, budgets, dates, constraints,
   exclusions, responsibilities and permissions are extracted from Hindi and
   Kannada requests with exact original-language quotations and UTF-16
   evidence offsets (22 + 22 independently specified test cases, asserted
   case by case). **Everything else is detection-only** — the studio shows
   “Detected language: …”, and unsupported input produces an empty analysis
   (zero requirements, zero risks, readiness score 0 with a disclaimer naming
   the supported languages) plus exactly one critical question. No requirement
   or risk is ever fabricated from a language the rules do not parse.
2. **Interface languages:** English and Hindi are full (shell, brief section
   titles, fixed question templates). Kannada gets Kannada question templates
   and brief section titles but the interface chrome stays English (capability
   badge “Extract”). `te/ta/ml/bn/gu/ar/es/fr/de` are detection-only.
   See `docs/i18n-capability.md` for the full matrix.
3. **No machine-translation service is bundled** — the optional local
   translation provider allowed by the spec was **not** implemented, and
   nothing in the UI claims otherwise. Original quotations are never
   translated; the report output language is chosen separately from the
   input language, and missing template translations fall back to visible
   English.
4. **Detection is heuristic.** Devanagari script text is reported as Hindi
   (script alone cannot separate Hindi/Marathi; Marathi stopwords break ties
   when present). The danda punctuation (U+0964) is shared by several scripts
   and never decides a language on its own. Mixed scripts are flagged as
   mixed (e.g. `hi+en`, `kn+en` when Latin technical terms appear).

## Deliberately out of scope (Round 3)

Requirement conflict intelligence, scope-change tracking, and answer-driven brief
regeneration are documented in `docs/round3.md` and intentionally not implemented.
