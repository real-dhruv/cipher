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

// ---------- demo gif: the AI's view (left) next to the real Cipher panel (right) ----------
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
setTimeout(()=>{const p=document.createElement('pre');p.textContent=${JSON.stringify(JSON.stringify(PLAN))};document.getElementById('log').append(p);},1500);};
</script></body>`;

const PW = 420, PH = 600;
const ctx = await chromium.launchPersistentContext('', { channel: 'chromium', headless: true,
  viewport: { width: PW, height: PH }, deviceScaleFactor: 2, colorScheme: 'light',
  args: [`--disable-extensions-except=${ROOT}`, `--load-extension=${ROOT}`] });
let [sw] = ctx.serviceWorkers(); sw ??= await ctx.waitForEvent('serviceworker');
await ctx.route('https://chatgpt.com/**', (r) => r.fulfill({ contentType: 'text/html', body: FAKE }));
const panel = await ctx.newPage();
await panel.goto(`chrome-extension://${sw.url().split('/')[2]}/panel.html`);
const chat = await ctx.newPage();
await chat.goto('https://chatgpt.com/');
const stage = await ctx.newPage();
await stage.setViewportSize({ width: 1280, height: 800 });

const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const hl = (t) => esc(t).replace(/\{[TN]\d+\}/g, (m) => `<b style="background:#15803d;color:#fff;border-radius:5px;padding:0 4px">${m}</b>`);
// What the chat site actually received, read back from the page, cut to the parts that vary.
const chatView = async () => {
  const log = await chat.$$eval('#log pre', (ps) => ps.map((p) => p.textContent));
  if (!log.length) return `<div style="margin:auto;text-align:center;color:#6b7f78;font-size:19px">${lock.replace(/width="16" height="16"/, 'width="34" height="34"')}<div style="margin-top:12px">Nothing has been sent.</div></div>`;
  const sent = log[0];
  const part = (name) => sent.split(`\n${name}`)[1].split('\n\n')[0].trim();
  const reply = log[1] ? JSON.parse(log[1]).steps.map((s) => `{"op":"${s.op}"${s.where ? ',"where":[{"field":"customer","value":"{T1}"},…]' : ''}${s.by ? `,"by":${JSON.stringify(s.by)}` : ''}${s.fn ? `,"fn":"${s.fn}"` : ''}…}`).join('\n') : null;
  return `<div style="align-self:flex-end;max-width:88%;background:#eef2ef;border-radius:18px 18px 4px 18px;padding:16px 18px;font:14px/1.55 ui-monospace,SFMono-Regular,Menlo,monospace;color:#1d2a24">
      <div style="font:italic 14px ${FONT};color:#6b7f78;margin-bottom:8px">[Cipher] fixed instructions, identical for every user…</div>
      <div style="color:#6b7f78">TABLES</div><div>${hl(part('TABLES'))}</div>
      <div style="color:#6b7f78;margin-top:8px">QUESTION</div><div style="font-size:16px">${hl(part('QUESTION'))}</div></div>
    ${reply ? `<div style="align-self:flex-start;max-width:92%;margin-top:16px;padding:4px 2px;font:13px/1.6 ui-monospace,SFMono-Regular,Menlo,monospace;color:#36504a;white-space:pre">${hl(reply)}</div>`
      : `<div style="align-self:flex-start;margin-top:18px;color:#6b7f78;font-size:15px">AI is writing a plan…</div>`}
    <div style="margin-top:auto;align-self:center;display:flex;gap:8px;color:#15803d;font:700 13px ${FONT};letter-spacing:.1em;text-transform:uppercase">${lock} No rows · no names · no amounts</div>`;
};

