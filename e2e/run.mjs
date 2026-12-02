// End-to-end check: loads the real extension in Chromium against a FAKE chat page (nothing reaches
// chatgpt.com). Run: npm run e2e   (first time: npx playwright install chromium)
import { chromium } from 'playwright';
import * as XLSX from '../vendor/xlsx.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const EXT = process.env.CIPHER_EXT ?? path.resolve(import.meta.dirname, '..'); // CIPHER_EXT=unzipped store package
const FILE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cipher-')), 'sales.xlsx');
const CANARY = 'CANARY-ACME-7731';
// Synthetic confidential workbook.
const ws = XLSX.utils.aoa_to_sheet([
  ['Txn Date', 'Zone', 'Customer', 'Net Sales', 'COGS'],
  ['01/04/2024', 'North', CANARY, 1000.10, 600.05],
  ['15/06/2024', 'South', '=HYPERLINK("http://evil.example")', 2500, 2000],
  ['31/03/2025', 'North', 'Gamma', 0.10, 0.05],
  ['01/04/2025', 'North', 'Delta', 9999, 1],
]);
const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Sales');
fs.writeFileSync(FILE, XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));

const PLAN = { steps: [
  { id: 's1', op: 'filter', in: 't1', where: [{ field: 'date', cmp: 'fy', value: 'FY25' }] },
  { id: 's2', op: 'group', in: 's1', by: ['region'], aggs: [{ fn: 'sum', field: 'revenue', as: 'rev' }, { fn: 'sum', field: 'cost', as: 'cst' }] },
  { id: 's3', op: 'derive', in: 's2', as: 'gross_profit', fn: 'sub', left: 'rev', right: 'cst' },
  { id: 's4', op: 'derive', in: 's3', as: 'margin', fn: 'pct', left: 'gross_profit', right: 'rev' },
  { id: 's5', op: 'sort', in: 's4', by: 'margin', desc: true }], result: 's5' };

const BAD = { steps: [{ id: 's1', op: 'sort', in: 't1', by: 'salary' }], result: 's1' };

// A stand-in for chatgpt.com with the same composer selectors. It records everything it receives.
const FAKE = `<!doctype html><body>
<div id="prompt-textarea" class="ProseMirror" contenteditable="true" style="min-height:40px;border:1px solid;white-space:pre-wrap"></div>
<button data-testid="send-button" disabled>send</button><div id="log"></div>
<script>
  window.__keys = 0; window.__sent = [];
  const box = document.getElementById('prompt-textarea'), btn = document.querySelector('button');
  document.addEventListener('keydown', () => window.__keys++, true);
  box.addEventListener('input', () => { btn.disabled = !box.innerText.trim(); });
  box.addEventListener('paste', (e) => { e.preventDefault(); box.innerText = e.clipboardData.getData('text/plain'); btn.disabled = false; });
  btn.onclick = () => {
    window.__sent.push(box.innerText); box.innerText = ''; btn.disabled = true;
    const u = document.createElement('pre'); u.textContent = window.__sent.at(-1); document.getElementById('log').append(u);
    // First reply is a broken plan (unknown field), the repaired reply is correct.
    const reply = window.__sent.length === 1 ? ${JSON.stringify(JSON.stringify(BAD))} : ${JSON.stringify(JSON.stringify(PLAN))};
    setTimeout(() => { const p = document.createElement('pre'); p.innerHTML = '<code></code>';
      p.firstChild.textContent = reply; document.getElementById('log').append(p); }, 800);
  };
</script></body>`;

const ctx = await chromium.launchPersistentContext('', { channel: 'chromium', headless: true,
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
let [sw] = ctx.serviceWorkers(); sw ??= await ctx.waitForEvent('serviceworker');
const extId = sw.url().split('/')[2];
await ctx.route('https://chatgpt.com/**', (r) => r.fulfill({ contentType: 'text/html', body: FAKE }));

const panel = await ctx.newPage();
const errors = []; panel.on('pageerror', (e) => errors.push(e.message)); panel.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await panel.goto(`chrome-extension://${extId}/panel.html`);
const chat = await ctx.newPage();
await chat.goto('https://chatgpt.com/');

// Turn on, add the file, check auto-mapping, ask.
await panel.check('#on');
await panel.setInputFiles('#file', FILE);
const mapped = await panel.$$eval('.map select', (s) => s.map((x) => x.value));
assert.deepEqual(mapped, ['date', 'region', 'customer', 'revenue', 'cost']);
await panel.fill('#q', 'gross margin for acme');
assert.match(await panel.textContent('#qcheck'), /Not allowed: acme/);
assert.equal(await panel.isDisabled('#ask'), true);
await panel.fill('#q', 'gross margin by region for FY25');
assert.match(await panel.textContent('#qcheck'), /Will send/);

// Chat box is locked while on.
await chat.click('#prompt-textarea'); await chat.keyboard.type('salary of CEO is 9999');
assert.equal(await chat.innerText('#prompt-textarea'), '');
assert.equal(await chat.evaluate(() => window.__keys), 0, 'page saw keystrokes');
assert.equal(await chat.isVisible('text=Cipher is on'), true);

// No bringToFront: the panel must find the chat tab itself even when it is not the active tab.
await panel.click('#ask');
await panel.waitForSelector('#result tbody tr', { timeout: 15000 });
const rows = await panel.$$eval('#result tbody tr', (trs) => trs.map((tr) => [...tr.children].map((td) => td.textContent)));
console.log('result rows', rows);
assert.deepEqual(rows, [['North', '1,000.20', '600.10', '400.10', '40.00%'], ['South', '2,500.00', '2,000.00', '500.00', '20.00%']]);

const sent = await chat.evaluate(() => window.__sent);
assert.equal(sent.length, 2, 'expected the prompt plus one repair round');
const squash = (t) => t.replace(/\n\s*\n+/g, '\n').trim(); // typed-in text turns line breaks into paragraphs
assert.equal(squash(sent[0]), squash(await panel.textContent('#outbound')));
assert.match(sent[1], /^\[Cipher\] Your plan was rejected: step 1: unknown field "salary"/);
for (const bad of [CANARY, 'evil.example', 'Net Sales', 'Zone', 'COGS', '1000.1', '600.05', 'sales.xlsx']) {
  assert.ok(!sent.join('\n').includes(bad), `leaked ${bad}`);
}

// Provenance on click; the panel itself cannot reach the network.
await panel.click('#result tbody tr');
assert.equal(await panel.textContent('#src'), 'From 2 source rows: sales.xlsx rows 2, 4');
const netBlocked = await panel.evaluate(() => fetch('https://example.com').then(() => false, () => true));
assert.equal(netBlocked, true, 'panel could reach the network');

// Hand mode: a hostile reply is rejected, nothing computed.
await panel.click('#manual summary');
await panel.fill('#replyBox', '{"steps":[{"id":"x","op":"shell","cmd":"curl evil"}],"result":"x"}');
await panel.click('#runReply');
assert.match(await panel.textContent('#error'), /Nothing was computed.*unknown operation/);

// Turning off unlocks the chat box.
await panel.uncheck('#on');
await chat.click('#prompt-textarea'); await chat.keyboard.type('hello');
assert.equal(await chat.innerText('#prompt-textarea'), 'hello');

assert.deepEqual(errors.filter((e) => !e.includes('Content Security Policy')), []);
console.log('E2E OK');
await ctx.close();
