// The web app (same page as the extension panel, no chrome.* APIs) on phone, tablet and desktop.
// Serves the built site/ at https://cipher.test/ and checks: sample data → copy prompt → paste reply → exact result,
// prompt == what the page shows, and the page cannot reach the network. Saves screenshots to docs/devices/.
// Run: npm run site && node e2e/web.mjs
import { chromium, devices } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as XLSX from '../vendor/xlsx.mjs';
import { checkQuestion } from '../core/gate.js';
import { validatePlan } from '../core/plan.js';
import { loadTable, run, fmt } from '../core/engine.js';
import * as sample from '../web/sample.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const SITE = path.join(ROOT, 'site');
const SHOTS = path.join(ROOT, 'docs/devices');
fs.mkdirSync(SHOTS, { recursive: true });
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', png: 'image/png', webmanifest: 'application/manifest+json' };

// Expected answer, computed directly with the engine.
const t1 = loadTable({ id: 't1', label: 'x', aoa: sample.AOA, mapping: { 0: 'date', 1: 'region', 2: 'product', 3: 'customer', 4: 'quantity', 5: 'revenue', 6: 'cost' }, firstRow: 1, settings: { fyStartMonth: 4, dateOrder: 'DMY' } });
const checked = checkQuestion(sample.QUESTION);
const v = validatePlan(sample.PLAN, { t1: t1.schema }, checked.params);
const res = run(v, { t1 }, checked.params, { fyStartMonth: 4 });
const want = res.rows.map((r) => [...res.schema.keys()].map((f) => fmt(r[f], res.schema.get(f))));

const PROFILES = {
  phone: { ...devices['iPhone 15 Pro'], defaultBrowserType: undefined },
  tablet: { ...devices['iPad Pro 11'], defaultBrowserType: undefined },
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 },
};
const browser = await chromium.launch();
for (const [name, profile] of Object.entries(PROFILES)) {
  const ctx = await browser.newContext({ ...profile, serviceWorkers: 'block', colorScheme: 'light' });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'https://cipher.test' });
  const hosts = new Set();
  await ctx.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    hosts.add(u.host);
    if (u.host !== 'cipher.test') return r.abort();
    const file = path.join(SITE, u.pathname === '/' ? 'index.html' : u.pathname);
    if (!file.startsWith(SITE) || !fs.existsSync(file)) return r.fulfill({ status: 404 });
    await r.fulfill({ body: fs.readFileSync(file), contentType: TYPES[path.extname(file).slice(1)] ?? 'application/octet-stream' });
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('https://cipher.test/');
  assert.equal(await page.evaluate(() => document.body.classList.contains('web')), true);
  assert.equal(await page.isVisible('#on'), false, 'extension switch shown in web app');
  assert.equal(await page.isVisible('#ask'), false, 'extension Ask button shown in web app');
  await page.click('#sample');
  await page.waitForSelector('.table');
  assert.match(await page.textContent('#qcheck'), /Will send/);
  await page.click('#copy');
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  assert.equal(copied, await page.textContent('#outbound'));
  assert.ok(!/Delta Retail|North|14206/.test(copied), 'prompt contains data');
  await page.screenshot({ path: path.join(SHOTS, `${name}-ask.png`) });
  await page.click('#canned');
  await page.waitForSelector('#result tbody tr');
  const rows = await page.$$eval('#result tbody tr', (trs) => trs.map((tr) => [...tr.cells].map((c) => c.textContent)));
  assert.deepEqual(rows, want);
  await page.click('#result tbody tr');
  await page.evaluate(() => document.getElementById('resultSec').scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(SHOTS, `${name}-result.png`) });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(SHOTS, `${name}-top.png`) });
  if (name === 'desktop') { // a quoted customer filtered as a region: Cipher must explain locally
    await page.fill('#q', 'gross margin by product for "Delta Retail" in FY25');
    await page.fill('#replyBox', JSON.stringify({ steps: [{ id: 'f', op: 'filter', in: 't1', where: [{ field: 'region', cmp: 'eq', value: '{T1}' }] }], result: 'f' }));
    await page.click('#runReply');
    assert.match(await page.textContent('#notes'), /"Delta Retail" isn't a region.*It is a customer/);
  }
  const blocked = await page.evaluate(() => fetch('https://cipher.test/x').then(() => false, () => true));
  assert.equal(blocked, true, 'web app could make a network request');
  assert.deepEqual([...hosts], ['cipher.test'], 'loaded something from another host');
  assert.deepEqual(errors.filter((e) => !/Content Security Policy|connect-src/.test(e)), []);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.ok(overflow <= 0, `${name}: page scrolls sideways by ${overflow}px`);
  console.log(`${name} ok`);
  await ctx.close();
}
await browser.close();
console.log('WEB E2E OK');
