<p align="center">
  <img src="docs/hero.png" alt="Cipher. Ask AI. Keep your data." width="100%">
</p>

<p align="center">
  <b>ChatGPT and Claude write the plan. Your laptop runs it. Your spreadsheet never leaves.</b>
</p>

<p align="center">
  <a href="https://github.com/real-dhruv/cipher/actions/workflows/test.yml"><img src="https://github.com/real-dhruv/cipher/actions/workflows/test.yml/badge.svg" alt="tests"></a>
  <img src="https://img.shields.io/badge/eval-29%2F29%20Claude%20·%2028%2F29%20GPT-15803d" alt="eval">
  <img src="https://img.shields.io/badge/servers-0-15803d" alt="servers: 0">
  <img src="https://img.shields.io/badge/Chrome-Manifest%20V3-15803d" alt="Manifest V3">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-15803d" alt="MIT"></a>
</p>

<p align="center">
  <img src="docs/demo.gif" alt="Left: the only text the AI chat receives, column labels and a question with the customer name replaced by {T1}. Right: the Cipher panel computing exact margins locally." width="100%">
  <br><sub>The real extension and the real text it sends. Synthetic data; the AI's reply was stubbed for this recording.</sub>
</p>

## Pasting your file into ChatGPT vs. Cipher

| | Paste the spreadsheet | Cipher |
|---|:-:|:-:|
| The AI sees your rows | Yes | **Never** |
| Client names and amounts | Sent | **Stay as `{T1}`** |
| The maths | The model's guess | **Exact, on your laptop** |
| Where each number came from | You hope | **Click a row, see its source rows** |

## How it works

1. **Drop in a spreadsheet.** It stays on your computer.
2. **Ask in plain words.** The AI sees only column labels and your question. Names and numbers become placeholders.
3. **Get exact answers.** The AI writes a plan, Cipher checks it and runs it locally. Every number traces back to its rows.

## Proof

| | Claude Opus 5.5 | GPT-5.6-Sol |
|---|:-:|:-:|
| 29 finance questions | **29/29** | **28/29** |
| 10 questions it had never seen | **10/10** | **10/10** |
| Unknown or unsafe operations attempted | **0** | **0** |

Also tested live on **chatgpt.com** and **claude.ai**: both returned correct plans, and the local answers matched
independently computed ones exactly.

## Install

