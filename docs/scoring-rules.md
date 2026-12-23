# Readiness scoring rules (complete documentation)

The readiness score measures **information completeness only**. It is never a probability
of project success. Every rule below is implemented in `src/engine/readiness/index.ts`
and covered by `tests/readiness.test.ts`.

## Principles

1. Only **confirmed, client-sourced, non-optional** requirements earn points.
2. Optional requirements never increase completeness.
3. Empty input scores **0**, not a default bonus.
4. Unresolved critical information gaps and unclear requirements subtract points.
5. The final score is clamped to the range 0–100.
6. Every point not earned appears in the `deductions` list with its explanation.

## Criteria — 100 possible points

| # | Criterion | Possible | Earned when |
|---|---|---|---|
| 1 | Objective clarity | 15 | A confirmed, non-optional `objective` requirement exists (15), else 0 |
| 2 | Scope clarity | 20 | Confirmed constraint or deliverable = 20; else ≥3 confirmed features/pages/functional = 10; else 0 |
| 3 | Feature detail | 15 | ≥3 confirmed non-optional features/pages/functional = 15; 1–2 = 8; 0 = 0 |
| 4 | Budget availability | 10 | A confirmed, non-optional `budget` requirement exists |
| 5 | Timeline clarity | 10 | A confirmed, non-optional `timeline` requirement exists |
| 6 | Acceptance criteria | 15 | A confirmed, non-optional `acceptance` requirement exists |
| 7 | Ambiguity | 10 | **0 when no requirements exist at all** (empty input = 0). Otherwise `10 − 2 × (vague phrase count)`, floored at 0 |
| 8 | Project context | 5 | A confirmed audience or platform requirement exists |

`possible` values always sum to exactly 100 (asserted by test).

## Penalties — subtracted after the criteria total

| Penalty | Calculation | Cap | Rationale |
|---|---|---|---|
| Critical information gaps | −3 points each | −15 | Context-specific essentials (e.g. mobile OS, dashboard data sources, acceptance criteria) that remain unanswered |
| Unclear client requirements | −2 points each | −10 | Unresolved uncertainty the client must clarify before the brief is trustworthy |

```
score = clamp(0, 100, criteria_total − critical_penalty − unclear_penalty)
```

## Worked examples

| Input | Criteria | Penalties | Score |
|---|---|---|---|
| Empty (`calculateReadiness([], [], [])`) | 0 (ambiguity credit withheld) | 0 | **0** |
| Objective only, not optional | 15 + 10 (ambiguity) = 25 | 0 | **25** |
| Same, but objective marked optional | 0 + 10 = 10 | 0 | **10** (optional earns nothing) |
| Full message: objective, constraint, 3 features, budget, timeline, acceptance, audience | 100 | 0 | **100** |
| Full message + 2 critical gaps | 100 | −6 | **94** |
| Full message + 1 unclear requirement | 100 | −2 | **98** |
| Full message + 3 vague phrases | 94 (ambiguity 4) | 0 | **94** |
| Empty + 20 critical gaps | 0 | −60 | **0** (clamped, never negative) |

## What the score is not

- Not a prediction of on-time delivery, quality, or client satisfaction.
- Not comparable across projects with different tracked-topic sets beyond the documented rules.
- Not a substitute for reading the original message: review `deductions` and the
  clarification questionnaire before sharing a brief.

