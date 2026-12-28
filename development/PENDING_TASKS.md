# Pending tasks (ordered, with exact next action)

Updated 2026-12-26 · commit `0146408` (Round 3 corrective round)

## Voice module — permanent tasks (added by the second master prompt, never removed)

V01–V15 are listed in `MASTER_REQUIREMENTS.md` and `COMPLETION_MATRIX.json`.
Nothing below replaces or reorders the earlier P-tasks; the two lists run in
parallel and both must reach their gate.

**Done and proven this round:** V01, V02, V05, V06, V10, V11 (unit + e2e tests
listed per task in MASTER_REQUIREMENTS.md).

**Done and proven:** W01–W08, W10–W13. Unit **731/731** (45 files), browser
**44/44**, voice-only unit **165/165** (13 files).

**This round (from the reported review):** the speech reading now reaches the
requirement engine (B-31), cancellation and startup races are closed (B-28…B-30),
the panel releases the microphone on close, navigation and a late permission
(B-32, B-33), a dictated answer is validated and summarised as speech (B-34), and
a saved scope change keeps its disposition flags (B-35).

**Round 3 corrective round (2026-12-26):** the two defects found by independent
testing are closed — exclusions 130/195 → **195/195**, feature markers 690–720/1014
→ **1014/1014** — together with a fifth defect class found while fixing them
(negation matching inside ordinary words) and the HTML export gap (B-40…B-45). The
evaluation now measures exact excluded entities, leaks, fabrication and exact
evidence offsets. Unit **926/926** (56 files), browser **46/46**.

**Next actionable, in order:**

- **W09 / V13 — real-audio evaluation (BLOCKED).** Nothing can be measured until
  recordings exist. Next action for whoever unblocks it: add WAVs plus a
  hand-written `corpus.json` under `voice-evaluation/`, then
  `node scripts/voice-eval.mjs voice-evaluation/corpus.json --source real` and
  aggregate with `summarise()` from `src/voice/evaluation.ts`.
- **V12 — performance measurement (BLOCKED on hardware).** Needs an 8 GB machine
  and a real provider session; record first-partial and final-segment latency.
- **Interpreter coverage for ar/es/fr/de.** Currently deliberate: transcripts are
  kept verbatim and `languageDisclosure()` says so. If the product must extract
  from those languages, that is a new feature with its own tests — not a bug.
- **Romanised numerals beyond Hindi.** Kannada/Tamil/Telugu/Malayalam/Marathi/
  Bengali/Gujarati currently need digits or an English scale word. Next action:
  extend `ROMANISED_NUMERALS` per language with a test per language that also
  proves an unrelated English word is not read as a number.
- **Interface translations.** 3 of 13 locales have catalogs (en, hi, kn); the rest
  fall back to English. Next action: author one catalog at a time and add a test
  that asserts key parity with `en` for each locale added — do not machine-fill.
- **P-tasks unchanged:** P1-02 corpus, P1-04 catalogs, P2-01 shells, P2-03 Arabic
  RTL, P5-01 document sync; P3-01 and P7-01 remain externally BLOCKED.

## Blocked (cannot be completed here)

1. **P3-01 authenticated mode** — needs Supabase URL + anon key and a database to apply migrations and test RLS with two accounts. Do not simulate with LocalStorage.
2. **P7-01 deployment** — needs a Vercel token. `briefready-ms.vercel.app` still serves Round 2.

## Next actionable, in execution order

3. **P1-02** — Build `evaluation/` corpus: 13 languages x 30 labelled + 10 unseen (>=520). Runner writes MULTILINGUAL_EVALUATION_RESULTS.json with precision/recall/F1 per language, evidence-integrity %, budget/date accuracy, conflict precision/recall, timings.
   - next action: Start with `evaluation/corpus/en.ts` + runner, then one file per language.
4. **P0-08** — Module-by-module audit table (detection, extraction, classification, conflicts, scope, clarity, readiness, brief, exports) with one probe each.
   - next action: Write `development/AUDIT_P0_08.md`; open a task per defect found.
5. **P1-03** — Romanised/Hinglish suite: **IN PROGRESS** — `tests/romanised.test.ts` (10 tests, 20 labelled requests) written; detection now reports romanised hi/ta/te and the studio discloses that English rules ran. Remaining: Devanagari-free Romanised **Marathi/Bengali/Gujarati/Kannada** markers, and romanised *speech* accuracy (BLOCKED with V13).
6. **P4-01** — Export shaping: **PARTIAL** — `src/export/csv.ts` (BOM + RFC 4180) and `src/export/html.ts` (UTF-8, `dir=rtl` for Arabic, HTML-escaped) added with `tests/export-multilingual.test.ts` (6) and a download e2e; CSV/HTML buttons in Deliverables. Remaining: inspect a printed PDF of the HTML export by eye (headless print is not a shaping proof).
7. ~~**P2-02** — Analysis Studio bottom navigation~~ — **DONE**: sticky `nav[aria-label="Studio panels (bottom)"]` with panel buttons, `aria-current` and back-to-top; proven by `e2e/mobile.spec.ts` "P2-02".
8. **P1-04** — Report/interface catalogs for bn, gu, ar, es, fr, de (brief section titles + question templates).
   - next action: `src/i18n/<code>.ts`; capability badge stays 'Extract' until the catalog is complete.
9. **P2-01** — Account + workspace UI shells bound to the (blocked) backend; guest mode untouched.
   - next action: Only build once P3-01 has credentials, otherwise the UI would promise what the backend cannot enforce.
10. **P5-01** — Remaining documents: SECURITY, DATABASE_SCHEMA, API_DOCUMENTATION, FINAL_TEST_REPORT, ROUND3_VERIFICATION, BENCHMARK_REPORT, USER_GUIDE, FINAL_DEMO_SCRIPT, KNOWN_LIMITATIONS.
   - next action: Keep in sync with code; no claim without a test behind it.

## After the final completion round (`3436d2a`)

Still open, with the reason each is open:

1. **Full interface translation for 11 locales** (PARTIALLY IMPLEMENTED) — core
   shell only. 37 of 120 keys; `kn` has 67. Next: author the remaining keys per
   locale, keeping the parity test green.
2. **Per-language report templates** (PARTIALLY IMPLEMENTED) — brief section
   titles are English outside en/hi/kn.
3. **Deferred engine chunk** (PENDING) — the engine is a cacheable chunk but is
   still fetched at startup.
4. **Real-audio speech benchmarks** (BLOCKED) — 0 recordings; the runner refuses
   to write numbers without audio.
5. **8 GB Windows performance** (BLOCKED) — no such machine.
6. **Supabase workspace, roles, tenant isolation, authz tests** (BLOCKED) — no
   credentials; plan in `DEPLOYMENT_GUIDE.md` §5; nothing fabricated.
7. **Public deployment** (BLOCKED) — no URL opened, so no deployment is claimed.
8. **Known quality gaps** from the corpus — ta feature recall 41.0%, exclusion
   detection 62.5% in te/ml/mr, conflict precision 53.8% in kn/ar.
