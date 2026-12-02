# Cipher

Use ChatGPT or Claude on confidential finance spreadsheets **without the spreadsheet leaving your computer.**

Cipher is a Chrome/Edge extension. Turn it on, add an Excel/CSV file in the Cipher side panel, and ask a
question like *"gross margin by region for FY25"*. The AI only writes a calculation **plan**; Cipher checks
that plan and runs it on your computer. The AI never sees your rows, column names, file names or results.

```
You (Cipher panel)            your computer only                     chatgpt.com / claude.ai
──────────────────            ──────────────────                     ───────────────────────
sales.xlsx  ───────────────▶  stays here
"margin by region FY25" ──▶  word check ──▶ prompt: roles + question ──▶  AI writes a plan (JSON)
                                                                          │
result table  ◀── exact local math ◀── plan checker (rejects anything odd) ◀┘
```

## What is sent, exactly

Only text built by [`core/gate.js`](core/gate.js):

1. A fixed instruction template (the same every time).
2. Generic labels you picked for your columns, e.g. `t1: date(date), region(text), revenue(money)`.
   Never your header names, file names, sheet names, row counts or values.
3. Your question, **only if every word is on a closed finance word list.** Numbers and `"quoted names"` are
   replaced with placeholders (`{N1}`, `{T1}`) whose values stay on your computer. Any other word blocks the question.

You can see the exact prompt under **"Exactly what will be sent to the AI"** before sending.
For the same question and labels, the prompt is byte-for-byte identical whatever data is loaded (tested).

## What stays on your computer

Files, values, mappings and results. The side panel is an extension page the chat site can't read, and its
Content-Security-Policy is `connect-src 'none'`, so it **cannot make network requests at all** (tested).
While Cipher is on, the chat site's own text box is locked so nothing gets typed there by habit.

## What the AI can ask Cipher to do

A small plan language with ten operations: `filter`, `group` (sum/count/avg/min/max), `derive` (add/sub/mul/div/pct),
`period` (month/quarter/FY/year labels), `sort`, `limit`, `select`, `join`, `match` (one-to-one reconciliation
with tolerance), `dupes`. No code, SQL, URLs or file access are possible; any unknown operation, key, field or
value rejects the whole plan. The AI cannot invent values: it refers to your placeholders, and the only literals
it may write are `0` and the fixed words `left/right/matched/unmatched/ambiguous`.

If a plan breaks a rule, Cipher sends back **only the validator's message** (built without seeing your data) and
asks once for a fix. Data-dependent errors (e.g. mixed currencies) are shown to you and never sent.

Money is exact (fixed-point, never floating point), rounded half away from zero like Excel. Fiscal years
(`FY25` = Apr 2024–Mar 2025 by default; the start month is a setting), mixed currencies (refused unless grouped
or filtered), blanks, divide-by-zero and ambiguous reconciliation matches are reported, never silently
guessed. Every result row lists the source rows it came from (click a row).

## Install (developer mode)

1. `chrome://extensions` (or `edge://extensions`) → enable **Developer mode** → **Load unpacked** → pick this folder.
2. Open chatgpt.com or claude.ai, click the Cipher toolbar icon, and switch Cipher **On**.

If automatic sending fails (the chat sites change their pages often), use **Do it by hand**: copy the prompt,
paste it into the chat, then paste the reply back into Cipher.

## Tests

```
npm test        # core: privacy invariance, word gate, 5 finance workflows, hostile plans
npm run e2e     # real extension in Chromium against a fake chat page, incl. a repair round (npx playwright install chromium first)
npm run eval -- --tag mytag [--set heldout] [--models claude-opus,gpt-5.6-sol]   # real frontier models
```

## Does the AI actually write good plans? (measured, 2026-12-01)

`eval/` holds 29 finance questions over synthetic sales, expenses, bank/ledger and payment data, with answers
computed by separate plain code (not Cipher's engine), plus a **held-out set of 10** written after all prompt
changes. Each question goes through the real gate → prompt → model → validator → local engine, and the
numbers are compared to 2 decimals. Models were called via the `claude` / `codex` CLIs, which see only the outbound prompt.

| version | what changed | Claude Opus 5.5 | GPT-5.6-Sol |
|---|---|---|---|
| v0 | first build | 23/29 | 22/29 |
| v1 | + `period` op, `limit {N1}`, safe literals, worked example | 27/29 | 27/29 |
| v2 | + finance recipes in prompt, table kinds (bank/ledger/…), sturdier runner | **29/29** | **28/29** |
| v2 held-out | 10 unseen questions | **10/10** | **10/10** |

In v2 every plan from both models was valid on the first try. Across all runs no model ever produced an unknown
operation, code, or anything the validator had to block for safety; failures were missing language features
(fixed in v1) or genuinely ambiguous questions (e.g. `"Travel"` could be a category or a description). Full
per-question tables: [`eval/results/`](eval/results/).

**Live check (chatgpt.com, logged out, free model, 2026-12-01):** Cipher's fill → send → read-reply logic,
run inside the real page, produced a plan whose local result matched the independent answer exactly
(gross margin % by region). That check found and fixed three real bugs the fake page couldn't: ChatGPT's
composer is now a plain `textarea`, replies aren't always in a code block, and mid-stream text could be
mistaken for a finished plan. The weaker free model only planned correctly once the prompt included recipes.

**Live check (logged-in claude.ai and chatgpt.com, 2026-12-02):** both returned a correct bank-vs-ledger
reconciliation plan (two tables, a private `{N1}`-day tolerance, match-status filters); run locally, both gave
exactly the 7 unmatched bank rows. Found and fixed two more site quirks: claude.ai turns a long *paste* into a
file attachment (Cipher now inserts text as typed input, and refuses to send if the box doesn't hold its prompt),
and logged-in ChatGPT's button is labelled just "Send".

## Honest limits

- **Live-checked 2026-12-02 on logged-in claude.ai and chatgpt.com** (plus logged-out chatgpt.com): Cipher's
  fill → send → read-reply logic, run inside the real pages, got a correct reconciliation plan from both (7/7
  unmatched bank rows, matching the independent answer). The packaged extension itself has only run against the
  fake chat page in `npm run e2e`. Sites change often; "Do it by hand" works regardless.
- The eval used the `claude`/`codex` CLIs, not the chat websites; web model versions and behaviour can differ.
- **Site terms.** Having an extension read the AI's reply from the page may conflict with OpenAI's and
  Anthropic's consumer terms on automated extraction. "Do it by hand" avoids it.
- **The question itself is sent.** Its wording reveals what you are analysing (e.g. "duplicate payments"),
  just never your data. The word list stops accidents, not a determined insider.
- **Cipher does not make a banned tool allowed.** If your company forbids ChatGPT/Claude or personal accounts,
  Cipher doesn't change that. It is not legal or compliance advice, and not company-wide DLP.
- Built and tested with synthetic data only. No independent security review yet.
- Excel/CSV only; formulas are read as their last saved value (never recalculated); no PDFs.
