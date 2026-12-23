# Competition submission description

BriefReady turns incomplete client requests into traceable project briefs. It preserves
the original message, separates evidence-backed requirements from unclear or missing
information, generates prioritized clarification questions, and provides an editable
brief, deliverables checklist, and explainable readiness score.

**How it works.** A deterministic, offline analysis engine splits the message into
clauses with exact UTF-16 offsets, classifies project context across ten project types,
extracts objectives, features, finance (currency, decimals, ranges, limits, recurring
costs, payment terms — while never mistaking product pricing for a project budget),
deadlines (including relative ones, preserved without inventing dates), technologies,
integrations, exclusions, and acceptance criteria. Every confirmed requirement carries
an exact quotation that must pass both substring and semantic validation; anything that
fails is shown as unclear, never as a commitment.

**What the user gets.** A three-panel analysis studio (original request with live
evidence highlighting · analyzed requirements with completeness visualization ·
evidence detail, readiness, prioritized questions, risks), plus an editable brief whose
confirmed and unclear requirements are listed separately, a checklist that excludes
optional items, and exports in Markdown, TXT, JSON, questionnaire, checklist, and
print-to-PDF formats.

**Honesty by design.** The readiness score is a documented 100-point
information-completeness measure with explicit penalties for critical gaps and unclear
requirements — not a prediction of success (full rules in `docs/scoring-rules.md`).
Clarification questions are deduplicated, never re-ask what the client already
answered, and are ordered by impact on scope, cost, and timeline. User edits are
preserved across re-analysis.

**Verified results** (2026-12-22, Node v20.20.2): 203/203 unit and integration tests
pass; production build passes; the Playwright browser workflow passes end-to-end
through file export. On an independent dataset of 20 realistic client requests with 87
hand-written expected requirements, the engine measured precision 1.000, recall 1.000,
F1 1.000, and evidence correctness 1.000 — measured on every test run, never
hardcoded. Details: `docs/test-report.md`.

**Privacy.** Analysis runs entirely in the browser; there are no network calls,
accounts, servers, or paid APIs. Projects live in LocalStorage (not encrypted — export
backups regularly).

**Entry.** CodeUnited India · Team M.S · Participant Sai Bharath S. Round 3
(Requirement Conflict Intelligence, Scope Change Tracker, Interactive Clarification
Engine) is specified in `docs/round3.md` and reserved, not implemented.

