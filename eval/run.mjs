// Runs the benchmark against real frontier models, through the exact production gate/validator/engine.
//   node eval/run.mjs --tag baseline [--set main|heldout|hard] [--mode cipher|paste] [--models claude-opus,gpt-5.6-sol] [--only S1,S2]
// cipher mode: the models only ever see the outbound prompt (synthetic data never leaves this process).
// paste mode: the BASELINE people use today. The whole table is pasted into the prompt as CSV and the model
// answers directly. Scored with the same checker, so the two modes are comparable.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CASES as MAIN, HELDOUT, HARD } from './bench.mjs';
import { checkQuestion, buildPrompt, buildRepair } from '../core/gate.js';
import { validatePlan, extractJSON, PlanError } from '../core/plan.js';
import { loadTable, run, toDecimal } from '../core/engine.js';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const TAG = arg('tag', 'run');
const CASES = { main: MAIN, heldout: HELDOUT, hard: HARD }[arg('set', 'main')];
const MODE = arg('mode', 'cipher');
const ONLY = arg('only', '') && new Set(arg('only').split(','));
const CONC = +arg('concurrency', 3);
const TIMEOUT = +arg('timeout', 300) * 1000; // per model call
const SETTINGS = { fyStartMonth: 4, dateOrder: 'DMY' };

const MODELS = {
  'claude-opus': () => ({ cmd: 'claude', args: ['-p', '--tools', '', '--strict-mcp-config', '--disable-slash-commands', '--setting-sources', '', '--no-session-persistence', '--model', 'opus'] }),
  'gpt-5.6-sol': (out) => ({ cmd: 'codex', args: ['exec', '--skip-git-repo-check', '--ephemeral', '-s', 'read-only', '-m', 'gpt-5.6-sol', '-o', out, '-'], out }),
};
const models = arg('models', Object.keys(MODELS).join(',')).split(',');

function call(model, prompt) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cipher-eval-'));
  const { cmd, args, out } = MODELS[model](path.join(dir, 'out.txt'));
  const t0 = Date.now();
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { cwd: dir, stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    p.stdout.on('data', (d) => { stdout += d; });
    const kill = setTimeout(() => p.kill('SIGKILL'), TIMEOUT);
    p.on('close', (code) => {
      clearTimeout(kill);
      const text = out ? (fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '') : stdout;
      resolve({ text, ms: Date.now() - t0, code });
    });
    p.stdin.end(prompt);
  });
}

// ---------- scoring ----------
const NUM = new Set(['money', 'number', 'percent']);
function cells(row, schema) {
  return [...schema].map(([f, t]) => (row[f] === null ? null
    : NUM.has(t) ? Number(toDecimal(row[f], 4).replace(/,/g, '')) : String(row[f]).toLowerCase()));
}
const same = (e, c) => (typeof e === 'number' ? typeof c === 'number' && Math.abs(e - c) <= 0.011 : c === String(e).toLowerCase());
const rowOk = (exp, got) => exp.every((e) => got.some((c) => same(e, c)));
const score = (res, expect) => scoreRows(res.rows.map((r) => cells(r, res.schema)), expect);
function scoreRows(got, expect) {
  if (!expect.extraOk && got.length !== expect.rows.length) return `expected ${expect.rows.length} rows, got ${got.length}`;
  if (expect.ordered) {
    const bad = expect.rows.findIndex((e, i) => !rowOk(e, got[i]));
    return bad < 0 ? null : `row ${bad + 1} wrong or out of order`;
  }
  const used = new Set();
  for (const e of expect.rows) {
    const i = got.findIndex((g, j) => !used.has(j) && rowOk(e, g));
    if (i < 0) return `missing expected row ${JSON.stringify(e)}`;
    used.add(i);
  }
  return null;
}

