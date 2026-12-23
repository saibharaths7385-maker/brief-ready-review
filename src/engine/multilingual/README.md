# src/engine/multilingual/ — genuine non-English extraction

Language-specific requirement extraction for **Hindi (हिन्दी)** and
**Kannada (ಕನ್ನಡ)**, with Marathi reusing the Devanagari rules. English stays
the reference language and is byte-stable.

| File | Role |
|---|---|
| `rules.ts` | Shared logic: clause splitting with UTF-16 offsets, the per-clause classifier (negation → payment → budget → date → constraints → roles → audience → include-list → categories → objective → vague), flag collection, `makeLocalRequirement` evidence builder. `LocaleRules` is the per-language contract. |
| `hi.ts` | Hindi rule table: roles, need/verb markers, amounts, dates, objects→categories, vague phrases, list intros … |
| `kn.ts` | Kannada rule table (same shape, written independently). |
| `index.ts` | `planExtraction` (script scan → `en` / `hi` / `kn` / `mr` / `hi+en` / `kn+en` / `unsupported`), `extractLocal` (runs the rules over a text), `runExtraction` dispatch, `inputMentionLocale`. |

## Contracts

1. **Exact quotations** — every requirement satisfies
   `evidence.quote === original.slice(evidence.start, evidence.end)` (UTF-16).
   Currency (`₹40,000`), dates (`15 मार्च 2027`, `25/12/2027`), numbers
   (`1000`) and technical terms (`OTP`, `WhatsApp`) are copied verbatim.
2. **Nothing invented** — clauses matching no rule are dropped; unsupported
   languages produce the honest empty analysis (see `analyze.ts`), never a
   fabricated risk list.
3. **Output language ≠ input language** — the report locale only selects
   question/brief templates (`src/i18n/`); extraction always quotes the
   original.
4. **Coverage proven by tests** — `tests/extract-hi.test.ts` (22 cases) and
   `tests/extract-kn.test.ts` (22 cases), shared matcher in
   `tests/helpers/extract-matcher.ts`.

Not implemented (documented in `docs/limitations.md`): the optional local
translation provider, and extraction for `te/ta/ml/bn/gu/ar/es/fr/de`.
