# Known limitations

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

1. **Requirement extraction is English-only.** Non-English requests are detected
   (script/stopwords) and reported in the studio, and the brief raises a critical
   “translate first or enter requirements manually” question — but no requirement
   is silently fabricated from a language the rules do not parse.
2. **Hindi is interface-translated this round** (shell, brief section titles,
   fixed clarification-question templates). Other listed languages get detection
   only; `es/fr/de` share Latin patterns partially and are labelled “Rules”.
   See `docs/i18n-capability.md` for the full matrix.
3. **No machine-translation service is bundled.** Original quotations are never
   translated; any future translation provider must stay optional and offline-
   capable. Nothing in the UI claims otherwise.
4. **Detection is heuristic.** Devanagari is reported as Hindi (script alone
   cannot separate Hindi/Marathi); mixed scripts are flagged as mixed.

## Deliberately out of scope (Round 3)

Requirement conflict intelligence, scope-change tracking, and answer-driven brief
regeneration are documented in `docs/round3.md` and intentionally not implemented.