1. Download [**cipher-0.2.1.zip**](https://github.com/real-dhruv/cipher/releases/latest) and unzip it. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, pick the folder.
2. Open chatgpt.com or claude.ai, click the Cipher icon, switch it **On**.
3. Add an Excel or CSV file and ask.

---

<details>
<summary><b>What exactly is sent to the AI?</b></summary>

<br>

| Sent | Never sent |
|---|---|
| A fixed instruction text, the same for everyone | Rows, cell values, results |
| Generic labels you chose: `t1 (sales): date(date), revenue(money)…` | Your column names, file and sheet names, row counts |
| Your question, **only if every word is on a closed finance word list**. `"Quoted names"` and numbers become `{T1}`/`{N1}` | Anything that depends on your data, including errors |

You can read the exact text under **"Exactly what will be sent to the AI"** before sending. For the same
question and labels, it is byte-for-byte identical whatever data is loaded; a test checks this with planted
canary values. Full detail: [PRIVACY.md](PRIVACY.md).
</details>

<details>
<summary><b>Why can't the AI leak or break anything?</b></summary>

<br>

- **Allowlist, not redaction.** Most "private AI" tools send your data and try to scrub secrets out. Cipher builds
  the outgoing text only from things that were never secret. An unknown word blocks the question; it isn't guessed at.
- **A language, not code.** The AI composes 10 typed operations (`filter` `group` `derive` `period` `sort` `limit`
  `select` `join` `match` `dupes`). A strict checker rejects anything else. No code, SQL, URLs or files, and the AI
  can't introduce numbers of its own.
- **Data-free repair.** If a plan breaks a rule, only the checker's message goes back, and the checker never sees data.
- **The page can't see your data.** The panel is an extension page the chat site can't read, the browser blocks it
  from all network access (`connect-src 'none'`), and the site's chat box is locked while Cipher is on.
- **Exact money.** Fixed-point arithmetic (no floats), fiscal years, mixed-currency refusal, ambiguous reconciliation
  matches flagged instead of forced, and every result row linked to its source rows.
</details>

<details>
<summary><b>How was it evaluated?</b></summary>

<br>

29 finance questions over synthetic sales, expense, bank/ledger and payment data, with answers computed by separate
code (not Cipher's engine), run through the real gate → model → checker → engine path. Then 10 held-out questions
written after all tuning.

| | Claude Opus 5.5 | GPT-5.6-Sol |
|---|:-:|:-:|
| v0, first build | 23/29 | 22/29 |
| v1, + `period`, placeholder `limit`, safe literals, worked example | 27/29 | 27/29 |
| v2, + finance recipes, table types | 29/29 | 28/29 |
| v2, held-out | 10/10 | 10/10 |

Every early failure was a missing language feature, not a bad plan; the one v2 miss was a genuinely ambiguous
question. Per-question results: [`eval/results/`](eval/results/). Run it yourself: `npm run eval -- --tag mine`.
</details>

<details>
<summary><b>What testing on the real sites found</b></summary>

<br>

- Logged-out ChatGPT uses a plain text box; logged in, it's a rich editor whose button just says "Send".
- Replies don't always arrive as a code block, so Cipher reads the text after an end marker it adds to every prompt.
- Half-streamed text could look like a finished plan; now only a complete top-level plan counts.
- claude.ai turns a long paste into a file attachment, so Cipher types the text instead, and refuses to send unless
  the box holds exactly its own prompt.
- The free ChatGPT model declined questions it could answer until the prompt included short finance recipes.
</details>

<details>
<summary><b>Limits</b></summary>

<br>

- **Your question is sent.** Its wording shows what you're analysing, never your data. The word list stops accidents,
  not a determined insider.
- **It doesn't make a banned tool allowed.** Not legal or compliance advice, and not company-wide DLP.
- **Site terms.** An extension reading AI replies off the page may conflict with OpenAI's and Anthropic's consumer
  terms. **Do it by hand** (copy prompt, paste reply) avoids that and keeps working if a site changes.
- Synthetic data only so far, no independent security review. Excel and CSV only; formulas are read as their last
  saved value.
</details>

<details>
<summary><b>Repo map and commands</b></summary>

<br>

| | |
|---|---|
| [`core/gate.js`](core/gate.js) | Word check, placeholders, and the only code that builds outgoing text |
| [`core/plan.js`](core/plan.js) | Plan checker: strict keys, types, references, limits |
| [`core/engine.js`](core/engine.js) | Local engine: exact money, fiscal periods, joins, reconciliation, source rows |
| [`panel.js`](panel.js) · [`content.js`](content.js) | Side panel · the small script on chatgpt.com/claude.ai that sends and reads |
| [`eval/`](eval/) | Benchmark, independent ground truth, runner for real models |
| [`test/`](test/) · [`e2e/`](e2e/) | Unit tests · the real extension in Chromium, plus image generators |
| [`store/`](store/) · [`PRIVACY.md`](PRIVACY.md) | Chrome Web Store kit · privacy policy |

```
npm test          # privacy invariance, word gate, finance workflows, hostile plans
npm run e2e       # the real extension end to end (first: npx playwright install chromium)
npm run eval      # real models via the claude / codex CLIs
npm run package   # Chrome Web Store zip
```
</details>

<br>

<p align="center"><sub>MIT licensed · bundles <a href="https://sheetjs.com">SheetJS</a> (Apache-2.0)</sub></p>
