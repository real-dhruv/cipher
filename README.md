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

A small plan language with nine operations: `filter`, `group` (sum/count/avg/min/max), `derive` (add/sub/mul/div/pct),
`sort`, `limit`, `select`, `join`, `match` (one-to-one reconciliation with tolerance), `dupes`.
No code, SQL, URLs or file access are possible; any unknown operation, key, field or value rejects the whole plan.
The AI cannot even put a literal value in a plan, only refer to your placeholders.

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
npm run e2e     # real extension in Chromium against a fake chat page (npx playwright install chromium first)
```

## Honest limits

- **Not verified on the live chatgpt.com / claude.ai yet.** Selectors in `content.js` are best guesses; the
  e2e test uses a stand-in page. "Do it by hand" works regardless.
- **Site terms.** Having an extension read the AI's reply from the page may conflict with OpenAI's and
  Anthropic's consumer terms on automated extraction. "Do it by hand" avoids it.
- **The question itself is sent.** Its wording reveals what you are analysing (e.g. "duplicate payments"),
  just never your data. The word list stops accidents, not a determined insider.
- **Cipher does not make a banned tool allowed.** If your company forbids ChatGPT/Claude or personal accounts,
  Cipher doesn't change that. It is not legal or compliance advice, and not company-wide DLP.
- Built and tested with synthetic data only. No independent security review yet.
- Excel/CSV only; formulas are read as their last saved value (never recalculated); no PDFs.
