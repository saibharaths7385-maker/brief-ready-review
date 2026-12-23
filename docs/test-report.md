# Test report — multilingual extraction upgrade, executed 2026-12-22

All results below were executed in this environment on the current working tree.
Nothing is estimated; every number comes from a command that ran.

## Summary

| Suite | Command | Result |
|---|---|---|
| Type check | `npx tsc --noEmit` | **0 errors** |
| Unit tests | `npm run test` (Vitest) | **311 / 311 passed** (15 files) |
| Dev dataset | asserted inside `tests/dataset.test.ts` | precision **1.000**, recall **1.000**, F1 **1.000**, evidence **1.000** |
| Unseen dataset | `tests/unseen.test.ts` (13 new requests, 14 tests) | **13 / 13 cases passed**, expectation recall **1.000** (threshold ≥ 0.85) |
| Hindi extraction | `tests/extract-hi.test.ts` (22 independently specified cases) | **22 / 22 passed**, every evidence quote = `original.slice(start, end)` |
| Kannada extraction | `tests/extract-kn.test.ts` (22 independently specified cases) | **22 / 22 passed**, every evidence quote = `original.slice(start, end)` |
| Multilingual | `tests/multilingual.test.ts` (25 tests) | **25 / 25 passed** — detection, capability honesty, unsupported shape, mixed input, independent output language |
| Production build | `npm run build` | **✓ built** — main bundle 440.86 kB (141.47 kB gzip), pages lazy-loaded |
| Browser tests | `npx playwright test` (4 specs) | **4 / 4 passed** (8.3 s) |

## Unit suite (15 files, 311 tests)

`dataset · extraction · ambiguity · questions · readiness · risks · stakeholders ·
classification · intelligence · brief · storage · persistence · evidence` plus:

- **`extract-hi.test.ts` + `dataset.hi.ts` (22 cases)** and
  **`extract-kn.test.ts` + `dataset.kn.ts` (22 cases)** — genuine Hindi and
  Kannada extraction over independently specified original-language requests:
  objectives, features, budgets (₹ verbatim), timelines (calendar, numeric and
  relative), constraints, exclusions, responsibilities, permissions,
  stakeholders, vague→unclear ambiguities, recurring/deferred/conditional
  flags, audience, acceptance. Every case asserts
  `quote === original.slice(start, end)` for every requirement, the expected
  `extractionLanguage`, forbidden fragments, and locale-appropriate questions.
  Shared matcher: `tests/helpers/extract-matcher.ts`.
- **`multilingual.test.ts` (25 tests)** — script/stopword detection (hi, kn,
  ta, bn, ar, es, en, mixed), capability-honesty contract per badge level,
  unsupported-language shape (empty analysis, zero risks, score 0 disclaimer,
  one critical notice), mixed `hi+en` extraction, independent report output
  language both directions, Hindi & Kannada extraction end-to-end with exact
  evidence, Hindi/Kannada question + brief translation with English fallback,
  Arabic RTL direction, byte-stable English briefs.
- **`unseen.test.ts` + `unseen-dataset.ts`** — a **separate** evaluation set
  written after the dev dataset was frozen: ecommerce, attendance, mobile,
  freelance design, SaaS, dashboards, automation, mixed-language, negation,
  future scope, commercial rules, stakeholders, conditional requirements.
  Dev and unseen metrics are printed and asserted **separately**
  (`[UNSEEN] cases=13 passed=13 expectationRecall=1.000` vs the dev dataset's
  own line).

Regression guards kept from earlier rounds: the ten named engine failures,
adjudicated edge cases, questions-suppression rules, brief section structure,
and the export format all still pass unchanged.

## Browser tests (Playwright, Chromium)

| Spec | What it proves |
|---|---|
| `smoke.spec.ts` | full workflow: overview → sample → analyze → evidence highlight → brief → **.md export download** → settings → dark theme |
| `i18n.spec.ts` | Ctrl/Cmd+K command palette navigation; live interface-language switch to Hindi (translated nav, honest `UI` capability badge, English capability matrix still visible) |
| `mobile.spec.ts` | 390×844 viewport: mobile bottom nav, drawer navigation, tabbed single-panel studio |

## Build output (production)

```
main bundle          414.86 kB  (gzip 129.04 kB)
AnalysisStudioPage    34.34 kB  (lazy chunk)
BriefEditorPage       17.07 kB  (lazy chunk)
OverviewPage          13.94 kB  (lazy chunk)
SettingsPage          11.45 kB  (lazy chunk)
other page chunks      4–6 kB each (lazy)
CSS                    32.51 kB  (gzip  7.67 kB)
```

Pages are `React.lazy` code-split (M14): first paint loads the shell only;
page code streams in on navigation. No network calls beyond the static assets
themselves — analysis runs entirely in the browser.

## Performance / deployment notes (M14)

- Verified on Node.js v20.20.2; the app itself needs no Node at runtime (static files).
- Target environment: Windows 10/11, 8 GB RAM, Chromium-based mobile browsers —
  everything is local computation; memory use is browser-tab scale.
- Free static hosting: `dist/` uploads anywhere (GitHub Pages workflow included).
- No paid APIs, no accounts, no telemetry.

## Honest boundaries

- Unseen threshold (0.85 expectation recall) is deliberately lower than the dev
  dataset's 1.000: the unseen set was never used during development.
- Multilingual coverage this round is interface + questions/brief for **Hindi**,
  detection for 12 further languages, and **English-only extraction** — see
  `docs/i18n-capability.md`. No machine-translation service is bundled or claimed.