const frames = [];
const shoot = async (seconds, html) => {
  const f = path.join(TMP, `f${String(frames.length).padStart(3, '0')}.png`);
  await stage.setContent(html);
  await stage.screenshot({ path: f });
  frames.push([f, seconds]);
};
const scene = async (seconds, step, title) => {
  const shot = b64(await panel.screenshot());
  await shoot(seconds, `<body style="margin:0;width:1280px;height:800px;box-sizing:border-box;padding:40px 70px;font-family:${FONT};color:#0b2e1a;
    background:radial-gradient(circle at 15% 0%,#fff 0,#f1f8f3 50%,#dcefe3 100%)">
    <div style="display:flex;align-items:center;gap:18px;height:70px;margin-bottom:30px">
      <span style="font:800 15px ${FONT};color:#15803d;background:#15803d1a;border-radius:99px;padding:6px 14px">${step} / 4</span>
      <h1 style="margin:0;font-size:44px;letter-spacing:-.03em;font-weight:800">${title}</h1></div>
    <div style="display:flex;gap:40px;height:${PH}px">
      <div style="flex:1;display:flex;flex-direction:column;background:#fff;border-radius:18px;box-shadow:0 24px 60px #0b2e1a26;border:1px solid #0b2e1a14;overflow:hidden">
        <div style="display:flex;align-items:center;gap:8px;padding:14px 18px;border-bottom:1px solid #0b2e1a12;color:#6b7f78;font-size:14px">
          <i style="width:11px;height:11px;border-radius:50%;background:#e2e8e4"></i><i style="width:11px;height:11px;border-radius:50%;background:#e2e8e4"></i><i style="width:11px;height:11px;border-radius:50%;background:#e2e8e4"></i>
          <span style="margin-left:10px">What the AI chat receives</span></div>
        <div style="flex:1;display:flex;flex-direction:column;padding:24px">${await chatView()}</div></div>
      <img src="${shot}" width="${PW}" height="${PH}" style="border-radius:18px;box-shadow:0 24px 60px #0b2e1a33;border:1px solid #0b2e1a1a">
    </div></body>`);
};
const scrollTo = (sel) => panel.evaluate((s) => window.scrollTo(0, s ? document.querySelector(s).getBoundingClientRect().top + scrollY - 10 : 0), sel);
const card = (seconds, sub) => shoot(seconds, `<body style="margin:0;width:1280px;height:800px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;
  font-family:${FONT};color:#0b2e1a;background:radial-gradient(circle at 50% 30%,#fff 0,#f1f8f3 50%,#dcefe3 100%)">
  <div style="display:flex;align-items:center;gap:16px;font:800 34px ${FONT}"><img src="${ICON}" width="64" height="64">Cipher</div>
  <h1 style="margin:0;font-size:92px;line-height:1;letter-spacing:-.04em;font-weight:800;text-align:center">Ask AI.<br><span style="color:#15803d">Keep your data.</span></h1>
  <p style="margin:0;font-size:26px;color:#36504a">${sub}</p></body>`);

await card(2.2, 'ChatGPT and Claude, without uploading your spreadsheet.');
await panel.check('#on');
await panel.setInputFiles('#file', FILE);
await panel.selectOption('.table select', 'sales');
await scene(2.6, 1, 'Add a spreadsheet. It stays on your laptop.');
await scrollTo('#q');
await panel.focus('#q');
for (let i = 3; i < QUESTION.length; i += 3) { await panel.fill('#q', QUESTION.slice(0, i)); await scene(0.07, 2, 'Ask in plain words.'); }
await panel.fill('#q', QUESTION);
await scene(2.8, 2, 'Names and numbers become placeholders.');
await panel.click('#ask');
await scrollTo('#q');
await scene(2.0, 3, 'The AI sees labels and a question. Nothing else.');
await chat.waitForSelector('#log pre:nth-child(2)');
await scene(2.6, 3, 'It writes a plan. It never sees a row.');
await panel.waitForSelector('#result tbody tr');
await panel.click('#result tbody tr');
await scrollTo('#resultSec');
await scene(4.0, 4, 'Your laptop does the maths. Exactly.');
await card(2.6, 'Free and open source · github.com/real-dhruv/cipher');
await ctx.close();

const list = path.join(TMP, 'frames.txt');
fs.writeFileSync(list, frames.map(([f, d]) => `file '${f}'\nduration ${d}`).join('\n') + `\nfile '${frames.at(-1)[0]}'\n`);
const palette = path.join(TMP, 'palette.png');
const scale = `scale=${process.env.GIF_W ?? 960}:-1:flags=lanczos`;
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-vf', `${scale},palettegen=stats_mode=diff`, palette]);
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-i', palette,
  '-lavfi', `${scale}[x];[x][1:v]paletteuse=dither=none:diff_mode=rectangle`, '-loop', '0', path.join(DOCS, 'demo.gif')]);
console.log('demo ok', frames.length, 'frames', (fs.statSync(path.join(DOCS, 'demo.gif')).size / 1e6).toFixed(2), 'MB', TMP);