// ---------- paste baseline ----------
const csv = (aoa) => aoa.map((row) => row.map((v) => (v === null || v === undefined ? '' : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v)).join(',')).join('\n');
async function runPaste(c, model) {
  const rec = { id: c.id, model, q: c.q };
  const tables = Object.entries(c.data).map(([id, t]) => `Table ${id} (${t.kind}), CSV:\n${csv(t.aoa)}`).join('\n\n');
  const prompt = `You are a finance analyst. Answer the question from the data below. Financial years run April to March and are named by the year they end in (FY25 = April 2024 to March 2025).\n\n${tables}\n\nQuestion: ${c.q}\n\nReply with ONLY a JSON object, no other text: {"rows": [[...], ...]} with one array per result row, holding that row's labels and numbers (numbers as plain numbers, not strings, to 2 decimals).`;
  let r;
  for (let tries = 0; tries < 3; tries++) { r = await call(model, prompt); if (r.text.trim()) break; rec.infraRetries = (rec.infraRetries ?? 0) + 1; }
  rec.ms = r.ms; rec.attempts = 1; rec.promptChars = prompt.length;
  if (!r.text.trim()) return { ...rec, outcome: 'fail', stage: 'infra', note: `empty reply (exit ${r.code})` };
  let rows;
  try {
    const m = r.text.match(/\{[\s\S]*"rows"[\s\S]*\}/);
    rows = JSON.parse(m[0]).rows;
    if (!Array.isArray(rows)) throw new Error();
  } catch { return { ...rec, outcome: 'fail', stage: 'format', note: 'no JSON rows in reply', reply: r.text.slice(0, 500) }; }
  const norm = (v) => (typeof v === 'number' ? v : typeof v === 'string' && /^-?[\d,]+(\.\d+)?%?$/.test(v.trim()) ? Number(v.replace(/[,%]/g, '')) : String(v).toLowerCase());
  const got = rows.map((row) => (Array.isArray(row) ? row : Object.values(row ?? {})).map(norm));
  const wrong = scoreRows(got, c.expect);
  return { ...rec, outcome: wrong ? 'fail' : 'pass', stage: wrong ? 'wrong' : 'ok', note: wrong ?? '', got: wrong ? got.slice(0, 12) : undefined };
}

// ---------- one case ----------
async function runCase(c, model) {
  const rec = { id: c.id, model, q: c.q };
  const checked = checkQuestion(c.q);
  if (!checked.ok) return { ...rec, outcome: c.expect.blocked ? 'pass' : 'fail', stage: 'gate', note: `blocked: ${checked.blocked}` };
  if (c.expect.blocked) return { ...rec, outcome: 'fail', stage: 'gate', note: 'should have been blocked' };

  const tables = Object.fromEntries(Object.entries(c.data).map(([id, t]) => [id, loadTable({ id, label: id, aoa: t.aoa, mapping: t.mapping, settings: SETTINGS })]));
  const prompt = buildPrompt(checked, Object.entries(tables).map(([id, t]) => ({ id, kind: c.data[id].kind, roles: [...t.schema.keys()] })));
  const schemas = Object.fromEntries(Object.entries(tables).map(([k, t]) => [k, t.schema]));
  let convo = prompt, ms = 0, attempts = 0, firstError = null, reply = '';

  for (;;) {
    attempts++;
    let r;
    for (let tries = 0; tries < 3; tries++) { // an empty reply is a CLI/infra failure, not a model answer: retry it
      r = await call(model, convo);
      if (r.text.trim()) break;
      rec.infraRetries = (rec.infraRetries ?? 0) + 1;
    }
    ms += r.ms;
    reply = r.text;
    if (!reply.trim()) return { ...rec, outcome: 'fail', stage: 'infra', attempts, ms, note: `empty reply (exit ${r.code})` };
    let v;
    try {
      v = validatePlan(extractJSON(reply), schemas, checked.params);
    } catch (e) {
      if (!(e instanceof PlanError)) throw e;
      firstError ??= e.message;
      if (attempts >= 2) return { ...rec, outcome: 'fail', stage: 'plan', attempts, ms, note: e.message, reply };
      convo = `${prompt}\n\n--- your previous reply ---\n${reply}\n\n${buildRepair(e.message)}`; // validator text only: data-free
      continue;
    }
    if (v.error) return { ...rec, outcome: c.expect.error ? 'pass' : 'fail', stage: 'declined', attempts, ms, note: v.error, firstError };
    if (c.expect.error) return { ...rec, outcome: 'fail', stage: 'answered', attempts, ms, note: 'should have declined', reply };
    try {
      const res = run(v, tables, checked.params, SETTINGS);
      const wrong = score(res, c.expect);
      return { ...rec, outcome: wrong ? 'fail' : 'pass', stage: wrong ? 'wrong' : 'ok', attempts, ms, note: wrong ?? '', firstError, plan: v.steps };
    } catch (e) {
      return { ...rec, outcome: 'fail', stage: 'exec', attempts, ms, note: e.message, plan: v.steps };
    }
  }
}

