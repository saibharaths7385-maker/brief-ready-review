# Voice language capabilities

Thirteen languages, three separate questions per language, three separate answers.
The matrix lives in code (`src/voice/languages.ts`) and every row is executed by
`tests/voice-languages.test.ts`, so this page cannot drift from the product.

- **Manual selection** — the reviewer chooses the language for the recogniser. True
  for all thirteen.
- **Interpreter** — the request interpreter reads *text* in this language,
  including romanised spelling typed by a reviewer. Nine of thirteen.
- **Recognition** — performed by the browser. Recorded as `provider-dependent`
  everywhere: the browser may refuse a tag, and this build has measured no
  recognition accuracy (no reference audio exists here).

Automatic language identification and provider code-switching are **not claimed**.
The Web Speech API recognises one language per session; what this product detects
is the language *mix in the text*, after the words exist.

| language | tag | manual selection | interpreter | recognition | notes |
|---|---|---|---|---|---|
| English | `en-IN` | yes | yes | provider-dependent | baseline for every rule |
| Hindi | `hi-IN` | yes | yes | provider-dependent | चाहिए / nahi chahiye, bees hazaar |
| Kannada | `kn-IN` | yes | yes | provider-dependent | ಬೇಕು / beku, ಬೇಡ / beda |
| Tamil | `ta-IN` | yes | yes | provider-dependent | வேண்டும் / venum, வேண்டாம் / venda |
| Telugu | `te-IN` | yes | yes | provider-dependent | కావాలి / kavali, వద్దు / vaddu |
| Malayalam | `ml-IN` | yes | yes | provider-dependent | വേണം / venam, വേണ്ട / venda |
| Marathi | `mr-IN` | yes | yes | provider-dependent | हवे / havi, पाहिजे / pahije, नको / nako |
| Bengali | `bn-IN` | yes | yes | provider-dependent | lagbe / dorkar / chai na |
| Gujarati | `gu-IN` | yes | yes | provider-dependent | joiye / nathi joiye |
| Arabic | `ar-AE` | yes | **no** | provider-dependent | transcript kept verbatim; RTL layout is covered separately |
| Spanish | `es-ES` | yes | **no** | provider-dependent | transcript kept verbatim |
| French | `fr-FR` | yes | **no** | provider-dependent | transcript verbatim |
| German | `de-DE` | yes | **no** | provider-dependent | transcript verbatim |

## What "interpreter: yes" means, and what it does not

Means: the deterministic reading finds the project, the budget, wanted features,
exclusions and conditions in that language, in native script **and** romanised
spelling, without changing a character of the transcript. Nine sentences are
executed in `tests/voice-languages.test.ts`, one per readable language, each
asserting the project, the amount and at least one exclusion.

Does not mean: that the browser will transcribe that language well, that accuracy
has been measured, or that a Hindi speaker's Kannada will be recognised. Those are
recognition questions and they are BLOCKED until there is audio.

## Per-language coverage of the interpreter

| language | project | budget | exclusion | romanised numerals |
|---|---|---|---|---|
| English | yes | yes | yes ("but no online payments") | — |
| Hindi | yes | yes | yes | yes (bees/das/pandrah hazaar) |
| Kannada | yes | yes | yes | partially (digits, English scale words) |
| Tamil | yes | yes | yes | partially |
| Telugu | yes | yes | yes | partially |
| Malayalam | yes | yes | yes | partially |
| Marathi | yes | yes | yes | partially |
| Bengali | yes | yes | yes | partially |
| Gujarati | yes | yes | yes | partially |

"Partially" is deliberate: romanised numeral words are mapped for Hindi and for
English scale words; for the other languages a spoken numeral must arrive as
digits or as an English scale word to be read. Numbers that cannot be interpreted
are left in the transcript, never guessed — see
`VOICE_BENCHMARK_RESULTS.json` → `accuracy.status: BLOCKED`.

## How the product states this to a reviewer

`languageDisclosure(code)` is rendered under the speech-language selector:

> Kannada is read by the request interpreter in native script and romanised form.
> Recognition itself is performed by your browser, which may refuse this language.

> Arabic transcription depends on your browser. The request interpreter does not
> extract from Arabic text yet, so the transcript is kept verbatim.

If the recogniser does not advertise the selected tag, the panel says it cannot
claim support it has not verified, and offers the typed path.
