<p align="center">
  <img src="docs/hero.png" alt="Cipher. Ask AI. Keep your data." width="100%">
</p>

<p align="center">
  <b>ChatGPT and Claude write the plan. Your laptop runs it. Your spreadsheet never leaves.</b>
</p>

<p align="center">
  <a href="https://github.com/real-dhruv/cipher/actions/workflows/test.yml"><img src="https://github.com/real-dhruv/cipher/actions/workflows/test.yml/badge.svg" alt="tests"></a>
  <img src="https://img.shields.io/badge/accuracy-98%25%20Claude%20·%2096%25%20GPT-15803d" alt="accuracy">
  <img src="https://img.shields.io/badge/data%20sent%20to%20AI-0%20cells-15803d" alt="data sent to AI: 0 cells">
  <img src="https://img.shields.io/badge/phone%20·%20tablet%20·%20desktop-✓-15803d" alt="phone, tablet, desktop">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-15803d" alt="MIT"></a>
</p>

<p align="center">
  <a href="https://real-dhruv.github.io/cipher/"><b>Try it in your browser →</b></a> &nbsp;·&nbsp;
  <a href="https://github.com/real-dhruv/cipher/releases/latest"><b>Get the Chrome extension</b></a> &nbsp;·&nbsp;
  <a href="eval/results/SUMMARY.md"><b>Benchmarks</b></a>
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
| The maths | The model's guess: 57% / 49% right | **Exact, on your laptop:** 98% / 96% right |
| Where each number came from | You hope | **Click a row, see its source rows** |

<sub>Accuracy for Claude Opus 5.5 / GPT-5.6-Sol on the same 51 questions. [How it was measured](eval/results/SUMMARY.md).</sub>

<p align="center"><img src="docs/devices.png" alt="Cipher on a laptop, a tablet and a phone" width="100%"></p>

## How it works

1. **Drop in a spreadsheet.** It stays on your computer.
2. **Ask in plain words.** The AI sees only column labels and your question. Names and numbers become placeholders.
3. **Get exact answers.** The AI writes a plan, Cipher checks it and runs it locally. Every number traces back to its rows.

## Proof

<p align="center"><img src="docs/bench.png" alt="Benchmark scoreboard" width="100%"></p>

| | Claude Opus 5.5 | GPT-5.6-Sol |
|---|:-:|:-:|
| 51 finance questions, with Cipher | **50/51** | **49/51** |
| Same questions, spreadsheet pasted in | 29/51 | 25/51 |
| 3,000-row file: Cipher vs. pasted | **3/3** vs. 0/3 | **3/3** vs. 0/3 |
| Cells of your data sent to the AI | **0** | **0** |

The paste baseline answers without code tools. A chat app that runs code on pasted data would likely do better,
but then your data is on the provider's servers.

Every number above is regenerated from raw results by `node eval/summary.mjs`: [full summary](eval/results/SUMMARY.md).
Also tested live on **chatgpt.com** and **claude.ai**: both returned correct plans, and the local answers matched
independently computed ones exactly.

## Install

**Phone, tablet, any browser:** open **[real-dhruv.github.io/cipher](https://real-dhruv.github.io/cipher/)**, tap
**Try sample data**, and add it to your home screen. Copy the prompt into the ChatGPT or Claude app, paste the reply
back. Works offline; the page is blocked from making any network request.

**Chrome extension (desktop, one click instead of copy and paste):**

1. Download [**cipher-0.3.0.zip**](https://github.com/real-dhruv/cipher/releases/latest) and unzip it. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, pick the folder.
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

54 finance questions over synthetic sales, expense, budget, bank/ledger and payment data, with answers computed by
separate code (not Cipher's engine), run through the real gate → model → checker → engine path: 29 main, 10 held-out
(written after tuning), and 15 hard ones (multi-step, plus a 3,000-row file) written for v3 before any run.

**Baseline:** the same questions with the whole table pasted into the prompt, scored by the same checker. That is
what people do today, and what company policy forbids.

| | Claude Opus 5.5 | GPT-5.6-Sol |
|---|:-:|:-:|
| v0, first build | 23/29 | 22/29 |
| v1, + `period`, placeholder `limit`, safe literals, worked example | 27/29 | 27/29 |
| v2, + finance recipes, table types | 29/29 | 28/29 |
| v2, held-out | 10/10 | 10/10 |
| v3, main · held-out · hard | 29/29 · 10/10 · 14/15 | 29/29 · 10/10 · 13/15 |

Every early failure was a missing language feature, not a bad plan. The v3 misses share one cause: a quoted name
that doesn't say what it is (`"Blue Lotus Ltd"` rather than `customer "Blue Lotus Ltd"`). The AI sees only `{T1}`
and guesses the column. That's the price of never showing it data; the panel now spots this locally and tells you
which column holds the name.

**Privacy and robustness** (`npm run bench:privacy`, no AI, runs in CI): 1,000 random datasets give byte-identical
prompts; 0 of 120,352 planted canary cells leak; 0 of 25 secrets typed into questions leak (a typical regex
redactor leaks 16); 0 of 52 legitimate questions are wrongly blocked; 20,000 mutated AI plans cause 0 crashes and
run 0 unknown operations. **Speed** (`npm run bench:perf`): 500,000 rows load and analyse in about a second.

Full table: [`eval/results/SUMMARY.md`](eval/results/SUMMARY.md). Run it yourself: `npm run eval -- --tag mine`.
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
- **Say what a quoted name is.** `customer "Blue Lotus Ltd"` works; a bare `"Blue Lotus Ltd"` makes the AI guess the
  column (Cipher warns you locally when it guessed wrong).
- **On phones it's copy and paste.** Mobile browsers don't run extensions, so the web app has you copy the prompt into
  the ChatGPT or Claude app and paste the reply back.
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
| [`panel.js`](panel.js) · [`content.js`](content.js) | Side panel and web app (same page) · the small script on chatgpt.com/claude.ai that sends and reads |
| [`web/`](web/) | Web-app extras: offline service worker, install manifest, synthetic sample data |
| [`eval/`](eval/) | Benchmarks: accuracy vs. paste baseline, privacy/robustness, speed, scoreboard |
| [`test/`](test/) · [`e2e/`](e2e/) | Unit tests · the real extension, and the web app on phone/tablet/desktop, plus image generators |
| [`store/`](store/) · [`PRIVACY.md`](PRIVACY.md) | Chrome Web Store kit · privacy policy |

```
npm test          # privacy invariance, word gate, finance workflows, hostile plans
npm run e2e       # the real extension end to end (first: npx playwright install chromium)
npm run e2e:web   # the web app on phone, tablet and desktop
npm run eval      # real models via the claude / codex CLIs (--mode paste for the baseline, --set hard)
npm run bench:privacy && npm run bench:perf
node eval/summary.mjs   # scoreboard: eval/results/SUMMARY.md + docs/bench.png
npm run package   # Chrome Web Store zip
```
</details>

<br>

<p align="center"><sub>MIT licensed · bundles <a href="https://sheetjs.com">SheetJS</a> (Apache-2.0)</sub></p>