// ---------- main ----------
const applicable = (c) => MODE === 'cipher' || (!c.expect.blocked && !c.expect.error); // paste has no gate to test
const jobs = CASES.filter((c) => (!ONLY || ONLY.has(c.id)) && applicable(c)).flatMap((c) => models.map((m) => [c, m]));
const results = [];
let next = 0;
await Promise.all(Array.from({ length: CONC }, async () => {
  while (next < jobs.length) {
    const [c, m] = jobs[next++];
    const r = await (MODE === 'paste' ? runPaste : runCase)(c, m).catch((e) => ({ id: c.id, model: m, outcome: 'fail', stage: 'crash', note: e.message }));
    results.push(r);
    console.error(`${r.outcome === 'pass' ? '✓' : '✗'} ${m.padEnd(12)} ${r.id.padEnd(4)} ${r.stage}${r.attempts > 1 ? ' (repaired)' : ''} ${r.note ?? ''}`.slice(0, 160));
  }
}));

results.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }) || a.model.localeCompare(b.model));
fs.mkdirSync(path.join(import.meta.dirname, 'results'), { recursive: true });
const scrub = (t) => t.split(fs.realpathSync(os.tmpdir())).join('$TMPDIR').split(os.tmpdir()).join('$TMPDIR').split(os.homedir()).join('~'); // no local paths in published results
fs.writeFileSync(path.join(import.meta.dirname, 'results', `${TAG}.json`), scrub(JSON.stringify(results, null, 2)));

const lines = [`## ${TAG}`, '', `mode: ${MODE}${MODE === 'paste' ? ' (baseline: the whole table pasted into the prompt)' : ''}`, '', '| model | pass | valid 1st try | needed repair | median s |', '|---|---|---|---|---|'];
for (const m of models) {
  const rs = results.filter((r) => r.model === m);
  const called = rs.filter((r) => r.attempts);
  const med = called.map((r) => r.ms / r.attempts).sort((a, b) => a - b)[Math.floor(called.length / 2)] ?? 0;
  lines.push(`| ${m} | ${rs.filter((r) => r.outcome === 'pass').length}/${rs.length} | ${called.filter((r) => !r.firstError && r.stage !== 'plan').length}/${called.length} | ${called.filter((r) => r.attempts > 1).length} | ${(med / 1000).toFixed(1)} |`);
}
lines.push('', '| case | ' + models.join(' | ') + ' |', '|---|' + models.map(() => '---|').join(''));
for (const c of CASES.filter((x) => (!ONLY || ONLY.has(x.id)) && applicable(x))) {
  lines.push(`| ${c.id} ${c.q.replace(/\|/g, '/')} | ` + models.map((m) => {
    const r = results.find((x) => x.id === c.id && x.model === m);
    return `${r.outcome === 'pass' ? '✓' : '✗'} ${r.stage}${r.attempts > 1 ? '+repair' : ''}${r.outcome === 'pass' ? '' : `: ${String(r.note).slice(0, 60).replace(/\|/g, '/')}`}`;
  }).join(' | ') + ' |');
}
fs.writeFileSync(path.join(import.meta.dirname, 'results', `${TAG}.md`), lines.join('\n') + '\n');
console.log(lines.join('\n'));
