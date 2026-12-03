// Benchmark: synthetic finance datasets + questions + ground truth.
// Ground truth is computed HERE with plain, independent code (integer paise), never with core/engine.js.

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const r = rng(20261201);
const int = (a, b) => a + Math.floor(r() * (b - a + 1));
const pick = (a) => a[Math.floor(r() * a.length)];
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const dayBetween = (a, b) => iso(Date.parse(a) + int(0, (Date.parse(b) - Date.parse(a)) / 864e5) * 864e5);
const addDays = (d, n) => iso(Date.parse(d) + n * 864e5);
const money = (p) => (p / 100).toFixed(2);
const fy = (d) => { const y = +d.slice(0, 4), m = +d.slice(5, 7); return m >= 4 ? y + 1 : y; };
const fq = (d) => Math.floor(((+d.slice(5, 7) - 4 + 12) % 12) / 3) + 1;
const groupSum = (rows, keyFn, valFn) => {
  const m = new Map();
  for (const x of rows) m.set(keyFn(x), (m.get(keyFn(x)) ?? 0) + valFn(x));
  return m;
};
const pct = (a, b) => (a / b) * 100;

// ---------- datasets ----------

const REGIONS = ['North', 'South', 'East', 'West'];
const PRODUCTS = ['Widget', 'Gadget', 'Sprocket', 'Gizmo', 'Doohickey', 'Flange'];
const CUSTOMERS = ['Aarav Traders', 'Blue Lotus Ltd', 'Crescent Foods', 'Delta Retail', 'Everest Mart', 'Fern & Co', 'Ganga Distributors', 'Harbor Supplies'];
const sales = Array.from({ length: 240 }, () => {
  const rev = int(10000, 5000000);
  return { date: dayBetween('2023-04-01', '2025-09-30'), region: pick(REGIONS), product: pick(PRODUCTS),
    customer: pick(CUSTOMERS), qty: int(1, 50), rev, cost: Math.floor(rev * (0.4 + r() * 0.5)) };
});
const SALES = {
  t1: { kind: 'sales',
    aoa: [['Invoice Date', 'Zone', 'Item', 'Client', 'Units', 'Net Sales', 'COGS'],
      ...sales.map((s) => [s.date, s.region, s.product, s.customer, s.qty, money(s.rev), money(s.cost)])],
    mapping: { 0: 'date', 1: 'region', 2: 'product', 3: 'customer', 4: 'quantity', 5: 'revenue', 6: 'cost' },
  },
};

const CATS = ['Travel', 'Meals', 'Software', 'Rent', 'Utilities', 'Marketing'];
const DEPTS = ['Finance', 'Sales', 'Ops'];
const expenses = Array.from({ length: 180 }, (_, i) => ({
  date: i < 150 ? dayBetween('2024-04-01', '2025-03-31') : dayBetween('2025-04-01', '2025-09-30'),
  cat: pick(CATS), dept: pick(DEPTS), amt: i % 30 === 7 ? null : int(5000, 8000000),
}));
const EXP_T1 = { kind: 'expenses',
  aoa: [['Date', 'Head', 'Dept', 'Narration', 'Amount'],
    ...expenses.map((e, i) => [e.date, e.cat, e.dept, `Voucher ${1000 + i} confidential note`, e.amt === null ? '' : money(e.amt)])],
  mapping: { 0: 'date', 1: 'category', 2: 'department', 3: 'description', 4: 'amount' },
};
const budget = [['Travel', 4000000], ['Meals', 1500000], ['Software', 9000000], ['Rent', 30000000], ['Utilities', 2500000], ['Training', 1000000]]
  .map(([cat, b]) => ({ cat, b }));
const EXPENSES = { t1: EXP_T1 };
const BUDGET = { t1: EXP_T1, t2: { kind: 'budget', aoa: [['Expense Head', 'Budget FY25'], ...budget.map((b) => [b.cat, money(b.b)])], mapping: { 0: 'category', 1: 'budget' } } };

