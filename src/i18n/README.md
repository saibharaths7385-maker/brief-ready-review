# src/i18n/ — modular language layer

| File | Role |
|---|---|
| `index.tsx` | `I18nProvider`/`useT`, `CATALOGS {en, hi, kn}`, `translate`/`translateOr` (locale first, visible-English fallback — never raw keys), `LOCALES` with capability levels, `capabilityLabel`. |
| `hi.ts` | Hindi catalog — pure data: UI strings, `missing.*`/`ambiguous.*`/`responsibility.*` question templates, `brief.section.*`/`brief.label.*`. |
| `kn.ts` | Kannada catalog — question + brief templates (capability "Extract": interface chrome stays English). |
| `detect.ts` | `detectLanguage` (script ranges + stopword heuristics, danda-safe) and `extractionSupported` (`en/unknown/hi/kn/mr`). |

## Capability levels (honesty contract, asserted in tests)

`full` (interface + extraction: `en`, `hi`) · `extract` (extraction rules:
`kn`, `mr`) · `ui` (interface only — none currently) · `detection` (everything
else: `te/ta/ml/bn/gu/ar/es/fr/de`). The Topbar badge, Settings matrix and the
engine's actual behaviour must always agree — see `docs/i18n-capability.md`.
