// Brand assets for the repo page, from the REAL extension UI (synthetic data, fake chat page):
//   docs/hero.png  (1280x640 @2x — README hero + GitHub social preview)
//   docs/demo.gif  (animated walkthrough of the real panel)
// Run: node e2e/brand.mjs
import { chromium } from 'playwright';
import * as XLSX from '../vendor/xlsx.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CASES } from '../eval/bench.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const DOCS = path.join(ROOT, 'docs');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'cipher-brand-'));
const b64 = (buf) => `data:image/png;base64,${buf.toString('base64')}`;
const ICON = b64(fs.readFileSync(path.join(ROOT, 'icons/icon128.png')));
const FONT = `-apple-system,BlinkMacSystemFont,'Segoe UI',system-ui,sans-serif`;

// ---------- hero ----------
const browser = await chromium.launch();
const hero = await browser.newPage({ viewport: { width: 1280, height: 640 }, deviceScaleFactor: 2 });
const lock = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`;
await hero.setContent(`<body style="margin:0;width:1280px;height:640px;box-sizing:border-box;padding:64px 72px;display:flex;align-items:center;gap:56px;
  background:radial-gradient(circle at 15% 20%,#ffffff 0,#f1f8f3 45%,#dcefe3 100%);font-family:${FONT};color:#0b2e1a">
  <div style="flex:1.05">
    <div style="display:flex;align-items:center;gap:14px;font-weight:800;font-size:30px;letter-spacing:-.01em"><img src="${ICON}" width="52" height="52">Cipher</div>
    <h1 style="font-size:76px;line-height:1.02;margin:34px 0 22px;letter-spacing:-.035em;font-weight:800">Ask AI.<br><span style="color:#15803d">Keep your data.</span></h1>
    <p style="font-size:25px;line-height:1.4;margin:0;color:#36504a">ChatGPT and Claude plan.<br>Your laptop does the maths.<br>Your spreadsheet never leaves.</p>
  </div>
  <div style="flex:1;display:flex;flex-direction:column;gap:16px">
    <div style="background:#0b2e1a;color:#d4f0dd;border-radius:18px;padding:22px 24px;box-shadow:0 20px 50px #0b2e1a40">
      <div style="font:700 13px ${FONT};letter-spacing:.12em;text-transform:uppercase;color:#86efac;margin-bottom:12px">What the AI sees</div>
      <div style="font:15px/1.6 ui-monospace,SFMono-Regular,Menlo,monospace">t1 (sales): date · region · customer ·<br>&nbsp;&nbsp;revenue(money) · cost(money)<br><span style="color:#fff">"gross margin by region for {T1} in fy25"</span></div>
    </div>
    <div style="display:flex;align-items:center;gap:10px;color:#15803d;font:700 13px ${FONT};letter-spacing:.12em;text-transform:uppercase;padding-left:6px">
      ${lock}<span style="flex:1;border-top:2px dashed #15803d66"></span>never sent<span style="flex:1;border-top:2px dashed #15803d66"></span>${lock}</div>
    <div style="background:#fff;border-radius:18px;padding:20px 24px;box-shadow:0 20px 50px #0b2e1a26;border:1px solid #0b2e1a14">
      <div style="font:700 13px ${FONT};letter-spacing:.12em;text-transform:uppercase;color:#15803d;margin-bottom:10px">What stays on your laptop</div>
      <table style="width:100%;border-collapse:collapse;font:14px/1.9 ${FONT};font-variant-numeric:tabular-nums">
        <tr style="color:#6b7f78;font-size:12px"><td>Client</td><td>Zone</td><td style="text-align:right">Net Sales</td><td style="text-align:right">COGS</td></tr>
        <tr style="border-top:1px solid #0001"><td>Blue Lotus Ltd</td><td>North</td><td style="text-align:right">12,40,500.00</td><td style="text-align:right">8,02,115.40</td></tr>
        <tr style="border-top:1px solid #0001"><td>Blue Lotus Ltd</td><td>South</td><td style="text-align:right">8,75,210.50</td><td style="text-align:right">5,11,940.25</td></tr>
        <tr style="border-top:1px solid #0001"><td>Crescent Foods</td><td>West</td><td style="text-align:right">3,10,999.75</td><td style="text-align:right">2,48,800.00</td></tr>
      </table>
      <div style="margin-top:12px;padding:10px 12px;border-radius:10px;background:#f0faf3;font:600 14px ${FONT};color:#14532d">Result, computed locally: North 35.34% · South 41.51%</div>
    </div>
  </div>
</body>`);
await hero.screenshot({ path: path.join(DOCS, 'hero.png') });
await browser.close();
console.log('hero ok');

// ---------- demo gif ----------
const aoa = CASES.find((c) => c.id === 'S3').data.t1.aoa.map((r, i) => (i ? r.map((v, j) => (j >= 4 ? Number(v) : v)) : r));
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), 'Sales');
const FILE = path.join(TMP, 'sales-q3.xlsx');
fs.writeFileSync(FILE, XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));
const QUESTION = 'gross margin by region for "Blue Lotus Ltd" in FY25';
const PLAN = { steps: [
  { id: 'f', op: 'filter', in: 't1', where: [{ field: 'customer', cmp: 'eq', value: '{T1}' }, { field: 'date', cmp: 'fy', value: 'FY25' }] },
  { id: 'g', op: 'group', in: 'f', by: ['region'], aggs: [{ fn: 'sum', field: 'revenue', as: 'revenue' }, { fn: 'sum', field: 'cost', as: 'cost' }] },
  { id: 'p', op: 'derive', in: 'g', as: 'gross_profit', fn: 'sub', left: 'revenue', right: 'cost' },
  { id: 'm', op: 'derive', in: 'p', as: 'margin_pct', fn: 'pct', left: 'gross_profit', right: 'revenue' },
  { id: 'o', op: 'sort', in: 'm', by: 'margin_pct', desc: true }], result: 'o' };
const FAKE = `<!doctype html><body><div id="prompt-textarea" class="ProseMirror" contenteditable="true"></div>
<button data-testid="send-button" disabled>send</button><div id="log"></div><script>
const box=document.getElementById('prompt-textarea'),btn=document.querySelector('button');
box.addEventListener('input',()=>{btn.disabled=!box.innerText.trim();});
btn.onclick=()=>{const u=document.createElement('pre');u.textContent=box.innerText;document.getElementById('log').append(u);box.innerText='';
setTimeout(()=>{const p=document.createElement('pre');p.textContent=${JSON.stringify(JSON.stringify(PLAN))};document.getElementById('log').append(p);},900);};
</script></body>`;

const ctx = await chromium.launchPersistentContext('', { channel: 'chromium', headless: true,
  viewport: { width: 400, height: 720 }, deviceScaleFactor: 2,
  args: [`--disable-extensions-except=${ROOT}`, `--load-extension=${ROOT}`] });
let [sw] = ctx.serviceWorkers(); sw ??= await ctx.waitForEvent('serviceworker');
await ctx.route('https://chatgpt.com/**', (r) => r.fulfill({ contentType: 'text/html', body: FAKE }));
const panel = await ctx.newPage();
await panel.goto(`chrome-extension://${sw.url().split('/')[2]}/panel.html`);
const chat = await ctx.newPage();
await chat.goto('https://chatgpt.com/');

const frames = [];
const scrollTo = (sel) => panel.evaluate((s) => window.scrollTo(0, s ? document.querySelector(s).getBoundingClientRect().top + scrollY - 10 : 0), sel);
const frame = async (seconds) => {
  const f = path.join(TMP, `f${String(frames.length).padStart(3, '0')}.png`);
  await panel.screenshot({ path: f });
  frames.push([f, seconds]);
};
await frame(1.4);
await panel.check('#on');
await frame(0.9);
await panel.setInputFiles('#file', FILE);
await panel.selectOption('.table select', 'sales');
await frame(2.2);
await scrollTo('#q');
for (let i = 4; i < QUESTION.length; i += 4) { await panel.fill('#q', QUESTION.slice(0, i)); await frame(0.07); }
await panel.fill('#q', QUESTION);
await frame(3.2);
await panel.click('#ask');
await frame(1.0);
await panel.waitForSelector('#result tbody tr');
await panel.click('#result tbody tr');
await scrollTo('#resultSec');
await frame(4.2);
await ctx.close();

const list = path.join(TMP, 'frames.txt');
fs.writeFileSync(list, frames.map(([f, d]) => `file '${f}'\nduration ${d}`).join('\n') + `\nfile '${frames.at(-1)[0]}'\n`);
const palette = path.join(TMP, 'palette.png');
const scale = 'scale=440:-1:flags=lanczos';
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-vf', `${scale},palettegen=stats_mode=diff`, palette]);
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-i', palette,
  '-lavfi', `${scale}[x];[x][1:v]paletteuse=dither=none:diff_mode=rectangle`, '-loop', '0', path.join(DOCS, 'demo.gif')]);
console.log('demo ok', frames.length, 'frames', (fs.statSync(path.join(DOCS, 'demo.gif')).size / 1e6).toFixed(2), 'MB');