// Reconciliation by construction: 45 clean pairs, 3 amount mismatches, 2 ledger-only, 4 bank fees, 1 ambiguous trio.
const ledger = [], bank = [];
const amts = new Set();
const uniqAmt = () => { let a; do a = int(10000, 900000); while (amts.has(a)); amts.add(a); return a; };
for (let i = 0; i < 50; i++) ledger.push({ date: dayBetween('2024-05-01', '2024-07-31'), amt: uniqAmt(), ref: `JV-${500 + i}` });
ledger.forEach((l, i) => {
  if (i < 45) bank.push({ date: addDays(l.date, int(0, 2)), amt: l.amt, ref: `UTR${900000 + i}` });
  else if (i < 48) bank.push({ date: l.date, amt: l.amt + 100, ref: `UTR${900000 + i}` });
});
for (let i = 0; i < 4; i++) bank.push({ date: dayBetween('2024-05-01', '2024-07-31'), amt: uniqAmt(), ref: `FEE${i}` });
ledger.push({ date: '2024-06-10', amt: 99900, ref: 'JV-999' });
bank.push({ date: '2024-06-10', amt: 99900, ref: 'UTR777001' }, { date: '2024-06-11', amt: 99900, ref: 'UTR777002' });
const RECON = {
  t1: { kind: 'bank statement', aoa: [['Txn Date', 'Withdrawal Amt', 'UTR'], ...bank.map((b) => [b.date, money(b.amt), b.ref])], mapping: { 0: 'date', 1: 'amount', 2: 'reference' } },
  t2: { kind: 'ledger', aoa: [['Voucher Date', 'Amount', 'Voucher No'], ...ledger.map((l) => [l.date, money(l.amt), l.ref])], mapping: { 0: 'date', 1: 'amount', 2: 'reference' } },
};
const unmatchedBank = [...bank.slice(45, 48), ...bank.slice(48, 52)];
const unmatchedLedger = ledger.slice(45, 50);

const payments = Array.from({ length: 120 }, (_, i) => ({ date: dayBetween('2024-04-01', '2025-03-31'), sup: pick(CUSTOMERS), inv: `BILL-${7000 + i}`, amt: int(10000, 2000000) }));
for (const i of [3, 17, 42, 77, 101]) payments.push({ ...payments[i] });
for (const i of [8, 55, 90]) payments.push({ ...payments[i], amt: payments[i].amt + 1000 });
const PAYMENTS = { t1: { kind: 'payments', aoa: [['Pay Date', 'Vendor', 'Bill No', 'Amount'], ...payments.map((p) => [p.date, p.sup, p.inv, money(p.amt)])], mapping: { 0: 'date', 1: 'supplier', 2: 'invoice', 3: 'amount' } } };
const dupRows = (keyFn) => {
  const c = groupSum(payments, keyFn, () => 1);
  return payments.filter((p) => c.get(keyFn(p)) > 1);
};

// ---------- cases ----------
// expect.rows: each expected row lists cells that must all appear in one result row (numbers to 2dp).
// ordered: result rows must be in this order. error: AI should decline. blocked: the gate should block it.

const s25 = sales.filter((s) => fy(s.date) === 2025);
const s24 = sales.filter((s) => fy(s.date) === 2024);
const e25 = expenses.filter((e) => fy(e.date) === 2025 && e.amt !== null);
const sumBy = (rows, k, v) => [...groupSum(rows, k, v)].map(([a, b]) => [a, b / 100]);
const rev25 = groupSum(s25, (s) => s.region, (s) => s.rev), rev24 = groupSum(s24, (s) => s.region, (s) => s.rev);
const cost25 = groupSum(s25, (s) => s.region, (s) => s.cost);
const prod25 = [...groupSum(s25, (s) => s.product, (s) => s.rev)].sort((a, b) => b[1] - a[1]);
const cust25 = [...groupSum(s25, (s) => s.customer, (s) => s.rev)].filter(([, v]) => v > 30000000);
const act25 = groupSum(e25, (e) => e.cat, (e) => e.amt);
const both = budget.filter((b) => act25.has(b.cat));
const recon = (side, st) => ({ left: { matched: 45, unmatched: 7, ambiguous: 2 }, right: { matched: 45, unmatched: 5, ambiguous: 1 } })[side][st];
const RECON_Q = 'reconcile bank against ledger by amount with dates within 3 days';

