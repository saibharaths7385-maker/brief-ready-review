# Voice evaluation corpus (BLOCKED — no audio in this workspace)

This directory holds the manifest and the runner for real-speech evaluation. It is
deliberately empty of audio: **no recordings exist in this workspace**, so no
recognition metric has been measured. `src/voice/evaluation.ts` implements and
tests the mathematics (WER, CER, number/date preservation, latency, coverage);
`tests/voice-evaluation.test.ts` proves the maths on synthetic pairs and labels
its output `simulated`.

## Required coverage (from the task specification)

| requirement | target | present | status |
|---|---|---|---|
| single-language samples | 10 per language × 13 languages = 130 | 0 | **BLOCKED** |
| mixed-language samples | 50 | 0 | **BLOCKED** |
| Indian accents / pronunciation variants | included per language | 0 | **BLOCKED** |
| technical terminology | included per language | 0 | **BLOCKED** |
| numbers, currencies, dates, percentages | included per language | 0 | **BLOCKED** |
| negative and conditional requirements | included per language | 0 | **BLOCKED** |

## Manifest format

`corpus.json` (see `corpus.example.json`):

```json
{
  "version": 1,
  "perLanguageTarget": 10,
  "mixedTarget": 50,
  "samples": [
    {
      "id": "hi-001",
      "language": "hi",
      "audio": "hi/hi-001.wav",
      "reference": "बजट बीस हज़ार रुपये है और डिलीवरी पंद्रह जनवरी तक।",
      "tags": ["budget", "date", "indian-accent"]
    },
    {
      "id": "mix-001",
      "language": "hi",
      "mixed": true,
      "languages": ["hi", "en"],
      "audio": "mixed/mix-001.wav",
      "reference": "I need an attendance website, budget twenty thousand hai, Kannada support ಬೇಕು."
    }
  ]
}
```

Rules for anyone filling this in:

1. `reference` is a **hand transcription of what was actually said** — not what the
   recogniser returned, and not a cleaned-up version. Figures and dates are written
   in digits in the reference (`20,000`, `15 January 2027`) because
   `numbersPreserved`/`datesPreserved` compare digit forms; word-error-rate still
   counts a spoken numeral against a digit form, which is the honest comparison.
2. Every recording needs written permission from the speaker for testing use.
3. A sample may not be reused to inflate a count; `id` must be unique.
4. Do not commit audio larger than 5 MB per file; keep the corpus out of the zip.

## Running it (once audio exists)

```bash
node scripts/voice-eval.mjs voice-evaluation/corpus.json --source real
```

The runner refuses to write results when the manifest is incomplete, and labels
every output with its source. A result file with `"source": "simulated"` is never
recognition accuracy.
