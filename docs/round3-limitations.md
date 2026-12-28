# Round 3 — Known Limitations

These are the current boundaries of the BriefReady release candidate. Older
Round 1/2 limitations remain in [`limitations.md`](limitations.md). Verification
counts and corpus results are in [`round3-test-report.md`](round3-test-report.md).

## Extraction and multilingual behavior

- Extraction is deterministic and rule-based, not general language understanding.
  The 13 extraction-language tables cover common requirement patterns, but
  untested phrasing, rare grammar, mixed clauses, and domain-specific terminology
  can still be missed or classified incorrectly.
- Evaluation is finite: the 520-request multilingual corpus and separate
  100-request independent corpus are authored test sets, not representative
  estimates of real-world accuracy. The measured independent result was 98/100
  fully correct. The two divergences are documented in
  [`../evaluation/independent-results.md`](../evaluation/independent-results.md).
- The 520-request benchmark measured budget precision at 77.4% despite 100%
  recall. This means some extracted budget interpretations are unsupported by
  that benchmark's labels; treat generated requirements as reviewable suggestions
  and verify the source evidence before approval.
- Original quotations and offsets are verified for the test cases. This does not
  guarantee correct semantic interpretation of every quoted clause.
- Relative deadlines are not always comparable to calendar dates, and ambiguous
  date formats do not carry inferred calendar context. Conflict detection can
  miss paraphrases with little shared wording; uncertain pairs must remain
  potential conflicts or requests for clarification rather than asserted facts.
- “Full”, “Extract”, and “Detect” language badges describe bounded capabilities,
  not fluent understanding. The exact language and output capabilities are
  documented in [`i18n-capability.md`](i18n-capability.md).

## Conflict and state behavior

- Conflict detection uses normalized wording, numeric/date constraints,
  stakeholder scope, conditions, and polarity. It is not a semantic oracle;
  statements with insufficient shared evidence may not be paired.
- Reopening a resolved conflict restores its rejected statement into the
  reviewable requirement state. The user must resolve it again before it is
  excluded from accepted state. Decisions are persisted locally; clearing
  browser storage or changing browsers loses that local project state.
- Re-analysis and project switching are covered by regression tests, but
  multi-device collaboration and concurrent editing are not supported.

## Scores and generated content

- Readiness measures information completeness against documented criteria. It
  does not predict delivery success, budget sufficiency, or project outcomes.
- Questions, risks, briefs, and checklists are derived from extracted information
  and should be reviewed. Unsupported interpretations must not be approved as
  confirmed requirements.
- Output-language settings use the documented translations and templates;
  untranslated text falls back to English. No external translation service is
  bundled.

## Browser, voice, and export

- Projects are stored locally in the browser. There is no account, cloud sync,
  cross-device backup, or encryption layer.
- Voice behavior depends on secure-context support, browser microphone APIs,
  permission, and speech-recognition availability. Automated tests simulate
  browser APIs; physical microphone hardware, real speech recognition, and
  browser-specific network behavior were not independently tested.
- PDF is produced through the browser's print-to-PDF flow from the generated
  print view. Automated tests cover export content and application behavior,
  not the native print dialog, printer drivers, or glyph rendering across
  operating systems.
- Responsive layouts and browser workflows are covered by Playwright tests, not
  by a physical-device compatibility matrix.
