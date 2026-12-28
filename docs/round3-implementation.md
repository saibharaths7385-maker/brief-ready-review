# Round 3 — Implementation

Branch: `main` · Updated: 2026-12-29
Documents the three committed improvements in [`round3.md`](round3.md); current test
results and limits are in [`round3-test-report.md`](round3-test-report.md) and
[`round3-limitations.md`](round3-limitations.md).

---

## 1. Requirement Conflict Intelligence — `src/engine/conflicts/`

| File | Role |
|---|---|
| `normalize.ts` | One shared normalization layer: content tokens (stopwords + light stemming), numeric constraints (`min/max/exact` + unit + currency), date constraints (word, ISO, dd/mm/yyyy), polarity (negation regex incl. `नहीं`/`ಇಲ್ಲ`), phase, condition, stakeholder, stable content key, fnv-1a content hash. |
| `statements.ts` | Slices the **raw message** into signal-bearing statements (figures, dates, pages, negation, named technology). Sentence boundaries (Latin punctuation + Devanagari danda `।`) split unconditionally; conjunctions/commas split only when every part keeps its own signal, so `₹20,000` is never torn apart. A statement is dropped when an extracted requirement already covers it (containment), guaranteeing each conflict is reported exactly once. |
| `detect.ts` | Deterministic pairing inside category groups, a statement ↔ requirement pass (cross-category), named-technology pairs across categories, and business-rule pairs over responsibilities. Content-hashed ids (`conf-…`) make detection stable across runs and re-analysis. `mergeConflictRecords` preserves review state (status, note, history) on re-detection. |

**Evidence.** Each conflict side carries the exact `Evidence` offsets; statement sides
quote their slice of the request, requirement sides quote the extraction evidence.
The UI re-slices the original message and only renders the highlighted context when
the offsets still reproduce the quote — otherwise it says so instead of guessing.

**False-positive rules implemented exactly as committed:**

- optional / proposed / deferred requirements never enter a pair;
- entities must match (fixed entity, or ≥ 0.5 token overlap within a category);
- different currencies, units, stakeholder scopes or project phases → no conflict;
- conditional vs conditional with different conditions → no conflict;
- conditional vs unconditional → `potential` only, never `confirmed`;
- `undecided` alternatives → `needs-clarification` at most;
- equal figures and overlapping windows (`within 4 weeks` vs `within 6 weeks`) → no conflict;
- uncertain comparisons are never reported as `confirmed`.

**Types.** `ConflictRecord` (7 types, severity, certainty, review status + history,
explanation, impact, suggested clarification question).

## 2. Scope Change Tracker — `src/engine/scope/`

- `createSnapshot` — immutable (`deepFreeze`) `RequirementSnapshot`: version, parent,
  original message, full analysis copy, readiness, preserved brief, `changeStatus`
  (`initial | revision | follow-up | restored`). Ids are content hashes.
- `compareSnapshots(from, to, mode)` — matches by the **stable normalized key**
  (`category|content-tokens|stakeholder`), never by regenerated random ids:
  - `follow-up` mode: unmentioned requirements are carried over (`unchanged`);
  - `full-revision` mode: omissions count as `removals`;
  - explicit removals are detected from removal wording in the later message or a
    polarity flip on the same key (`Allow login` → `Login must not be included`);
  - ambiguous duplicate keys → `needs-review`;
  - `modified` gets a factual explanation (`Budget changed from ₹20,000 to ₹45,000.`)
    built from the two sides' own figures — no invented totals;
  - impacts are qualitative (scope / schedule / cost sentences with no fabricated numbers);
  - every change starts as `review: proposed` with accept/reject review state.

**Where snapshots are created** (App.tsx, single handlers):

1. every accepted `analyze()` (skipped when text + requirements are identical);
2. every approved clarification proposal (label `Clarification approval`);
3. every restore (`Restored from v…`) — restore appends a new version, never deletes;
4. Round 2 projects get a `Baseline` v1 snapshot on load (`storage/projectStore.ts → migrateProject`).

Each new version stores a `follow-up` comparison against its parent.

## 3. Interactive Clarification & Brief Regeneration — `src/engine/clarification/`

`processAnswer(project, question, answerText)`:

- the answer text is stored **verbatim** (`AnswerRecord.answerText`) and is the only
  evidence quote for synthesized candidates (offsets validated against the answer);
