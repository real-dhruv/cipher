// The Cipher side panel: an extension page the chat site cannot read. Files, mappings and results live
// only here. This page has no network access (CSP connect-src 'none'); the only text that leaves it is
// the prompt built by core/gate.js.
// The same page is also the web app (any device): there is no chrome.* API, so the user copies the
// prompt into ChatGPT/Claude and pastes the reply back. Still no network access, still nothing uploaded.
import * as XLSX from './vendor/xlsx.mjs';
import { ROLES, KINDS, checkQuestion, buildPrompt, buildRepair, isWordPrefix } from './core/gate.js';
import { validatePlan, extractJSON, PlanError } from './core/plan.js';
import { loadTable, run, fmt, toDecimal } from './core/engine.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MAX_FILE = 25 * 1024 * 1024;
const EXT = !!globalThis.chrome?.storage?.local;
const store = EXT ? chrome.storage.local : {
  get: async (keys) => Object.fromEntries(keys.map((k) => [k, JSON.parse(localStorage.getItem(`cipher.${k}`)) ?? undefined])),
  set: async (o) => { for (const [k, v] of Object.entries(o)) localStorage.setItem(`cipher.${k}`, JSON.stringify(v)); },
};
let sample = null; // web only: the built-in synthetic example

const state = { on: false, files: [], settings: { fyStartMonth: 4, dateOrder: 'DMY' }, prep: null, result: null };

// Header-name hints for suggesting a role. Runs locally; headers are never sent.
const HINTS = {
  date: ['date', 'dt', 'posted', 'posting date', 'value date'], revenue: ['revenue', 'sales', 'turnover', 'net sales'],
  cost: ['cost', 'cogs'], expense: ['expense', 'expenses', 'spend'], budget: ['budget', 'plan', 'planned'],
  actual: ['actual', 'actuals'], debit: ['debit', 'dr', 'withdrawal', 'withdrawals'], credit: ['credit', 'cr', 'deposit', 'deposits'],
  balance: ['balance', 'bal'], tax: ['tax', 'gst', 'vat', 'tds'], price: ['price', 'rate', 'unit price'],
  quantity: ['qty', 'quantity', 'units'], amount: ['amount', 'amt', 'value', 'total'],
  category: ['category', 'head', 'type', 'expense head'], region: ['region', 'zone', 'territory', 'branch', 'state'],
  product: ['product', 'sku', 'item'], customer: ['customer', 'client', 'party', 'buyer'], supplier: ['supplier', 'vendor'],
  account: ['account', 'ledger', 'gl', 'a/c'], department: ['department', 'dept', 'cost centre', 'cost center'],
  description: ['description', 'narration', 'particulars', 'memo', 'details'],
  reference: ['ref', 'reference', 'cheque', 'chq', 'utr', 'voucher', 'txn id', 'transaction id', 'ref no'],
  currency: ['currency', 'ccy', 'cur'], employee: ['employee', 'emp', 'staff'], project: ['project'],
  status: ['status'], invoice: ['invoice', 'invoice no', 'bill no', 'inv'],
};
function suggest(header, used) {
  const h = String(header ?? '').toLowerCase();
  for (const [role, words] of Object.entries(HINTS)) {
    if (!used.has(role) && words.some((w) => new RegExp(`(^|[^a-z])${w.replace(/[/]/g, '\\/')}([^a-z]|$)`).test(h))) return role;
  }
  return '';
}

// ---------- files ----------

async function addFile(file) {
  if (state.files.length >= 2) return setStatus('Cipher handles up to two tables at a time.');
  if (file.size > MAX_FILE) return setStatus('That file is larger than 25 MB.');
  const buf = await file.arrayBuffer();
  // SheetJS reads cached cell values only: it never runs formulas or macros and never follows external links.
  const wb = /\.csv$/i.test(file.name)
    ? XLSX.read(new TextDecoder().decode(buf), { type: 'string', raw: true })
    : XLSX.read(buf, { type: 'array' });
  const f = { name: file.name, wb, sheet: wb.SheetNames[0] };
  readSheet(f);
  state.files.push(f);
  renderTables();
}

