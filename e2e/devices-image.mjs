// docs/devices.png: the real web app on laptop, tablet and phone (screenshots from e2e/web.mjs).
// Run: npm run e2e:web && node e2e/devices-image.mjs
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const img = (n) => `data:image/png;base64,${fs.readFileSync(path.join(ROOT, 'docs/devices', n)).toString('base64')}`;
const ICON = img('../../icons/icon128.png');
const FONT = `-apple-system,BlinkMacSystemFont,'Segoe UI',system-ui,sans-serif`;
const shot = (src, w, h, pos = 'top') => `<div style="width:${w}px;height:${h}px;background:url(${src}) ${pos}/cover;border-radius:inherit"></div>`;
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1280, height: 640 }, deviceScaleFactor: 2 });
await p.setContent(`<body style="margin:0;width:1280px;height:640px;overflow:hidden;font-family:${FONT};color:#0b2e1a;position:relative;
  background:radial-gradient(circle at 12% 18%,#fff 0,#f1f8f3 45%,#dcefe3 100%)">
  <div style="position:absolute;left:72px;top:92px;width:400px">
    <div style="display:flex;align-items:center;gap:12px;font:800 24px ${FONT}"><img src="${ICON}" width="40" height="40">Cipher</div>
    <h1 style="font-size:60px;line-height:1.02;letter-spacing:-.035em;margin:28px 0 20px;font-weight:800">Every screen.<br><span style="color:#15803d">Same promise.</span></h1>
    <p style="font-size:19px;line-height:1.5;margin:0;color:#36504a">Chrome extension on your laptop.<br>Installable web app on phone and tablet.<br>Works offline. Your file never leaves.</p>
  </div>
  <!-- laptop -->
  <div style="position:absolute;left:530px;top:70px">
    <div style="width:640px;height:404px;background:#111;border-radius:22px 22px 6px 6px;padding:14px;box-sizing:border-box;box-shadow:0 30px 70px #0b2e1a40">
      <div style="border-radius:8px;overflow:hidden">${shot(img('desktop-top.png'), 612, 376)}</div></div>
    <div style="width:740px;height:18px;margin-left:-50px;background:linear-gradient(#d9dedb,#aeb5b1);border-radius:0 0 18px 18px"></div>
  </div>
  <!-- tablet -->
  <div style="position:absolute;left:1010px;top:262px;width:240px;height:336px;background:#111;border-radius:26px;padding:11px;box-sizing:border-box;box-shadow:0 30px 60px #0b2e1a55">
    <div style="border-radius:16px;overflow:hidden">${shot(img('tablet-result.png'), 218, 314, 'bottom')}</div></div>
  <!-- phone -->
  <div style="position:absolute;left:488px;top:272px;width:200px;height:336px;background:#111;border-radius:30px;padding:8px;box-sizing:border-box;box-shadow:0 30px 60px #0b2e1a55">
    <div style="border-radius:23px;overflow:hidden;position:relative">${shot(img('phone-result.png'), 184, 320, 'bottom')}
      <div style="position:absolute;top:7px;left:50%;transform:translateX(-50%);width:52px;height:15px;background:#111;border-radius:10px"></div></div></div>
</body>`);
await p.waitForTimeout(300);
await p.screenshot({ path: path.join(ROOT, 'docs/devices.png') });
await b.close();
console.log('devices ok', (fs.statSync(path.join(ROOT, 'docs/devices.png')).size / 1e6).toFixed(2), 'MB');
