# Chrome Web Store submission kit

Everything the Chrome Web Store dashboard asks for, ready to paste. Build the upload with `npm run package`
(creates `dist/cipher-<version>.zip`; CI-equivalent check: `CIPHER_EXT=<unzipped dir> npm run e2e`).

## Before you start (only the account owner can do these)

1. Register as a Chrome Web Store developer with your Google account (one-time registration fee, US$5 at the
   time of writing; check the dashboard for the current amount).
2. In the dashboard: **New item** → upload `dist/cipher-0.3.0.zip`.

Tip: publish as **Unlisted** first (installable by link, not searchable). It lets you share Cipher in your
portfolio while you watch how the sites and reviewers respond, then switch to **Public**.

## Store listing tab

**Name** (from the manifest): Cipher: private spreadsheet analysis with AI

**Summary** (from the manifest, 127 chars): Ask ChatGPT or Claude about your spreadsheets. The file never leaves
your computer: the AI only plans, Cipher computes locally.

**Category:** Productivity (pick the closest sub-category the dashboard offers, e.g. Tools or Workflow & Planning)

**Language:** English

**Description:**

```
Use ChatGPT or Claude on your spreadsheets without uploading them.

Cipher splits the work in two: the AI plans, your computer computes.

1. Add an Excel or CSV file in the Cipher side panel. It stays on your computer.
2. Say what each column is (date, revenue, cost, supplier…). Only these generic labels are sent, never your
   column names or values.
3. Ask a question in plain finance language, e.g. "gross margin by region for FY25". Names in "quotes" and
   numbers become placeholders that stay on your device. Words outside Cipher's finance word list are blocked,
   not guessed at.
4. ChatGPT or Claude writes a calculation plan. Cipher checks it strictly and runs it on your computer with
   exact money arithmetic.
5. You get the answer, with every number linked to the source rows it came from. Export to Excel.

What it can do: totals and breakdowns, margins, growth, budget vs actual, monthly / quarterly / financial-year
views, bank-to-ledger reconciliation with date and amount tolerance, and duplicate payment detection.

Privacy by design:
• You can read the exact text that will be sent before you send it.
• The Cipher panel is blocked by the browser from making any network request.
• While Cipher is on, the ChatGPT/Claude chat box is locked so nothing is typed there by habit.
• No account, no server, no analytics. Cipher collects nothing.

Works on chatgpt.com and claude.ai with your own account. If a site changes and automatic sending stops,
"Do it by hand" lets you copy the prompt and paste the reply.

Cipher does not make an AI tool allowed where your organisation forbids it. Check your company's policy
before using it with real business data.

Open source: https://github.com/real-dhruv/cipher
```

**Graphics:** `store/screenshot-1.png`, `screenshot-2.png`, `screenshot-3.png` (1280×800) ·
small promo tile `store/promo-small.png` (440×280) · icon is in the package (`icons/icon128.png`).

**Homepage URL:** https://github.com/real-dhruv/cipher
**Support URL:** https://github.com/real-dhruv/cipher/issues

## Privacy practices tab

**Single purpose:**
Lets the user ask ChatGPT or Claude questions about a local spreadsheet while keeping the spreadsheet on their
computer: the AI writes a calculation plan from generic column labels and a word-checked question, and the
extension runs that plan locally.

**Permission justifications:**

| Permission | Justification |
|---|---|
| `sidePanel` | The whole interface (adding files, labelling columns, asking, results) lives in the side panel, an extension page the chat website cannot read. |
| `storage` | Saves three settings locally: on/off, the month the financial year starts, and the date format. |
| Host permission `https://chatgpt.com/*` | To type the user's checked prompt into the chat box when they click "Ask AI", read the AI's reply, and lock the chat box while Cipher is on. |
| Host permission `https://claude.ai/*` | Same as above, for Claude. |

**Remote code:** No, I am not using remote code. (All code, including the spreadsheet parser, is in the package;
the extension pages' CSP blocks network access.)

**Data usage:** Leave every data category unticked: Cipher does not collect or transmit user data to the
developer or any third party. The prompt the user chooses to send goes to the AI site under the user's own
account, and contains only generic labels and the word-checked question. Tick the three certifications.

**Privacy policy URL:** https://github.com/real-dhruv/cipher/blob/master/PRIVACY.md

## Distribution tab

Visibility: **Unlisted** to start (see tip above). Regions: all.

## Things a reviewer may ask about

- *Why access to chatgpt.com and claude.ai?* Only to fill in the user's prompt, read the reply and lock the box; see `content.js` (~150 lines).
- *Is the reply executed?* No code is ever executed: the reply must be JSON in a 10-operation plan language and is
  rejected unless every part validates (`core/plan.js`).
- *Third-party code?* SheetJS 0.20.3 (Apache-2.0), vendored as `vendor/xlsx.mjs` with its license in `vendor/LICENSE-SheetJS.txt`.