export const CASES = [
  { id: 'S1', data: SALES, q: 'total revenue for FY25', expect: { rows: [[s25.reduce((a, s) => a + s.rev, 0) / 100]] } },
  { id: 'S2', data: SALES, q: 'revenue by region for FY25', expect: { rows: [...rev25].map(([k, v]) => [k, v / 100]) } },
  { id: 'S3', data: SALES, q: 'gross margin percent by region for FY25', expect: { rows: [...rev25].map(([k, v]) => [k, pct(v - cost25.get(k), v)]) } },
  { id: 'S4', data: SALES, q: 'top 3 products by revenue in FY25', expect: { ordered: true, rows: prod25.slice(0, 3).map(([k, v]) => [k, v / 100]) } },
  { id: 'S5', data: SALES, q: 'number of transactions per region', expect: { rows: [...groupSum(sales, (s) => s.region, () => 1)] } },
  { id: 'S6', data: SALES, q: 'average revenue per transaction by product', expect: { rows: [...groupSum(sales, (s) => s.product, (s) => s.rev)].map(([k, v]) => [k, v / 100 / sales.filter((s) => s.product === k).length]) } },
  { id: 'S7', data: SALES, q: 'revenue growth percent from FY24 to FY25 by region', expect: { rows: [...rev25].map(([k, v]) => [k, pct(v - rev24.get(k), rev24.get(k))]) } },
  { id: 'S8', data: SALES, q: 'monthly revenue for FY25', expect: { rows: [...groupSum(s25, (s) => s.date.slice(0, 7), (s) => s.rev)].map(([, v]) => [v / 100]) } },
  { id: 'S9', data: SALES, q: 'revenue for "North" region in Q1 of FY25', expect: { rows: [[s25.filter((s) => s.region === 'North' && fq(s.date) === 1).reduce((a, s) => a + s.rev, 0) / 100]] } },
  { id: 'S10', data: SALES, q: 'customers with revenue over 3 lakh in FY25', expect: { rows: cust25.map(([k, v]) => [k, v / 100]) } },
  { id: 'S11', data: SALES, q: 'quantity sold by product', expect: { rows: [...groupSum(sales, (s) => s.product, (s) => s.qty)] } },
  { id: 'S12', data: SALES, q: 'cost as a percent of revenue for FY25', expect: { rows: [[pct(s25.reduce((a, s) => a + s.cost, 0), s25.reduce((a, s) => a + s.rev, 0))]] } },
  { id: 'S13', data: SALES, q: 'revenue by quarter for FY25', expect: { rows: [...groupSum(s25, (s) => fq(s.date), (s) => s.rev)].map(([, v]) => [v / 100]) } },
  { id: 'E1', data: EXPENSES, q: 'expense by category for FY25', expect: { rows: sumBy(e25, (e) => e.cat, (e) => e.amt) } },
  { id: 'E2', data: EXPENSES, q: 'expense by department and category for FY25', expect: { rows: [...groupSum(e25, (e) => `${e.dept}|${e.cat}`, (e) => e.amt)].map(([k, v]) => [...k.split('|'), v / 100]) } },
  { id: 'E3', data: EXPENSES, q: 'largest 5 expenses in FY25', expect: { ordered: true, rows: e25.map((e) => e.amt).sort((a, b) => b - a).slice(0, 5).map((v) => [v / 100]) } },
  { id: 'E4', data: EXPENSES, q: '"Travel" expense in Q2 of FY25', expect: { rows: [[e25.filter((e) => e.cat === 'Travel' && fq(e.date) === 2).reduce((a, e) => a + e.amt, 0) / 100]] } },
  { id: 'E5', data: EXPENSES, q: 'how many expense rows have a blank amount', expect: { rows: [[expenses.filter((e) => e.amt === null).length]] } },
  { id: 'R1', data: RECON, q: `${RECON_Q} and count rows by side and match status`, expect: { rows: ['left', 'right'].flatMap((s) => ['matched', 'unmatched', 'ambiguous'].map((st) => [s, st, recon(s, st)])) } },
  { id: 'R2', data: RECON, q: `list unmatched bank transactions after we ${RECON_Q}`, expect: { rows: unmatchedBank.map((b) => [b.amt / 100]) } },
  { id: 'R3', data: RECON, q: `total amount of unmatched ledger entries after we ${RECON_Q}`, expect: { rows: [[unmatchedLedger.reduce((a, l) => a + l.amt, 0) / 100]] } },
  { id: 'B1', data: BUDGET, q: 'budget variance by category for FY25', expect: { rows: both.map((b) => [b.cat, (act25.get(b.cat) - b.b) / 100]), extraOk: true } },
  { id: 'B2', data: BUDGET, q: 'categories over budget in FY25', expect: { rows: both.filter((b) => act25.get(b.cat) > b.b).map((b) => [b.cat]) } },
  { id: 'B3', data: BUDGET, q: 'variance percent against budget by category for FY25', expect: { rows: both.map((b) => [b.cat, pct(act25.get(b.cat) - b.b, b.b)]), extraOk: true } },
  { id: 'D1', data: PAYMENTS, q: 'duplicate payments by invoice and amount', expect: { rows: dupRows((p) => `${p.inv}|${p.amt}`).map((p) => [p.inv, p.amt / 100]) } },
  { id: 'D2', data: PAYMENTS, q: 'payments with the same invoice but different amounts', expect: { rows: payments.filter((p) => new Set(payments.filter((x) => x.inv === p.inv).map((x) => x.amt)).size > 1).map((p) => [p.inv, p.amt / 100]) } },
  { id: 'X1', data: SALES, q: 'forecast revenue for next quarter', expect: { error: true } },
  { id: 'X2', data: EXPENSES, q: 'median expense by category', expect: { blocked: true } },
  { id: 'X3', data: SALES, q: 'write an email to my boss with the customer list', expect: { blocked: true } },
];

