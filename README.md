# <img src="icons/icon128.png" width="32" alt=""> Cipher

[![test](https://github.com/real-dhruv/cipher/actions/workflows/test.yml/badge.svg)](https://github.com/real-dhruv/cipher/actions/workflows/test.yml)

**Use ChatGPT or Claude on confidential spreadsheets, without the spreadsheet ever leaving your computer.**

Finance teams want frontier AI, but company policy says confidential data can't go to it. Cipher splits the
job in two: **the AI plans, your computer computes.** The AI only ever sees generic column labels and your
question; it writes a calculation plan in a tiny, checkable language; Cipher validates that plan and runs it
locally with exact money arithmetic. Your rows, names, numbers, file names and results never leave the device.

It's a Chrome/Edge extension that works on top of the normal chatgpt.com and claude.ai pages.

<p>
  <img src="docs/1-columns.png" width="260" alt="Label each column with a generic role; only labels are sent">
  <img src="docs/2-question.png" width="260" alt="Names and numbers in the question become placeholders kept on the computer">
  <img src="docs/3-result.png" width="260" alt="Exact result computed locally, each row traceable to source rows">
</p>

<sub>Real extension UI with synthetic data. Left → right: label your columns · the question is checked and
names/numbers are swapped for placeholders that stay local · exact result, computed on your computer, with source rows.</sub>

## How it works

```mermaid
sequenceDiagram
  autonumber
  actor You
  box rgb(236,253,243) Your computer — nothing in here is sent
    participant Panel as Cipher panel
    participant Gate as Gate & plan checker
    participant Engine as Local engine
  end
  participant AI as ChatGPT / Claude
  You->>Panel: sales.xlsx + "gross margin by region for FY25"
  Panel->>Gate: question + column labels (never rows)
  Gate->>AI: fixed template + labels + word-checked question
  AI-->>Gate: plan: JSON using 10 allowed operations
  Gate->>Engine: plan, only if every part validates
  Engine-->>You: exact result + the source rows behind each number
```

| | |
|---|---|
| **Sent to the AI** | A fixed instruction template · generic labels you chose (`t1 (sales): date(date), revenue(money)…`) · your question, only if every word is on a closed finance word list. `"Quoted names"` and numbers become `{T1}`/`{N1}` placeholders. |
| **Never sent** | Rows, values, header names, file/sheet names, row counts, results, errors that depend on data. |
| **What the AI can ask for** | `filter` `group` `derive` `period` `sort` `limit` `select` `join` `match` `dupes`. No code, SQL, URLs or files; it can't even invent values, only refer to your placeholders. |
| **What runs locally** | Exact fixed-point money (no floats), fiscal years (Apr–Mar by default), one-to-one reconciliation that flags ambiguous matches instead of forcing them, mixed-currency refusal, blanks and divide-by-zero reported, every result row traceable to source rows. |

## Results

**Do frontier models actually write correct plans from labels alone?** Measured on 29 finance questions over
synthetic sales, expense, bank/ledger and payment data, with answers computed by separate code (not Cipher's
engine), through the real gate → model → checker → engine path:

| | Claude Opus 5.5 | GPT-5.6-Sol |
|---|---|---|
| v0, first build | 23/29 | 22/29 |
| v1, + `period`, placeholder `limit`, safe literals, worked example | 27/29 | 27/29 |
| v2, + finance recipes, table kinds | **29/29** | **28/29** |
| v2 on **10 held-out questions** written after all tuning | **10/10** | **10/10** |

In v2, every plan from both models was valid on the first try. Across all runs no model produced an unknown
operation or anything the checker had to block for safety; early failures were missing language features,
and the one v2 miss was a genuinely ambiguous question. Details: [`eval/results/`](eval/results/).

**Live:** on logged-in **claude.ai** and **chatgpt.com** (and the free logged-out ChatGPT), Cipher's send/read
logic got correct plans whose local results matched the independent answers exactly.

## Quick start

1. Clone this repo. In `chrome://extensions` (or `edge://extensions`) turn on **Developer mode** → **Load unpacked** → choose the folder.
2. Open chatgpt.com or claude.ai and click the Cipher icon to open its side panel. Switch it **On**.
3. Add an Excel/CSV file, say what each column is, and ask a question.

Try it with the synthetic files the tests generate, never with real confidential data until your company has
approved it. If the chat site changes its page and auto-send stops working, **Do it by hand** (copy prompt → paste
reply) always works.

Privacy policy: [PRIVACY.md](PRIVACY.md). Chrome Web Store submission kit (listing text, permission
justifications, store images): [store/](store/). Build the upload with `npm run package`.

## Design ideas worth stealing

- **Allowlist, not redaction.** Most "private AI" tools send your data and try to scrub secrets out. Cipher builds
  the outgoing text only from things that were never secret: a fixed template, a fixed label vocabulary and a
  closed word list. An unknown word blocks the question; it isn't guessed at.
- **A testable privacy property.** For the same question and labels, the outgoing prompt is byte-for-byte identical
  whatever data is loaded ([`test/core.test.js`](test/core.test.js) checks this with planted canary values).
- **A language, not code.** The model composes 10 typed operations; a strict checker rejects anything else. The
  model can't run code, can't reach files and can't introduce numbers of its own.
- **Data-free repair.** If a plan breaks a rule, only the checker's message goes back, and the checker never sees
  data. Errors that depend on data (e.g. mixed currencies) are shown to you and never sent.
- **The page can't see your data either.** The panel is an extension page the chat site can't read, its CSP is
  `connect-src 'none'` (it cannot make network requests at all), and the chat box is locked while Cipher is on.

## Repo map

| | |
|---|---|
| [`core/gate.js`](core/gate.js) | Word check, placeholders, and the only code that builds outgoing text |
| [`core/plan.js`](core/plan.js) | Plan language checker (strict keys, types, references, limits) |
| [`core/engine.js`](core/engine.js) | Local execution: exact money, fiscal periods, joins, reconciliation, provenance |
| [`panel.js`](panel.js) · [`content.js`](content.js) | Side panel UI · the small script on chatgpt.com/claude.ai that sends and reads |
| [`eval/`](eval/) | Benchmark (29 + 10 held-out), independent ground truth, runner for real models |
| [`test/`](test/) · [`e2e/`](e2e/) | Core tests · the real extension in Chromium against a fake chat page; screenshot and store-image generators |
| [`store/`](store/) · [`PRIVACY.md`](PRIVACY.md) | Chrome Web Store kit · privacy policy |

```
npm test         # privacy invariance, word gate, 5 finance workflows, hostile plans
npm run e2e      # real extension end to end incl. a repair round (first: npx playwright install chromium)
npm run eval -- --tag mytag [--set heldout] [--models claude-opus,gpt-5.6-sol]   # needs the claude / codex CLIs
```

## Honest limits

- **The question itself is sent.** Its wording shows what you're analysing (e.g. "duplicate payments"), just
  never your data. The word list stops accidents, not a determined insider.
- **Cipher doesn't make a banned tool allowed.** If your company forbids ChatGPT/Claude or personal accounts,
  this doesn't change that. It isn't legal or compliance advice and isn't company-wide DLP.
- **Site terms.** An extension reading AI replies from the page may conflict with OpenAI's and Anthropic's
  consumer terms on automated extraction. "Do it by hand" avoids it.
- **Live testing scope.** The send/read logic was run inside the real pages; the packaged extension itself has been
  tested end to end against a fake chat page (`npm run e2e`). The eval used the `claude`/`codex` CLIs, and web
  model behaviour can differ.
- Synthetic data only so far; no independent security review. Excel/CSV only; formulas are read as their last
  saved value, never recalculated.

## Engineering log: what testing against the real sites found

Things the fake test page couldn't show, each found live and fixed:

- Logged-out ChatGPT's chat box is a plain `textarea`; logged-in it's a rich editor with a button labelled just "Send".
- Replies don't always arrive as a code block, so Cipher reads the text after an end marker it adds to every prompt.
- Half-streamed text could look like a finished plan; now only a complete top-level `{steps}`/`{error}` object counts.
- claude.ai turns a long *paste* into a file attachment. Cipher now inserts text as typed input, and refuses to press
  send unless the box holds exactly its own prompt.
- The free ChatGPT model declined questions it could answer until the prompt included short finance recipes.

## License

[MIT](LICENSE). Bundles [SheetJS](https://sheetjs.com) (Apache-2.0, see [`vendor/LICENSE-SheetJS.txt`](vendor/LICENSE-SheetJS.txt)).
