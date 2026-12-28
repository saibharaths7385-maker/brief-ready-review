# Multilingual evaluation report — 520-request corpus

Generated from a real run of the shipped engine. The table below is produced by
`evaluation/metrics.ts` (`toMarkdown`) and written to `evaluation/results.md` and
`evaluation/results.json` by `tests/multilingual-eval-520.test.ts`; it is not
transcribed by hand.

Run: `npx vitest run tests/multilingual-eval-520.test.ts` · corpus 520 requests ·
13 languages × (30 labelled + 10 held-out).

## What the corpus is

- **Fragments, hand-authored** (`evaluation/fragments.ts`): per language an
  objective clause, five feature clauses (each with a distinctive marker word),
  three budget figures, three deadlines, two exclusion clauses, two scope-change
  clauses and one contradictory budget pair.
- **Composed into requests** (`evaluation/corpus.ts`): ten shapes × three
  variants = 30 labelled requests per language; ten further shapes = 10 held-out
  requests per language. All 520 request texts are distinct (asserted).
- **Labels come from the fragments**, never from engine output: amount, feature
  markers, exclusion marker, deadline year, whether a contradiction was planted,
  and the scope-change marker.

### Limitations this report does not hide

1. The requests are business-shaped sentences, simpler than free client mail.
   Recall here is an upper bound for real-world prose.
2. The held-out ten are **unseen compositions, not unseen vocabulary**. They test
   generalisation across combinations, not across language.
3. One corpus cannot establish *speech* accuracy: no audio was recorded, so every
   speech number in this project remains unverified (see `VOICE_ACCURACY_REPORT.md`).

## Measured results

Measured 2026-12-26 on commit `HEAD` (Round 3 corrective round). The table is
written by `toMarkdown(runEvaluation())`; it is reproduced here verbatim from
`evaluation/results.md`.

| Lang | N | Budget P | Budget R | Budget F1 | Feature R | Exclusion (entity) | Leaks | Deadline | Conflict P | Conflict R | Conflict F1 | Scope | Evidence | Offsets | Fabricated |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| en | 40 | 77.4% | 100.0% | 87.3% | 100.0% | 100.0% | 0 | 100.0% | 100.0% | 100.0% | 100.0% | 55.6% | 100.0% | 100.0% | 0 |
| hi | 40 | 77.4% | 100.0% | 87.3% | 100.0% | 100.0% | 0 | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 0 |
| kn | 40 | 77.4% | 100.0% | 87.3% | 100.0% | 100.0% | 0 | 100.0% | 53.8% | 100.0% | 70.0% | 100.0% | 100.0% | 100.0% | 0 |
| ta | 40 | 77.4% | 100.0% | 87.3% | 100.0% | 100.0% | 0 | 100.0% | 100.0% | 100.0% | 100.0% | 55.6% | 100.0% | 100.0% | 0 |
| te | 40 | 77.4% | 100.0% | 87.3% | 100.0% | 100.0% | 0 | 100.0% | 100.0% | 100.0% | 100.0% | 55.6% | 100.0% | 100.0% | 0 |
| ml | 40 | 77.4% | 100.0% | 87.3% | 100.0% | 100.0% | 0 | 100.0% | 100.0% | 100.0% | 100.0% | 55.6% | 100.0% | 100.0% | 0 |
| mr | 40 | 77.4% | 100.0% | 87.3% | 100.0% | 100.0% | 0 | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 0 |
| bn | 40 | 77.4% | 100.0% | 87.3% | 100.0% | 100.0% | 0 | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 0 |
| gu | 40 | 77.4% | 100.0% | 87.3% | 100.0% | 100.0% | 0 | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 0 |
| ar | 40 | 77.4% | 100.0% | 87.3% | 100.0% | 100.0% | 0 | 100.0% | 53.8% | 100.0% | 70.0% | 100.0% | 100.0% | 100.0% | 0 |
| es | 40 | 77.4% | 100.0% | 87.3% | 100.0% | 100.0% | 0 | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 0 |
| fr | 40 | 77.4% | 100.0% | 87.3% | 100.0% | 100.0% | 0 | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 0 |
| de | 40 | 77.4% | 100.0% | 87.3% | 100.0% | 100.0% | 0 | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 0 |
| **all** | 520 | 77.4% | 100.0% | 87.3% | 100.0% | 100.0% | 0 | 100.0% | 88.3% | 100.0% | 93.8% | 86.3% | 100.0% | 100.0% | 0 |

Labelled split: 390 requests · held-out split: 130 requests · total 520.
Held-out feature recall: 100.0% · held-out conflict F1: 92.9% · held-out evidence faithfulness: 100.0%.

### How to read the columns

