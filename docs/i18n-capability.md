# Multilingual capability matrix (honest, this round)

Three different things are often confused. BriefReady keeps them separate:

1. **Interface language** — which language the buttons/menus are shown in.
2. **Detection** — identifying what language a pasted request is written in.
3. **Extraction** — actually parsing requirements out of that language.

**A translated interface is NOT a multilingual engine.** The table below states
exactly what each language gets today.

## Matrix

| Language | Interface | Detection | Extraction rules | Brief / questions | Notes |
|---|---|---|---|---|---|
| English `en` | ✓ full | ✓ ascii/stopwords | ✓ full (the engine's source language) | ✓ full | reference language |
| हिन्दी Hindi `hi` | ✓ translated | ✓ Devanagari script | ✗ none (English rules only) | ✓ section titles, labels & fixed question templates translated | non-English input raises a **critical** “extraction unavailable” clarification question instead of silently returning nothing |
| ಕನ್ನಡ `kn` · తెలుగు `te` · தமிழ் `ta` · മലയാളം `ml` · मराठी `mr` · বাংলা `bn` · ગુજરાતી `gu` | English | ✓ Unicode script | ✗ none | English | detection-only: the studio shows “Detected language: …” and the honest notice |
| العربية `ar` `rtl` | English | ✓ Arabic script | ✗ none | English titles; brief `dir=rtl` set when chosen | RTL layout ready; no Arabic catalog yet |
| Español `es` · Français `fr` · Deutsch `de` | English | ✓ stopword heuristics | ◐ shared Latin patterns apply partially — **not** validated per-language | English | shown as “Rules” capability |
| any other | English | ✗ not detected | ✗ none | English | falls back visibly to English |

Capability badges in the language menu mean exactly:
**Full** = interface + extraction · **UI** = interface translated only ·
**Rules** = shared Latin rules partially apply · **Detect** = detection only.

## What is guaranteed

- Original client quotations are **never translated or altered** — evidence stays
  in the source language; Hindi briefs label it `स्रोत: “…”`.
- Mixed-language input is flagged (`mixed: true`), not silently assigned.
- Numbers, dates, currencies, product names and code identifiers are preserved
  as written (only UI chrome and fixed templates are localised).
- Missing translations fall back to **visible English**, never to raw keys or to
  a machine guess. No translation API is called; the core app works offline.
- The English engine and its 1.000-score dev dataset are untouched by the
  translation layer.

## Planned next (not implemented, not promised)

Devanagari extraction rules, per-language validation corpora for `es/fr/de`,
and optional local-LLM translation providers are documented ideas only — see
`docs/limitations.md`.