- extraction runs through the real `analyzeRequest`; `extractionLanguage: 'unsupported'`
  → honest refusal, no fabricated candidates;
- vague (`ok`, `yes`, `हाँ`, `ಸರಿ` …), empty, duplicate, unverifiable budget/timeline
  answers → `needs-clarification` with explicit issues, **no proposal, never confirmed**;
- answers that contradict an accepted requirement are detected against the combined
  message + answer evidence, recorded with `conflictIds`, routed to the Conflict Center
  and blocked from approval while the conflict is open;
- concrete answers produce a `ProposedUpdate` **preview**: requirement adds/modifies,
  closed missing-gap keys, removed question ids, before/after readiness, brief preview
  (never computed over a user-authored brief), all stamped `basedOnUpdatedAt`.

`computeApproval` — the single approval path:

- refuses `stale` previews (project changed since the preview — the UI shows
  Regenerate, which rebuilds against the current state), `already-reviewed`, and
  `conflicts-open` answers;
- applies adds/modifies to fresh copies, recomputes missing/questions/risks/readiness,
  regenerates the brief (kept verbatim when user-authored unless the user explicitly
  approves replacement), regenerates the checklist with done-state merge;
- the App handler performs **one atomic `patchProject`** — analysis, brief, tasks,
  questions, answers, proposals, conflicts, snapshots, comparisons and brief history
  land together, and the patch's `updatedAt` is the same stamp the preview carries.

User-authored briefs are preserved: approval stores the previous brief in
`briefHistory` with reason `Clarification approval`.

## 4. Storage & migration — `src/storage/schema.ts`

Rewritten to cover **every field the runtime writes** (zod strips unknown keys, so a
missing field is silent data loss on save):

- Requirement: + `commercial`/`responsibility` categories, `deferred`, `proposed`,
  `conditionKind`, `condition`, `stakeholder`, `recurring`, `milestone`, `excluded`;
- Analysis: + `detectedLanguage`, `extractionLanguage`, `stakeholders`, `responsibilities`;
- Brief: + `language`, `dir`; Question `kind`: + `undecided`;
- New: `ConflictRecord`, `RequirementSnapshot`, `ScopeComparison`, `AnswerRecord`,
  `ProposedUpdate`, `BriefVersion` (+ nested shapes);
- `migrateProject` (load + import): defaults the new collections and creates the
  baseline snapshot for pre-Round-3 projects with an analysis. Idempotent.
- `parseProjectImport` now also accepts a single exported project JSON
  (brief editor → Download JSON), in addition to arrays and `{projects:[…]}`.

## 5. UI

| Surface | What was added |
|---|---|
| Navigation | `Conflict center` + `Scope changes` in the sidebar, More sheet, drawer and command palette source (`NAV_ITEMS`), `nav.conflicts`/`nav.scope` (en + hi; kn falls back to English, honestly). |
| Decision-support banner | Open conflicts surface on the analysis studio and brief editor with a link to the Conflict Center. |
| Conflict Center | Summary counts, search + type/severity/status filters, side-by-side statements, original-context reveal (with honest fallback when offsets no longer match), impact, suggested clarification, acknowledge/resolve/dismiss/reopen with notes and history. |
| Scope Tracker | Version timeline with read-only preview, restore-as-new-version, compare selector (from/to + follow-up/full-revision), counts, kind filters, before/after cards with evidence context, qualitative impacts, accept/reject/reset review, Markdown change-report export, “Submit revision” guidance. |
| Questions | Per-question answer textarea, verbatim answer card with evidence line, validation issues, extracted candidates, related-conflict link, proposal preview (summary, before/after, change list, brief preview), Approve / Reject / Regenerate with stale badge, answer history. |

Obsolete labels fixed: Questions “reserved Round 3” footer, Settings methodology
paragraph, Analysis Studio `M01–M08` internal labels.

## 6. Export

`projectMarkdown` now appends Requirement conflicts, Scope versions and Recorded
answers (verbatim) sections; `Download JSON` carries all Round 3 collections and
round-trips through re-import (covered by e2e).

## 7. What is intentionally not done

See [`round3-limitations.md`](round3-limitations.md) for current boundaries. The
final source and verification report are maintained on `main`; the public
deployment must be checked against the pushed release commit.
