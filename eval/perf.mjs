// Engine speed on synthetic data:  node eval/perf.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkQuestion } from '../core/gate.js';
import { validatePlan } from '../core/plan.js';
import { loadTable, run } from '../core/engine.js';

const SETTINGS = { fyStartMonth: 4, dateOrder: 'DMY' };
let seed = 1;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const R = ['North', 'South', 'East', 'West'], P = Array.from({ length: 50 }, (_, i) => `P${i}`), C = Array.from({ length: 2000 }, (_, i) => `C${i}`);
const sales = (n) => [['Date', 'Region', 'Product', 'Customer', 'Revenue', 'Cost'], ...Array.from({ length: n }, () => {
  const rev = Math.round(rnd() * 5e6) / 100;
  return [`202${3 + Math.floor(rnd() * 2)}-${String(1 + Math.floor(rnd() * 12)).padStart(2, '0')}-1${Math.floor(rnd() * 9)}`, R[Math.floor(rnd() * 4)], P[Math.floor(rnd() * 50)], C[Math.floor(rnd() * 2000)], rev, Math.round(rev * 60) / 100];
})];
const MAP = { 0: 'date', 1: 'region', 2: 'product', 3: 'customer', 4: 'revenue', 5: 'cost' };
const MARGIN = { steps: [
  { id: 'f', op: 'filter', in: 't1', where: [{ field: 'date', cmp: 'fy', value: 'FY24' }] },
  { id: 'g', op: 'group', in: 'f', by: ['region', 'product'], aggs: [{ fn: 'sum', field: 'revenue', as: 'revenue' }, { fn: 'sum', field: 'cost', as: 'cost' }] },
  { id: 'p', op: 'derive', in: 'g', as: 'gp', fn: 'sub', left: 'revenue', right: 'cost' },
  { id: 'm', op: 'derive', in: 'p', as: 'margin', fn: 'pct', left: 'gp', right: 'revenue' },
  { id: 's', op: 'sort', in: 'm', by: 'margin', desc: true }], result: 's' };
const time = (fn) => { const t0 = performance.now(); const r = fn(); return [performance.now() - t0, r]; };
const rows = [];
for (const n of [10000, 100000, 500000]) {
  const aoa = sales(n);
  const [load, t1] = time(() => loadTable({ id: 't1', label: 'x', aoa, mapping: MAP, settings: SETTINGS }));
  const v = validatePlan(MARGIN, { t1: t1.schema }, checkQuestion('gross margin by region and product for FY24').params);
  const [q] = time(() => run(v, { t1 }, {}, SETTINGS));
  rows.push([`${n.toLocaleString('en')} rows: load + margin by region×product`, load, q]);
}
{
  const n = 10000;
  const bank = [['Date', 'Amount'], ...Array.from({ length: n }, (_, i) => [`2024-0${1 + (i % 9)}-1${i % 9}`, 1000 + i])];
  const ledger = [['Date', 'Amount'], ...Array.from({ length: n }, (_, i) => [`2024-0${1 + (i % 9)}-1${(i + 1) % 9}`, 1000 + i])];
  const [load, tables] = time(() => ({ t1: loadTable({ id: 't1', label: 'b', aoa: bank, mapping: { 0: 'date', 1: 'amount' }, settings: SETTINGS }), t2: loadTable({ id: 't2', label: 'l', aoa: ledger, mapping: { 0: 'date', 1: 'amount' }, settings: SETTINGS }) }));
  const plan = { steps: [{ id: 'm', op: 'match', left: 't1', right: 't2', on: [{ left: 'amount', right: 'amount' }, { left: 'date', right: 'date', tol: '{N1}' }] }], result: 'm' };
  const { params } = checkQuestion('reconcile bank against ledger by amount with dates within 3 days');
  const v = validatePlan(plan, { t1: tables.t1.schema, t2: tables.t2.schema }, params);
  const [q] = time(() => run(v, tables, params, SETTINGS));
  rows.push([`Reconcile ${n.toLocaleString('en')} bank × ${n.toLocaleString('en')} ledger rows (±3 days)`, load, q]);
}
const cpu = os.cpus()[0]?.model.replace(/\s+/g, ' ') ?? 'unknown CPU';
const md = ['## Engine speed', '', `Node ${process.version}, ${cpu}. Exact fixed-point arithmetic throughout. Run: \`node eval/perf.mjs\`.`, '',
  '| workload | load (ms) | compute (ms) |', '|---|--:|--:|', ...rows.map(([w, l, q]) => `| ${w} | ${Math.round(l)} | ${Math.round(q)} |`)];
fs.writeFileSync(path.join(import.meta.dirname, 'results', 'perf.md'), md.join('\n') + '\n');
fs.writeFileSync(path.join(import.meta.dirname, 'results', 'perf.json'), JSON.stringify({ cpu, node: process.version, rows }, null, 2));
console.log(md.join('\n'));
