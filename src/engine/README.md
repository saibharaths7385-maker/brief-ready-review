# src/engine/ — the requirements engine

A **deterministic, rule-based** pipeline: client message in → structured analysis out.
No LLM, no network, no randomness — every output is reproducible and unit-tested.

## Entry point

- **`analyze.ts`** — the orchestrator. Runs the modules below in order and assembles
  the `Analysis` object: requirements, budget, timeline, negotiation points, ambiguities,
  missing information, questions, readiness, risks.

## Modules (each folder = one concern, `index.ts` is its API)

| Module | Responsibility |
|---|---|
| `extraction/` | Sentence/clause splitting, then the per-clause category pipeline: objective, features/pages, technologies (approved / excluded / considered), constraints, budget, timeline, audience, platform, acceptance, deliverables, content, integrations, design, non-functional. Handles negation, epistemic ("not decided") wording, and attaches exact source evidence spans. |
| `multilingual/` | Genuine non-English extraction: `rules.ts` (shared clause classifier + evidence builder), `hi.ts` / `kn.ts` (Hindi & Kannada rule tables), `index.ts` (plan → dispatch, `extractionLanguage` labels `en` / `hi` / `kn` / `mr` / `hi+en` / `kn+en` / `unsupported`). Exact original-language quotations with UTF-16 offsets; unsupported languages return the honest empty analysis. |
| `classification/` | Requirement status (confirmed / conditional / optional / unclear) and priority from wording rules. |
| `ambiguity/` | Ambiguity detection with reason codes (vague quantity, vague quality, unanchored date, …). |
| `context/` | Project-type context templates (web, mobile, design, automation, …) used to tune classification. |
| `evidence/` | Word-aligned evidence spans (UTF-16 offsets ↔ word index, 1:1 verified) and the semantic-support check that every "confirmed" claim must pass. |
| `missing/` | Missing-information detection (no budget, no deadline, no audience, …). |
| `questions/` | Clarification question generation, deduplication, and impact-based ordering. |
| `readiness/` | 100-point readiness score and checklist (rules documented in `docs/scoring-rules.md`). |
| `risks/` | Negotiation points ranked by risk with reason codes. |

## Invariants

1. Every requirement carries evidence that resolves back to the original text.
2. Negated or undecided clauses never become positive requirements.
3. Nothing is invented — anything not present in the source stays "missing" or "unclear".
4. Every rule above is covered by tests in [`../../tests/`](../../tests/README.md).
