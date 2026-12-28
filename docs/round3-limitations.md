# Round 3 — Limitations

> **Superseded for language coverage.** This document records the state of an
> earlier round. Extraction rule tables now exist for all thirteen languages and
> the interface carries a translated core shell in all thirteen; the current,
> measured per-language reality is computed by `src/i18n/coverage.ts` and reported
> in [`MULTILINGUAL_EVALUATION_REPORT.md`](../MULTILINGUAL_EVALUATION_REPORT.md).
> Statements below such as "detection-only" describe the earlier build, not this one.

Honest boundaries of the three Round 3 improvements. Round 1/2 limitations in
[`limitations.md`](limitations.md) still apply.

## Requirement Conflict Intelligence

- **Deterministic, not semantic.** Detection matches normalized entities, token
  overlap (≥ 0.5 within a category), figures, dates, polarity and named
  technology. Paraphrases that share no tokens and state no figure/date
  (“the client wants it cheaper than last time” vs a hard budget) are missed by
  design — a false negative is preferred over an invented conflict.
- **Language coverage is what is tested.** Number/currency/negation/statement
  signals are verified for English, Hindi, Kannada and — since the round-2 audit
  — Marathi, Telugu, Tamil and Malayalam (one payment contradiction each is
  locked in `tests/extract-mr-te-ta-ml.test.ts`). Word tokens are compared after
  keeping Indic combining marks (`\p{M}`); before that fix every Hindi/Kannada
  requirement had an empty token set, which switched entity matching off for
  those languages altogether.
- **What is still not parsed.** Month names are now known in English, Hindi,
  Kannada, Marathi, Telugu, Tamil and Malayalam, but only in day-first or
  month-first calendar form — relative windows (“within 4 weeks”) are still not
  converted into dates, and no other language contributes date or negation
  signals. Bengali, Gujarati and Arabic are detection-only and are refused.
- **Yearless dates** (“December 30”) compare month/day only; no calendar-year
  reasoning, no duration→date conversion (“within 4 weeks” vs “15 January” are
  not compared).
- **Statement slicing** relies on punctuation and conjunction boundaries.
  Run-on text without punctuation keeps multiple figures in one statement, and
  intra-statement contradictions (one sentence, two figures, no split point)
  are not detected.
- **Conditional overlap** is not solved: two conditional statements with
  different conditions are skipped entirely (never guessed); conditional vs
  unconditional is capped at `potential`.
- Conflicts are recomputed on every analysis; a conflict whose statements
  disappear is dropped (its review history goes with it — only surviving
  conflicts keep state).

## Round 2 audit corrections (2026-12-22) — remaining limits

- **Answer grounding is keyword/evidence based.** A free-form answer is accepted
  when it names a category, carries a verifiable figure or date for a
  budget/deadline gap, names an owner/duty, or uses vocabulary the project
  already uses. A genuinely relevant answer that shares no word with the request
  and states no figure/date/owner is refused as `needs-clarification` — the
  engine says it cannot verify it instead of inventing a requirement.
- **Conflict resolution removes the rejected statement; it does not rewrite it.**
  Choosing a side drops the losing requirement or responsibility from the
  accepted state and recalculates readiness. The brief is regenerated the next
  time it is generated (never silently overwritten), and conflicts are not
  re-detected at that moment — a later analysis refreshes them.
- **Scope acceptance applies to the accepted requirements only.** Snapshots are
  immutable, so the reviewed change updates `analysis`, not the version it came
  from; a follow-up snapshot must be created to see it as a version.
- **The four newer languages are verified by focused cases, not a corpus.**
  Seven cases per language (objective, budget figure, payment, day-first date,
  exclusion, responsibility, contradiction) plus one contradiction case each.
  Precision/recall figures are therefore still quoted for the labelled
  Hindi/Kannada sets only.

## Scope Change Tracker

- **Stable identity is content-based.** Rewording a requirement enough to change
  its leading tokens classifies it as remove + add rather than modified
  (ambiguous duplicates surface as `needs-review` instead of a guess).
- **Follow-up vs full-revision is a user choice**, not an inference: follow-up
  carries unmentioned items (explicit removal wording still wins); full-revision
  treats every omission as a removal. The engine does not decide which the
  client meant.
- **Impacts are qualitative sentences** — never computed money, staffing or
  duration figures. A modified budget shows the two stated figures only.
- **Restore appends; it does not rewind.** Answers, conflicts and comparisons
  stay in place; only the accepted state (raw message, analysis, brief, tasks,
  checklist) is re-created as a new version.
- Comparisons are stored per version pair and mode; review state lives on the
  stored comparison (re-running a comparison in another mode creates a fresh
  set of `proposed` changes).

## Interactive Clarification & Brief Regeneration

- **Answers are only as good as extraction.** A concrete answer the extractor
  cannot map to any category is flagged (`Could not map this answer…`) rather
  than guessed. Unsupported languages are refused with an explicit issue.
- **Vague detection is lexical** (`ok`, `yes`, `हाँ`, `ಸರಿ`, very short
  strings). A vague answer that happens to contain a figure in a budget
  context can pass validation — the resulting proposal still requires manual
  approval.
- **Duplicates** are detected by normalized text against prior answers and
  accepted requirements; near-duplicates with different wording become
  modify/add proposals the user must review.
- **Brief preview** is omitted when the brief is user-authored (nothing is ever
  previewed over hand-written content); approval keeps such a brief unless the
  user explicitly approves replacement — and there is no in-UI checkbox for
  that replacement yet (the engine flag `replaceBrief` exists and is tested;
  the UI currently always preserves user-authored briefs, which is the safe
  default).
- **Stale previews** require a manual **Regenerate** click; the app does not
  rebuild proposals silently in the background.
- Questions sourced from closed gaps are removed on approval; user-added or
  user-edited questions that are not sourced from a closed gap remain —
  removing them stays a manual action.

## Cross-cutting

- LocalStorage only: no sync, no multi-device, no encryption (same as Rounds 1–2).
- One active comparison set per version pair is stored; there is no timeline
  scrubbing UI beyond preview/restore.
- E2E coverage: one English conflicted flow, export/re-import and mobile
  navigation. Multilingual behaviour is covered by unit tests, not browser tests.
- Nothing was published: all work is on the `round3-development` branch; the
  Round 2 deployment was not touched and no competition form was submitted.

## Corrective round — 2026-12-26 (commit `0146408`)

The limitations recorded above stand. Two of them were narrower than this document
implied, and are now measured rather than described:

- **Exclusion language coverage** used to be "what is tested": hi/te/ml/mr/gu only
  recognised *declarative* negations, so an imperative ruling-out ("शामिल न करें",
  "చేర్చకండి") was emitted as an approved requirement. All five tables now carry the
  imperative families and the corpus measures the result entity by entity:
  **195/195 (100%)**, with zero exclusion leaks.
- **Negation inside ordinary words** (bn `না` in `নাম`, gu `ના` in `નામ`, es `no ` in
  `teléfono`, ar `دون` in `مدونة`, mr `बंद`) turned requested features into
  exclusions. Whole-word anchoring fixed it; the case is locked per language.
- **Feature recall on authored fragments** is **1014/1014**, up from 690–720/1014.
  This is still fragment recall, not free-prose accuracy, and the held-out split is
  still unseen compositions rather than unseen vocabulary.

Everything still not parsed — relative time windows, unseen paraphrase, speech — is
unchanged, and no speech number is claimed anywhere in this repository.
