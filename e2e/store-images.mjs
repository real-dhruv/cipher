// Chrome Web Store images from the REAL extension UI (synthetic data, fake chat page).
// Run: node e2e/store-images.mjs   → store/screenshot-{1,2,3}.png (1280x800), store/promo-small.png (440x280)
import { chromium } from 'playwright';
import * as XLSX from '../vendor/xlsx.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CASES } from '../eval/bench.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'store');
fs.mkdirSync(OUT, { recursive: true });
const b64 = (buf) => `data:image/png;base64,${buf.toString('base64')}`;
const ICON = b64(fs.readFileSync(path.join(ROOT, 'icons/icon128.png')));

// Synthetic workbook (same generator as the benchmark).
const aoa = CASES.find((c) => c.id === 'S3').data.t1.aoa.map((r, i) => (i ? r.map((v, j) => (j >= 4 ? Number(v) : v)) : r));
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), 'Sales');
const FILE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cipher-')), 'sales-synthetic.xlsx');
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
setTimeout(()=>{const p=document.createElement('pre');p.textContent=${JSON.stringify(JSON.stringify(PLAN))};document.getElementById('log').append(p);},500);};
</script></body>`;

const ctx = await chromium.launchPersistentContext('', { channel: 'chromium', headless: true,
  viewport: { width: 400, height: 760 }, deviceScaleFactor: 2,
  args: [`--disable-extensions-except=${ROOT}`, `--load-extension=${ROOT}`] });
let [sw] = ctx.serviceWorkers(); sw ??= await ctx.waitForEvent('serviceworker');
await ctx.route('https://chatgpt.com/**', (r) => r.fulfill({ contentType: 'text/html', body: FAKE }));
const panel = await ctx.newPage();
await panel.goto(`chrome-extension://${sw.url().split('/')[2]}/panel.html`);
const chat = await ctx.newPage();
await chat.goto('https://chatgpt.com/');
const view = async (selector) => {
  await panel.evaluate((s) => { const e = document.querySelector(s); window.scrollTo(0, e ? e.getBoundingClientRect().top + scrollY - 8 : 0); }, selector);
  return panel.screenshot();
};

await panel.check('#on');
await panel.setInputFiles('#file', FILE);
await panel.selectOption('.table select', 'sales');
const shot1 = await view('body');
await panel.fill('#q', 'gross margin percent by region for customer "Blue Lotus Ltd" over 5 lakh revenue in FY25');
const shot2 = await panel.locator('section', { has: panel.locator('#q') }).screenshot();
await panel.fill('#q', 'gross margin percent by region for FY25');
await panel.click('#ask');
await panel.waitForSelector('#result tbody tr');
await panel.click('#result tbody tr');
await panel.evaluate(() => { document.querySelector('#plan').closest('details').remove(); });
const shot3 = await panel.locator('#resultSec').screenshot();
await ctx.close();

const FRAMES = [
  ['Ask AI about your spreadsheets.', 'The file never leaves your computer. Works on top of ChatGPT and Claude.', shot1],
  ['Only labels and checked words are sent.', 'Names and numbers in your question become placeholders that stay on your device.', shot2],
  ['Exact answers, computed locally.', 'Every number links back to the rows it came from. Export to Excel.', shot3],
];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
for (const [i, [title, sub, img]] of FRAMES.entries()) {
  await page.setContent(`<body style="margin:0;width:1280px;height:800px;box-sizing:border-box;padding:0 96px;display:flex;align-items:center;gap:72px;
    background:linear-gradient(135deg,#f2faf5,#dcefe3);font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',system-ui,sans-serif">
    <div style="flex:1">
      <div style="display:flex;align-items:center;gap:12px;font-weight:700;font-size:24px;color:#14532d"><img src="${ICON}" width="40" height="40">Cipher</div>
      <h1 style="font-size:54px;line-height:1.08;margin:30px 0 20px;color:#0b2e1a;letter-spacing:-.02em">${title}</h1>
      <p style="font-size:25px;line-height:1.4;color:#36504a;margin:0">${sub}</p>
    </div>
    <img src="${b64(img)}" style="${i === 0 ? 'height:704px' : 'width:560px;max-height:700px;object-fit:contain;object-position:top;background:#fff;padding:20px 22px'};border-radius:14px;box-shadow:0 24px 60px #0b2e1a33;border:1px solid #0b2e1a1a">
  </body>`);
  await page.screenshot({ path: path.join(OUT, `screenshot-${i + 1}.png`) });
}
await page.setViewportSize({ width: 440, height: 280 });
await page.setContent(`<body style="margin:0;width:440px;height:280px;box-sizing:border-box;padding:36px;display:flex;flex-direction:column;justify-content:center;gap:14px;
  background:linear-gradient(135deg,#f2faf5,#d6ecde);font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',system-ui,sans-serif;color:#0b2e1a">
  <div style="display:flex;align-items:center;gap:14px;font-weight:800;font-size:44px;letter-spacing:-.02em"><img src="${ICON}" width="64" height="64">Cipher</div>
  <div style="font-size:21px;line-height:1.35;color:#36504a">AI plans. Your computer computes.<br>Spreadsheets never leave your device.</div>
</body>`);
await page.screenshot({ path: path.join(OUT, 'promo-small.png') });
await browser.close();
console.log(fs.readdirSync(OUT));