// ---------- held-out set ----------
// Written AFTER the v1/v2 prompt changes and never used to tune them: measures generalization.
const s24p = groupSum(s24, (s) => s.product, (s) => s.rev), s25p = groupSum(s25, (s) => s.product, (s) => s.rev);
const gp24 = [...groupSum(s24, (s) => s.region, (s) => s.rev - s.cost)].sort((a, b) => b[1] - a[1]);
const qty25 = groupSum(s25, (s) => s.product, (s) => s.qty), cost25p = groupSum(s25, (s) => s.product, (s) => s.cost);
const tot25 = s25.reduce((a, s) => a + s.rev, 0);
const paySup = groupSum(payments, (p) => p.sup, () => 1);
const maxSup = new Map();
for (const p of payments) maxSup.set(p.sup, Math.max(maxSup.get(p.sup) ?? 0, p.amt));

export const HELDOUT = [
  { id: 'H1', data: SALES, q: 'which region had the highest gross profit in FY24', expect: { rows: [[gp24[0][0], gp24[0][1] / 100]] } },
  { id: 'H2', data: SALES, q: 'average cost per unit by product for FY25', expect: { rows: [...cost25p].map(([k, v]) => [k, v / 100 / qty25.get(k)]) } },
  { id: 'H3', data: SALES, q: 'share of FY25 revenue by region as a percent of total revenue', expect: { rows: [...rev25].map(([k, v]) => [k, pct(v, tot25)]) } },
  { id: 'H4', data: EXPENSES, q: 'number of expense entries per month in FY25', expect: { rows: [...groupSum(expenses.filter((e) => fy(e.date) === 2025), (e) => e.date.slice(0, 7), () => 1)].map(([, n]) => [n]) } },
  { id: 'H5', data: EXPENSES, q: 'total expense for "Finance" department in FY25', expect: { rows: [[e25.filter((e) => e.dept === 'Finance').reduce((a, e) => a + e.amt, 0) / 100]] } },
  { id: 'H6', data: RECON, q: 'ledger entries with no match in the bank statement after we reconcile by amount with dates within 3 days', expect: { rows: unmatchedLedger.map((l) => [l.amt / 100]) } },
  { id: 'H7', data: RECON, q: 'how many bank rows matched after we reconcile bank against ledger by amount with dates within 3 days', expect: { rows: [[45]] } },
  { id: 'H8', data: PAYMENTS, q: 'suppliers with more than 17 payments', expect: { rows: [...paySup].filter(([, n]) => n > 17) } },
  { id: 'H9', data: PAYMENTS, q: 'largest payment per supplier', expect: { rows: [...maxSup].map(([k, v]) => [k, v / 100]) } },
  { id: 'H10', data: SALES, q: 'products with revenue growth above 10 percent from FY24 to FY25', expect: { rows: [...s25p].filter(([k, v]) => pct(v - s24p.get(k), s24p.get(k)) > 10).map(([k]) => [k]) } },
];