function readSheet(f) {
  const ws = f.wb.Sheets[f.sheet];
  f.aoa = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null, blankrows: true });
  f.firstRow = ws['!ref'] ? XLSX.utils.decode_range(ws['!ref']).s.r + 1 : 1;
  f.missingFormulas = Object.keys(ws).filter((k) => k[0] !== '!' && ws[k].f && ws[k].v === undefined).length;
  const used = new Set();
  f.mapping = Object.fromEntries((f.aoa[0] ?? []).map((h, i) => {
    const r = suggest(h, used);
    if (r) used.add(r);
    return [i, r];
  }));
}

function renderTables() {
  const box = $('tables');
  box.replaceChildren();
  state.files.forEach((f, idx) => {
    const id = `t${idx + 1}`;
    const remove = el('button', { className: 'secondary', textContent: 'Remove', onclick: () => { state.files.splice(idx, 1); renderTables(); } });
    const card = el('div', { className: 'table' }, el('div', { className: 'head' }, el('span', { textContent: `${id} · ${f.name}` }), remove));
    if (f.wb.SheetNames.length > 1) {
      const sel = el('select', { onchange: () => { f.sheet = sel.value; readSheet(f); renderTables(); } },
        ...f.wb.SheetNames.map((n) => el('option', { value: n, textContent: n, selected: n === f.sheet })));
      card.append(sel);
    }
    const kind = el('select', { onchange: () => { f.kind = kind.value; update(); } },
      ...KINDS.map((k) => el('option', { value: k, textContent: k === 'other' ? 'this table is… (optional)' : `this table is: ${k}`, selected: (f.kind ?? 'other') === k })));
    card.append(kind);
    if (f.missingFormulas) card.append(el('p', { className: 'error', textContent: `${f.missingFormulas} formula cell(s) have no saved value and will be blank. Open and save the file in Excel first.` }));
    const map = el('div', { className: 'map' });
    (f.aoa[0] ?? []).forEach((h, i) => {
      const sample = f.aoa.slice(1).find((r) => r?.[i] !== null && r?.[i] !== undefined)?.[i];
      const sel = el('select', { onchange: () => { f.mapping[i] = sel.value; update(); } },
        el('option', { value: '', textContent: '— not used —' }),
        ...Object.entries(ROLES).map(([r, t]) => el('option', { value: r, textContent: `${r} (${t})`, selected: f.mapping[i] === r })));
      map.append(el('span', { title: `e.g. ${sample ?? ''}`, textContent: String(h ?? `Column ${i + 1}`) }), sel);
    });
    card.append(el('p', { className: 'hint', textContent: 'Say what each column is. Only these generic labels are sent, never your column names or values.' }), map);
    box.append(card);
  });
  $('addWrap').hidden = state.files.length >= 2;
  update();
}

// ---------- question → outbound prompt ----------

