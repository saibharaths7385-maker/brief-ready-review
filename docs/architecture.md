# Architecture

```mermaid
flowchart LR
  UI[React pages · three-panel studio] --> Engine[Deterministic analysis engine]
  Engine --> Seg[Clause segmentation<br/>dot-safe · exact UTF-16 offsets]
  Seg --> Context[Project context classifier]
  Seg --> Extraction[Requirement extraction<br/>finance · deadlines · negation · tech]
  Extraction --> Evidence[Exact + semantic evidence validator]
  Extraction --> Classification[Confirmed / optional / conditional / unclear / exclusion]
  Context --> Missing[Missing information templates<br/>common + per project type]
  Extraction --> Ambiguity[Ambiguity rules<br/>context gates · no self-reference]
  Missing --> Questions[Clarification intelligence<br/>dedupe · already-answered · impact order]
  Ambiguity --> Questions
  Classification --> Readiness[Readiness scoring<br/>100 pts · penalties · documented]
  Missing --> Readiness
  Ambiguity --> Readiness
  UI --> Brief[Editable brief + checklist services<br/>user-edit preservation]
  UI --> Storage[Zod-validated LocalStorage]
  UI --> Export[Markdown · TXT · JSON · questionnaire · checklist · print]
  Storage --> Browser[(User's browser only)]
```

## Panels (Analysis studio)

| Panel | Contents |
|---|---|
| 1 — Original request | Editor, paste/clear/samples, type override, analyze (loading/error states), **live evidence highlight** of the selected requirement |
| 2 — Analyzed requirements | Completeness ring + category chips + confirmed/unclear/missing bar, status-filtered requirement cards, vague-language list |
| 3 — Evidence & intelligence | Evidence detail (offsets + semantic verdict), readiness with deduction breakdown, prioritized clarification questions (missing vs. vague), missing information, risk assessments |

## Boundaries

- `src/engine/` — deterministic rules; **no network dependency, no LLM**.
- `src/engine/extraction/` — clause splitting protects dots inside `Next.js`,
  `Node.js`, version numbers and decimals; the clause end offset is
  `raw.search(/\s*$/)` (trailing-whitespace boundary). Negated clauses become
  exclusions (constraints) and never approved technologies; epistemic negation
  (“not decided”) is uncertainty, not an exclusion; product pricing never becomes
  a project budget.
- `src/engine/evidence/` — two-stage validation: exact offsets **and** semantic
  support (negation targeting, numeric preservation, verbatim key phrases for
  technology/budget/timeline, conditional wording). Failed support downgrades a
  requirement to unclear instead of confirming it.
- `src/engine/questions/` — one question per topic, never re-asks answered topics,
  tags `kind: missing | vague`, orders by scope/cost/timeline impact.
- `src/engine/readiness/` — documented rules only (`docs/scoring-rules.md`);
  optional requirements earn nothing; empty input scores 0.
- `src/services/brief.ts` — confirmed and unclear requirements are separate sections;
  optional items are labelled non-commitments; conditional items enter the checklist
  only as low-priority suggestions.
- `src/App.tsx` — re-analysis merges instead of overwriting: user-edited
  interpretations (matched by evidence offset), user-added requirements, edited
  questions, question removals, checklist state, and `brief.userEdited` briefs.
- `src/storage/` — Zod-validated LocalStorage; corrupt payloads are moved to a
  backup key rather than discarded silently.
- `src/export/` — serializes the **current edited state**, never a stale snapshot.
- UI renders pasted content as React text only — no `dangerouslySetInnerHTML`.

Offsets use JavaScript string indices (UTF-16 code units), not UTF-8 bytes.
The analyzer enforces a 50,000-character input limit.