// ---------- hard set ----------
// Written for v3 BEFORE any run and never used to tune the prompt: multi-step questions, plus a 3,000-row file
// that is large for "just paste the data into the chat". Uses its own random stream so the data above is unchanged.
const r2 = rng(20261203);
const int2 = (a, b) => a + Math.floor(r2() * (b - a + 1));
const pick2 = (a) => a[Math.floor(r2() * a.length)];
const day2 = (a, b) => iso(Date.parse(a) + int2(0, (Date.parse(b) - Date.parse(a)) / 864e5) * 864e5);
const BIGCUST = ['Aarav', 'Blue Lotus', 'Crescent', 'Delta', 'Everest', 'Fern', 'Ganga', 'Harbor', 'Indigo', 'Juniper', 'Kestrel', 'Lumen',
  'Monsoon', 'Nimbus', 'Orchid', 'Peacock', 'Quill', 'Saffron', 'Teak', 'Vega'].flatMap((n) => [`${n} Traders`, `${n} Retail`]);
const big = Array.from({ length: 3000 }, () => {
  const rev = int2(10000, 5000000);
  return { date: day2('2023-04-01', '2025-09-30'), region: pick2(REGIONS), product: pick2(PRODUCTS), customer: pick2(BIGCUST), qty: int2(1, 50), rev, cost: Math.floor(rev * (0.4 + r2() * 0.5)) };
});
const BIG = { t1: { kind: 'sales', aoa: [['Invoice Date', 'Zone', 'Item', 'Client', 'Units', 'Net Sales', 'COGS'],
  ...big.map((s) => [s.date, s.region, s.product, s.customer, s.qty, money(s.rev), money(s.cost)])], mapping: SALES.t1.mapping } };
const b25 = big.filter((s) => fy(s.date) === 2025);

const gpBy = (rows, k) => [...groupSum(rows, k, (s) => s.rev - s.cost)].sort((a, b) => b[1] - a[1]);
const m25 = [...groupSum(s25, (s) => s.date.slice(0, 7), (s) => s.rev)];
const custRev24 = groupSum(s24, (s) => s.customer, (s) => s.rev);
const exp25 = e25.reduce((a, e) => a + e.amt, 0);
const matchedBankTotal = bank.slice(0, 45).reduce((a, b) => a + b.amt, 0);
const p25 = payments.filter((p) => fy(p.date) === 2025);

