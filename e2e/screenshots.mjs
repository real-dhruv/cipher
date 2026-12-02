// Screenshots of the real panel at side-panel width, against the fake chat page (synthetic data).
// Run: node e2e/screenshots.mjs <outDir>
import { chromium } from 'playwright';
import * as XLSX from '../vendor/xlsx.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { CASES } from '../eval/bench.mjs';
const OUT = process.argv[2];
const EXT = path.resolve(import.meta.dirname, '..');
const sales = CASES.find((c) => c.id === 'S3').data.t1.aoa;
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(sales.map((r, i) => (i ? r.map((v, j) => (j >= 4 ? Number(v) : v)) : r))), 'Sales');
const FILE = path.join(OUT, 'sales-synthetic.xlsx');
fs.writeFileSync(FILE, XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));
const PLAN = { steps: [
  { id: 'fy', op: 'filter', in: 't1', where: [{ field: 'date', cmp: 'fy', value: 'FY25' }] },
  { id: 'tot', op: 'group', in: 'fy', by: ['region'], aggs: [{ fn: 'sum', field: 'revenue', as: 'revenue' }, { fn: 'sum', field: 'cost', as: 'cost' }] },
  { id: 'gp', op: 'derive', in: 'tot', as: 'gross_profit', fn: 'sub', left: 'revenue', right: 'cost' },
  { id: 'gm', op: 'derive', in: 'gp', as: 'margin_pct', fn: 'pct', left: 'gross_profit', right: 'revenue' },
  { id: 'out', op: 'sort', in: 'gm', by: 'margin_pct', desc: true }], result: 'out' };
const FAKE = `<!doctype html><body><div id="prompt-textarea" class="ProseMirror" contenteditable="true"></div>
<button data-testid="send-button" disabled>send</button><div id="log"></div><script>
const box=document.getElementById('prompt-textarea'),btn=document.querySelector('button');
box.addEventListener('input',()=>{btn.disabled=!box.innerText.trim();});
btn.onclick=()=>{const u=document.createElement('pre');u.textContent=box.innerText;document.getElementById('log').append(u);box.innerText='';
setTimeout(()=>{const p=document.createElement('pre');p.textContent=${JSON.stringify(JSON.stringify(PLAN))};document.getElementById('log').append(p);},600);};
</script></body>`;
const ctx = await chromium.launchPersistentContext('', { channel: 'chromium', headless: true, viewport: { width: 400, height: 1100 }, deviceScaleFactor: 2,
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
let [sw] = ctx.serviceWorkers(); sw ??= await ctx.waitForEvent('serviceworker');
await ctx.route('https://chatgpt.com/**', (r) => r.fulfill({ contentType: 'text/html', body: FAKE }));
const panel = await ctx.newPage();
await panel.goto(`chrome-extension://${sw.url().split('/')[2]}/panel.html`);
const chat = await ctx.newPage(); await chat.goto('https://chatgpt.com/');
const shot = (n) => panel.screenshot({ path: path.join(OUT, n), fullPage: true });
await shot('0-off.png');
await panel.check('#on');
await panel.setInputFiles('#file', FILE);
await panel.selectOption('.table select', 'sales');
await shot('1-mapped.png');
await panel.fill('#q', 'gross margin for "Blue Lotus Ltd" in FY25 vs acme');
await shot('2-blocked.png');
await panel.fill('#q', 'gross margin percent by region for customer "Blue Lotus Ltd" over 5 lakh revenue in FY25');
await shot('3-kept.png');
await panel.fill('#q', 'gross margin percent by region for FY25');
await panel.click('#previewBox summary');
await shot('3-preview.png');
await panel.click('#previewBox summary');
await panel.click('#ask');
await panel.waitForSelector('#result tbody tr');
await panel.click('#result tbody tr');
await shot('4-result.png');
await ctx.close();
console.log(fs.readdirSync(OUT));
