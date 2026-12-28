> **Status (2026-12-29):** all three commitments are implemented on `main`.
> Current verification is recorded in [`round3-test-report.md`](round3-test-report.md);
> implementation details and honest boundaries are in
> [`round3-implementation.md`](round3-implementation.md) and
> [`round3-limitations.md`](round3-limitations.md). The text below is the original
> commitment.

# Round 3 enhancements — commitments (now implemented)

## 1. Requirement Conflict Intelligence

Add a separate `src/engine/conflicts/` module. Store normalized entities, polarity, scope, dates, quantities, and provenance for each requirement. Candidate pairs are produced by entity matching; a deterministic comparison layer flags incompatible values or opposite polarity. Every conflict must link both exact source spans and be labeled a candidate for human review—not automatically resolved. Add tests for negation, changed values, temporal scope, and false-positive pairs.

## 2. Scope Change Tracker

Version each analyzed original message as an immutable `RequirementSnapshot`. Compare snapshots by stable normalized requirement keys, then classify additions, removals, and edits. Keep original quotes and timestamps for both versions. Present a review diff; never silently overwrite accepted brief content. Persist the history locally and allow export.

## 3. Interactive Clarification Engine

Represent client answers as `AnswerRecord` objects linked to a question ID and source quote. Run each answer through validation and requirement extraction, then propose traceable brief updates. Require user approval for every update and preserve prior versions. Do not treat unverified or ambiguous answers as confirmed. This feature is intentionally excluded from Round 2.