// Mid-word or inside an open quote: not an error yet.
function typing(q, checked) {
  if ((q.match(/"/g) ?? []).length % 2) return true;
  const last = q.match(/[\p{L}][\p{L}\p{N}'-]*$/u)?.[0].toLowerCase();
  const words = checked.blocked.filter((b) => !b.startsWith('('));
  return !!last && words.length === 1 && words[0].toLowerCase() === last && isWordPrefix(last);
}

function prepare() {
  const tables = state.files.map((f, i) => ({ id: `t${i + 1}`, f, kind: f.kind ?? 'other', roles: Object.values(f.mapping).filter(Boolean) }));
  const checked = checkQuestion($('q').value);
  const todo = []; // not done yet: shown neutrally
  const problems = []; // something to fix: shown in red
  if (!tables.length) todo.push('Add a table, then ask a question.');
  for (const t of tables) {
    if (!t.roles.length) todo.push(`Pick at least one column label for ${t.id}.`);
    if (new Set(t.roles).size !== t.roles.length) problems.push(`${t.id}: each label can be used for only one column.`);
  }
  if (!$('q').value.trim()) { if (tables.length) todo.push('Type a question.'); }
  else if (!checked.ok && typing($('q').value, checked)) todo.push('…');
  else if (!checked.ok) problems.push(`Not allowed: ${checked.blocked.join(', ')}. Use finance words; put names in "quotes".`);
  if (todo.length || problems.length) return { todo, problems, checked };
  return { checked, tables, prompt: buildPrompt(checked, tables) };
}

function update() {
  const p = prepare();
  state.prep = p.prompt ? p : null;
  const qc = $('qcheck');
  qc.replaceChildren();
  if (p.problems?.length) qc.append(el('span', { className: 'blocked', textContent: p.problems.join(' ') }));
  else if (p.todo?.length) qc.append(el('span', { textContent: p.todo.join(' ') }));
  else {
    qc.append(el('div', { className: 'sent' }, el('span', { className: 'ok', textContent: '✓ Will send: ' }), el('span', { textContent: p.checked.text })));
    const vals = Object.entries(p.checked.params);
    if (vals.length) qc.append(el('div', { className: 'kept', textContent: `Kept on this computer: ${vals.map(([k, v]) => `{${k}} = ${v.value}`).join(', ')}` }));
  }
  $('outbound').textContent = state.prep?.prompt ?? '';
  $('ask').disabled = !state.on || !state.prep;
  $('copy').disabled = !state.prep;
  $('runReply').disabled = !state.prep;
  $('canned').hidden = !(sample && $('q').value === sample.QUESTION && state.files[0]?.name === sample.NAME);
  $('state').textContent = !EXT
    ? 'Runs entirely in this browser. Your file is never uploaded: this page is blocked from making any network request.'
    : state.on
    ? 'On. The ChatGPT/Claude chat box is locked: ask here instead. Files never leave this computer.'
    : 'Off. ChatGPT and Claude work as normal. Turn on to use your files privately.';
}

// ---------- ask, validate, run ----------

const CHAT_URLS = ['https://chatgpt.com/*', 'https://claude.ai/*'];

// The chat tab to use: the active tab if it is a chat site, else the most recently used chat tab.
async function chatTab() {
  const [active] = await chrome.tabs.query({ active: true, lastFocusedWindow: true, url: CHAT_URLS });
  if (active) return active;
  const tabs = await chrome.tabs.query({ url: CHAT_URLS });
  return tabs.sort((a, b) => (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0))[0] ?? null;
}

async function sendToChat(text) {
  const tab = await chatTab();
  if (!tab) return { ok: false, error: 'Open chatgpt.com or claude.ai in a tab first.' };
  const host = new URL(tab.url).hostname;
  setStatus(`Sending to ${host}… (only the text shown under "Exactly what will be sent")`);
  try {
    return await chrome.tabs.sendMessage(tab.id, { type: 'ask', text });
  } catch {
    return { ok: false, error: `Couldn't reach ${host}. Reload that tab once (needed after installing Cipher).` };
  }
}

async function ask() {
  const prep = state.prep;
  if (!prep) return;
  setStatus('Sending the checked question…');
  $('ask').disabled = true;
  let res = await sendToChat(prep.prompt);
  let planError = res?.ok ? execute(res.reply, prep) : null;
  if (planError) {
    // One repair round. Only the validator's message goes back; it is built without seeing any data.
    setStatus('The plan broke a rule. Asking the AI to fix it…');
    res = await sendToChat(buildRepair(planError));
    if (res?.ok) execute(res.reply, prep);
  }
  $('ask').disabled = false;
  if (!res?.ok) {
    setStatus(`${res?.error ?? 'Something went wrong.'} You can do it by hand below.`);
    $('manual').open = true;
  }
}

function execute(replyText, prep) {
  $('resultSec').hidden = false;
  for (const id of ['error', 'src']) $(id).textContent = '';
  for (const id of ['notes', 'result', 'plan']) $(id).replaceChildren();
  state.result = null;
  try {
    const plan = extractJSON(replyText);
    const loaded = Object.fromEntries(prep.tables.map(({ id, f }) => [id,
      loadTable({ id, label: `${f.name}${f.wb.SheetNames.length > 1 ? `!${f.sheet}` : ''}`, aoa: f.aoa, mapping: f.mapping, firstRow: f.firstRow, settings: { ...state.settings, date1904: !!f.wb.Workbook?.WBProps?.date1904 } })]));
    const v = validatePlan(plan, Object.fromEntries(Object.entries(loaded).map(([k, t]) => [k, t.schema])), prep.checked.params);
    if (v.error) throw new Error(`The AI says it can't answer this with the allowed operations: ${v.error}`);
    for (const s of v.steps) $('plan').append(el('li', { textContent: JSON.stringify(s) }));
    const res = run(v, loaded, prep.checked.params, state.settings);
    for (const n of [...Object.values(loaded).flatMap((t) => t.notes), ...res.notes]) $('notes').append(el('li', { textContent: n }));
    for (const n of placeholderHints(v.steps, loaded, prep.checked.params)) $('notes').append(el('li', { className: 'hint-fix', textContent: n }));
    state.result = res;
    renderResult(res);
    setStatus(`Done. ${res.rows.length} row(s).`);
  } catch (e) {
    $('error').textContent = `Nothing was computed. ${e.message}`;
    setStatus('');
    return e instanceof PlanError ? e.message : null; // data errors (ExecError) are never sent back
  }
  return null;
}

// The AI never sees what a quoted name is, so it may filter the wrong column ("{T1}" as a region when it is a
// customer). Check locally and say which column does hold it. Nothing here is sent anywhere.
function placeholderHints(steps, loaded, params) {
  const hints = [];
  const norm = (x) => String(x ?? '').trim().toLowerCase();
  for (const st of steps) {
    if (st.op !== 'filter') continue;
    for (const c of st.where) {
      const p = typeof c.value === 'string' && params[c.value.slice(1, -1)];
      if (c.cmp !== 'eq' || !p || p.kind !== 'text') continue;
      const want = norm(p.value);
      const has = (f) => Object.values(loaded).some((t) => t.schema.get(f) === 'text' && t.rows.some((r) => norm(r[f]) === want));
      if (has(c.field)) continue;
      const elsewhere = [...new Set(Object.values(loaded).flatMap((t) => [...t.schema].filter(([f, ty]) => ty === 'text' && f !== c.field).map(([f]) => f)))].filter(has);
      hints.push(elsewhere.length
        ? `"${p.value}" isn't a ${c.field}, so this matched nothing. It is a ${elsewhere.join(' / ')}: ask again with "${elsewhere[0]} \"${p.value}\"".`
        : `"${p.value}" doesn't appear in ${c.field}, so this matched nothing.`);
    }
  }
  return hints;
}

// "sales.xlsx row 17", "sales.xlsx row 18" → "sales.xlsx rows 17, 18"
function describeSources(src) {
  const byFile = new Map();
  for (const ref of src) {
    const m = /^(.*) row (\d+)$/.exec(ref);
    const [file, row] = m ? [m[1], m[2]] : [ref, ''];
    if (!byFile.has(file)) byFile.set(file, []);
    byFile.get(file).push(row);
  }
  const parts = [...byFile].map(([file, rows]) => `${file} rows ${rows.slice(0, 60).join(', ')}${rows.length > 60 ? `, … (+${rows.length - 60})` : ''}`);
  return `From ${src.length} source row${src.length === 1 ? '' : 's'}: ${parts.join('; ')}`;
}

function renderResult({ rows, schema }) {
  const fields = [...schema.keys()];
  const numeric = (t) => ['money', 'number', 'percent'].includes(t);
  const head = el('thead', {}, el('tr', {}, ...fields.map((f) => el('th', { className: numeric(schema.get(f)) ? 'num' : '', textContent: f.replace(/_/g, ' ') }))));
  const body = el('tbody');
  for (const r of rows.slice(0, 1000)) {
    body.append(el('tr', { onclick: (e) => { body.querySelector('.picked')?.classList.remove('picked'); e.currentTarget.classList.add('picked'); $('src').textContent = describeSources(r._src); } },
      ...fields.map((f) => el('td', { className: numeric(schema.get(f)) ? 'num' : '', textContent: fmt(r[f], schema.get(f)) }))));
  }
  $('result').replaceChildren(head, body);
  if (rows.length > 1000) $('notes').append(el('li', { textContent: `Showing the first 1000 of ${rows.length} rows; export has all.` }));
  $('resultSec').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function exportXlsx() {
  const { rows, schema } = state.result;
  const fields = [...schema.keys()];
  const cell = (v, t) => (v === null ? null : ['money', 'number', 'percent'].includes(t) ? Number(toDecimal(v, 4).replace(/,/g, '')) : v);
  // Text cells are written as plain strings (never formulas), so "=..." values cannot execute in Excel.
  const aoa = [[...fields, 'source rows'], ...rows.map((r) => [...fields.map((f) => cell(r[f], schema.get(f))), r._src.slice(0, 20).join('; ') + (r._src.length > 20 ? ` (+${r._src.length - 20} more)` : '')])];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), 'Result');
  XLSX.writeFile(wb, 'cipher-result.xlsx');
}

// ---------- wiring ----------

const setStatus = (t) => { $('status').textContent = t; };

$('fy').append(...MONTHS.map((m, i) => el('option', { value: i + 1, textContent: m })));
store.get(['on', 'settings']).then((s) => {
  state.on = !EXT || !!s.on;
  Object.assign(state.settings, s.settings);
  $('on').checked = state.on;
  $('onLabel').textContent = state.on ? 'On' : 'Off';
  $('fy').value = state.settings.fyStartMonth;
  $('order').value = state.settings.dateOrder;
  update();
});
$('on').onchange = () => {
  state.on = $('on').checked;
  $('onLabel').textContent = state.on ? 'On' : 'Off';
  store.set({ on: state.on });
  update();
};
const saveSettings = () => {
  state.settings = { fyStartMonth: +$('fy').value, dateOrder: $('order').value };
  store.set({ settings: state.settings });
};
$('fy').onchange = saveSettings;
$('order').onchange = saveSettings;
$('file').onchange = async (e) => {
  for (const f of e.target.files) {
    try { await addFile(f); } catch (err) { setStatus(`Could not read ${f.name}: ${err.message}`); }
  }
  e.target.value = '';
};
$('q').oninput = update;
$('ask').onclick = ask;
$('copy').onclick = async () => {
  await navigator.clipboard.writeText(state.prep.prompt);
  setStatus('Prompt copied. Paste it into the chat box, click send, then paste the reply below.');
};
$('runReply').onclick = () => execute($('replyBox').value, state.prep);
$('export').onclick = exportXlsx;

if (!EXT) {
  document.body.classList.add('web');
  $('manual').open = true;
  $('manual').querySelector('summary').textContent = 'Ask your AI';
  $('manual').querySelector('.hint').textContent = 'Copy the prompt, paste it into ChatGPT or Claude (app or website), then paste the reply here.';
  document.head.append(el('link', { rel: 'manifest', href: 'manifest.webmanifest' }), el('link', { rel: 'apple-touch-icon', href: 'icons/apple-touch-icon.png' }));
  navigator.serviceWorker?.register('sw.js').catch(() => {}); // offline + installable
  $('sample').onclick = async () => {
    sample ??= await import('./sample.js');
    const ws = XLSX.utils.aoa_to_sheet(sample.AOA);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sales');
    state.files = [];
    await addFile(new File([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })], sample.NAME));
    state.files[0].kind = 'sales';
    renderTables();
    $('q').value = sample.QUESTION;
    update();
  };
  $('canned').onclick = () => { $('replyBox').value = JSON.stringify(sample.PLAN); execute($('replyBox').value, state.prep); };
}
