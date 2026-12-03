# Cipher privacy policy

_Last updated: 3 December 2026_

Cipher is a browser extension that helps you ask ChatGPT or Claude questions about your spreadsheets while
keeping the spreadsheet on your computer. This policy describes exactly what it does with information.

## What Cipher collects

**Nothing.** Cipher has no server, no account, no analytics and no telemetry. The developer receives no data
of any kind from the extension.

## Your files and results

Spreadsheets you add, the column labels you choose, the values in them, and every result Cipher computes stay
inside the extension on your computer. They are held in memory while the side panel is open and are not written
to disk by Cipher, except when you choose **Export .xlsx**, which saves a file where you tell your browser to.

The side panel runs with a Content Security Policy of `connect-src 'none'`, which means the browser itself
blocks it from making any network request.

## What is sent to ChatGPT or Claude

When you click **Ask AI**, Cipher types a prompt into the chatgpt.com or claude.ai page you have open, under
your own account there. That prompt contains only:

1. a fixed instruction text, the same for every user;
2. the generic labels you chose for your columns (for example `date`, `revenue`), and the table type you picked
   (for example `sales`);
3. your question, **only if every word is on Cipher's fixed list of finance words.** Numbers and text in
   quotes are replaced by placeholders such as `{N1}` and `{T1}`; their real values stay on your computer.

It never contains your rows, cell values, column names, file or sheet names, row counts or results. You can
read the exact text under **"Exactly what will be sent to the AI"** before sending. What OpenAI or Anthropic do
with that prompt is governed by your agreement with them.

If the AI's plan breaks one of Cipher's rules, Cipher may send one follow-up containing only the rule that was
broken (for example `step 2: unknown field "salary"`). That message is produced without looking at your data.

## What Cipher reads on chatgpt.com and claude.ai

Cipher's script on those two sites only: locks the chat box while Cipher is switched on, fills in the prompt
described above when you click **Ask AI**, and reads the AI's reply so the panel can check and run the plan.
To find that reply it searches the page's text for the end of Cipher's own prompt and uses only what follows;
it keeps nothing else from the page, stores nothing, and sends nothing anywhere. It does not run on any other website.

## The web app (phone, tablet, any browser)

The same panel also runs as a web page at https://real-dhruv.github.io/cipher/. It works the same way, except that
you copy the prompt into ChatGPT or Claude yourself and paste the reply back. Files you add are read inside your
browser and never uploaded: the page runs with the same `connect-src 'none'` policy, so the browser blocks it from
making any network request. Loading the page (and its offline copy) is an ordinary request to GitHub Pages, which
sees what any website host sees, such as your IP address; see GitHub's privacy statement. Cipher adds nothing to it.
Settings are kept in your browser's local storage.

## Stored settings

Cipher stores three settings in your browser's extension storage: whether it is switched on, the month your
financial year starts, and your date format. They never leave your browser.

## Changes and contact

Changes to this policy will be published in this file in the project's repository,
https://github.com/real-dhruv/cipher. Questions: open an issue at
https://github.com/real-dhruv/cipher/issues.