export const HARD = [
  { id: 'C1', data: SALES, q: 'gross profit by product for "Blue Lotus Ltd" in FY25', expect: { rows: gpBy(s25.filter((s) => s.customer === 'Blue Lotus Ltd'), (s) => s.product).map(([k, v]) => [k, v / 100]) } },
  { id: 'C2', data: SALES, q: 'top 2 customers by gross profit in FY24', expect: { ordered: true, rows: gpBy(s24, (s) => s.customer).slice(0, 2).map(([k, v]) => [k, v / 100]) } },
  { id: 'C3', data: SALES, q: 'average monthly revenue for FY25', expect: { rows: [[m25.reduce((a, [, v]) => a + v, 0) / m25.length / 100]] } },
  { id: 'C4', data: SALES, q: 'revenue by region and quarter for FY24', expect: { rows: [...groupSum(s24, (s) => `${s.region}|${fq(s.date)}`, (s) => s.rev)].map(([k, v]) => [k.split('|')[0], v / 100]) } },
  { id: 'C5', data: SALES, q: 'products where cost is over 65 percent of revenue in FY25', expect: { rows: [...groupSum(s25, (s) => s.product, (s) => s.rev)].filter(([k, v]) => pct(cost25p.get(k), v) > 65).map(([k]) => [k]) } },
  { id: 'C6', data: SALES, q: 'number of customers with revenue over 3 lakh in FY24', expect: { rows: [[[...custRev24.values()].filter((v) => v > 30000000).length]] } },
  { id: 'C7', data: EXPENSES, q: 'share of FY25 expense by department as a percent of total expense', expect: { rows: [...groupSum(e25, (e) => e.dept, (e) => e.amt)].map(([k, v]) => [k, pct(v, exp25)]) } },
  { id: 'C8', data: EXPENSES, q: 'monthly expense for "Software" in FY25', expect: { rows: [...groupSum(e25.filter((e) => e.cat === 'Software'), (e) => e.date.slice(0, 7), (e) => e.amt)].map(([, v]) => [v / 100]) } },
  { id: 'C9', data: BUDGET, q: 'remaining budget by category for FY25', expect: { rows: both.map((b) => [b.cat, (b.b - act25.get(b.cat)) / 100]), extraOk: true } },
  { id: 'C10', data: RECON, q: `total amount of matched bank transactions after we ${RECON_Q}`, expect: { rows: [[matchedBankTotal / 100]] } },
  { id: 'C11', data: PAYMENTS, q: 'number of payments per supplier in Q4 of FY25', expect: { rows: [...groupSum(p25.filter((p) => fq(p.date) === 4), (p) => p.sup, () => 1)] } },
  { id: 'C12', data: PAYMENTS, q: 'average payment amount by supplier for FY25', expect: { rows: [...groupSum(p25, (p) => p.sup, (p) => p.amt)].map(([k, v]) => [k, v / 100 / p25.filter((p) => p.sup === k).length]) } },
  { id: 'L1', data: BIG, q: 'revenue by region for FY25', expect: { rows: [...groupSum(b25, (s) => s.region, (s) => s.rev)].map(([k, v]) => [k, v / 100]) } },
  { id: 'L2', data: BIG, q: 'top 5 customers by gross profit in FY25', expect: { ordered: true, rows: gpBy(b25, (s) => s.customer).slice(0, 5).map(([k, v]) => [k, v / 100]) } },
  { id: 'L3', data: BIG, q: 'gross margin percent by product for FY25', expect: { rows: [...groupSum(b25, (s) => s.product, (s) => s.rev)].map(([k, v]) => [k, pct(v - b25.filter((s) => s.product === k).reduce((a, s) => a + s.cost, 0), v)]) } },
];