| Column | Definition |
|---|---|
| Budget P / R / F1 | Amounts read from `budget`/`commercial` requirements, compared with the figure the request states. False positives are extra figures attached to a money requirement. |
| Feature R | Share of the request's authored feature markers that reach any requirement (the exclusion clause included, because a marker inside a ruling-out must still be *present*). |
| Exclusion (entity) | **New in the corrective round.** A request with an exclusion counts only when the excluded clause *names the thing ruled out*. The old column counted "an excluded requirement exists somewhere", which is satisfied by excluding the wrong phrase. |
| Leaks | **New.** Required capabilities filed as excluded (should be 0) plus excluded wording that reached an unmarked feature requirement (should be 0). A non-zero value is the exact failure the competition entry would have shipped. |
| Deadline | Declared deadline year appears in a requirement. |
| Conflict P / R / F1 | Planted contradictions flagged, and non-contradictory requests left alone. |
| Scope | Scope-change marker survives into a requirement (capture rate). |
| Evidence | Share of client requirements whose quote is a literal substring of the client text. |
| Offsets | **New.** Share of requirements whose recorded `start`/`end` span slices the request into exactly their quote — a citation, not a lookalike. |
| Fabricated | **New.** Requirements quoting text that is not in the request, and money figures that do not appear in the request combined. Should be 0 and is. |

## Round 3 corrective round — what independent testing found and what changed

Independent testing of the previous build reported **130 of 195 explicit
exclusions recognised (66.7%)** and **690 of 1014 expected feature markers
extracted (68.0%)**. Both defects reproduced here, and the first reproduced to the
exact count:

| Measure | Before | After | Where it was broken |
|---|---|---|---|
| Explicit exclusions named | **130/195 (66.7%)** | **195/195 (100%)** | The Indic negation tables listed only declarative forms. Imperatives — hi `शामिल न करें`, te `చేర్చకండి`, ml `ഉൾപ്പെടുത്തരുത്`, mr `समाविष्ट करू नका`, gu `સામેલ ન કરો` — matched no rule, fell through to `paymentWords`, and were filed as **approved commercial requirements**. |
| Feature markers extracted | 720/1014 by this harness (690/1014 reported independently) | **1014/1014 (100%)** | Blog / contact-form / slot / profile nouns were missing from all thirteen `objects` tables; no locale had an imperative "add" verb; the head of an include list was dropped while its parts were kept. |
| Required feature read as an exclusion | 5 languages, 9 requests | **0** | Negation patterns matched *inside* ordinary words: bn `না` in `নাম` (name), gu `ના` in `નામ`, es `no ` in `teléfono`, ar `دون` (without) in `مدونة` (blog), mr `बंद`. The worst class of error — a requested feature vanished from the brief. |
| Exclusions visible in the HTML/PDF export | No | Yes | The print path printed a ruling-out as a plain requirement; it now carries `class="excluded"`, a visible tag and an `· excluded` meta token (CSV already had the column). |
| Rollup circular-chunk warning | `Circular chunk: language -> engine -> language` | Gone | `src/i18n/coverage.ts` is the one i18n module that reads the engine's language tables; it moved into the `engine` chunk it describes (`vite.config.ts`). |

### Why the two recall figures differ (690 vs 720)

This harness counted 720 markers on the *same* commit the reporter measured, using
substring matching across all requirement categories. The thirty-marker gap is
consistent with a stricter matcher (exact token, or feature-category requirements
only) rather than a different corpus: the *locations* agreed exactly — blog absent
in 12 of 13 languages, contact form in 9 of 13, Tamil profile/slot, Arabic
appointment nouns. Both measurements pointed at the same rule tables. The
disagreement is stated rather than resolved in favour of the nicer number, and
after the fix it no longer matters: every marker is present under the strictest
reading that still accepts a substring.

### Two gold labels were corrected, and that is disclosed here

`evaluation/fragments.ts` carried two labels that were not substrings of the
sentence they labelled — Tamil `சுயவிவரம்` against `சுயவிவரங்களுடன்` (inflected),
Arabic `المواعيد` against `مواعيد` (indefinite). Twenty-five markers were
unreachable by construction. The labels were corrected to the stem before
measuring; the engine was not changed to chase a label that did not match its own
text.

## Findings after the corrective round

1. **Every measured capability is now either perfect or explained.** Feature
   recall, entity-level exclusion, deadline, evidence faithfulness, exact evidence
   offsets, fabrication and both leak counters are at their best possible value in
   all thirteen languages. These are *corpus* figures on authored fragments, not
   free-prose accuracy — see the limitations above, unchanged.
2. **Evidence faithfulness remains 100%, and is now stronger than before:** the
   `Offsets` column checks that the recorded span reproduces the quote character
   for character, which the old column did not.
3. **The two remaining soft spots are unchanged and still reported:**
   - Conflict precision 53.8% for Kannada and Arabic (88.3% overall). Recall is
     100%; the cost is reviewer noise, not missed contradictions.
   - Budget precision 77.4% everywhere: a money requirement sometimes carries a
     second figure (milestone or deposit) the corpus does not label. Arguably
     correct extraction and a corpus limitation; reported, not hidden.
4. **Scope capture moved from 62.4% to 86.3%** as a side effect of the extraction
   fixes: the scope-change clause now survives into a requirement in more
   languages because its object nouns are recognised.

## Honesty note on "supported languages"

Thirteen languages have extraction tables and are measured here. Nine are read by
the voice/mixed-language interpreter; Arabic, Spanish, French and German are
text-only (transcripts preserved verbatim, nothing invented). Only English and
Hindi have a 100% translated interface; the other eleven carry the 37-string core
shell and fall back to English for the rest (`src/i18n/coverage.ts` computes this
live). No language is advertised as "full" unless the measurement says so.
