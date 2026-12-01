// Local execution of a validated plan. Runs only on the user's device; has no network code.
// Money/number/percent values are BigInt scaled by 10^4 — never floats.
import { ROLES } from './gate.js';

export const S = 10000n;
const MAX_ROWS = 500000;
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
export class ExecError extends Error {}

// ---------- values ----------

/** "-1234.56789" → -12345679n (scaled 10^4, half away from zero). null if not a plain decimal. */
export function toScaled(str) {
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(str);
  if (!m) return null;
  const frac = (m[3] ?? '').padEnd(5, '0');
  let v = BigInt(m[2]) * S + BigInt(frac.slice(0, 4));
  if (frac[4] >= '5') v += 1n;
  return m[1] && v !== 0n ? -v : v;
}

/** a / b rounded half away from zero. */
export function divRound(a, b) {
  const q = a / b, r = a % b;
  if (r === 0n) return q;
  const up = 2n * (r < 0n ? -r : r) >= (b < 0n ? -b : b);
  return up ? q + ((a < 0n) !== (b < 0n) ? -1n : 1n) : q;
}

export function toDecimal(v, dp = 2) {
  if (v === null) return '';
  const k = 10n ** BigInt(4 - dp);
  const r = divRound(v, k);
  const neg = r < 0n, a = neg ? -r : r;
  const p = 10n ** BigInt(dp);
  const int = (a / p).toLocaleString('en-US');
  const frac = dp ? '.' + String(a % p).padStart(dp, '0') : '';
  return (neg ? '-' : '') + int + frac;
}

export function fmt(v, type) {
  if (v === null || v === undefined) return '';
  if (type === 'money') return toDecimal(v, 2);
  if (type === 'percent') return toDecimal(v, 2) + '%';
  if (type === 'number') return toDecimal(v, 4).replace(/\.?0+$/, '');
  return String(v);
}

function parseNumber(v) {
  if (typeof v === 'number') {
    if (!Number.isFinite(v) || Math.abs(v) > 1e15) return null;
    return toScaled(v.toFixed(6));
  }
  let s = String(v).trim().replace(/^(rs\.?|inr|usd|eur|gbp)\s*/i, '').replace(/[₹$€£,\s]/g, '');
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  if (s.startsWith('-')) { neg = !neg; s = s.slice(1); }
  const r = toScaled(s);
  return r === null ? null : neg ? -r : r;
}

const ymd = (y, m, d) => {
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
};

function parseDate(v, settings) {
  if (typeof v === 'number') { // Excel serial date
    if (v < 61 || v > 2958465) return null;
    const dt = new Date(Date.UTC(1899, 11, 30) + (Math.floor(v) + (settings.date1904 ? 1462 : 0)) * 86400000);
    return ymd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
  }
  const s = String(v).trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/.exec(s);
  if (m) return ymd(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(s);
  if (m) {
    const y = m[3].length === 2 ? 2000 + +m[3] : +m[3];
    return settings.dateOrder === 'MDY' ? ymd(y, +m[1], +m[2]) : ymd(y, +m[2], +m[1]);
  }
  m = /^(\d{1,2})[ -]([A-Za-z]{3})[A-Za-z]*[ ,-]+(\d{2}|\d{4})$/.exec(s);
  if (m && MONTHS.includes(m[2].toLowerCase())) {
    return ymd(m[3].length === 2 ? 2000 + +m[3] : +m[3], MONTHS.indexOf(m[2].toLowerCase()) + 1, +m[1]);
  }
  return null;
}

// ---------- loading ----------

/**
 * aoa: array of rows (first = headers) as read by SheetJS with raw values.
 * mapping: column index → role name ('' = not used). Headers and unmapped columns never leave this function.
 */
export function loadTable({ id, label, aoa, mapping, firstRow = 1, settings }) {
  const cols = Object.entries(mapping).filter(([, r]) => r);
  const schema = new Map();
  for (const [, r] of cols) {
    if (!Object.hasOwn(ROLES, r)) throw new ExecError(`unknown role ${r}`);
    if (schema.has(r)) throw new ExecError(`"${r}" is mapped to two columns in ${label}`);
    schema.set(r, ROLES[r]);
  }
  const bad = {};
  const rows = [];
  for (let i = 1; i < aoa.length; i++) {
    const raw = aoa[i] ?? [];
    if (raw.every((c) => c === null || c === undefined || String(c).trim() === '')) continue;
    const row = { _src: [`${label} row ${firstRow + i}`] };
    for (const [ci, role] of cols) {
      const c = raw[+ci];
      const type = ROLES[role];
      let v = null;
      if (c !== null && c !== undefined && String(c).trim() !== '') {
        v = type === 'date' ? parseDate(c, settings)
          : type === 'text' ? String(c).trim()
          : parseNumber(c);
        if (v === null) bad[role] = (bad[role] ?? 0) + 1;
      }
      row[role] = v;
    }
    rows.push(row);
  }
  const notes = Object.entries(bad).map(([r, n]) => `${label}: ${n} "${r}" cell(s) could not be read and were left blank`);
  return { id, schema, rows, notes };
}

// ---------- execution ----------

function fiscal(date, fyStart) {
  const y = +date.slice(0, 4), m = +date.slice(5, 7);
  const fy = fyStart === 1 ? y : m >= fyStart ? y + 1 : y; // FY named by the year it ends
  return { fy, quarter: Math.floor(((m - fyStart + 12) % 12) / 3) + 1, month: m, year: y };
}

function fyLabel(v) {
  const m = /^FY(\d{2})(\d{2})?$|^FY\d{2}-(\d{2})$/i.exec(v);
  const yy = m[3] ?? (m[2] ? m[1] + m[2] : m[1]);
  return yy.length === 2 ? 2000 + +yy : +yy;
}

const cmp = (a, b) => (a === null ? (b === null ? 0 : 1) : b === null ? -1
  : typeof a === 'bigint' ? (a < b ? -1 : a > b ? 1 : 0) : String(a).localeCompare(String(b)));
const key = (row, fields) => JSON.stringify(fields.map((f) => (typeof row[f] === 'bigint' ? row[f].toString() : row[f])));
const cap = (rows, at) => { if (rows.length > MAX_ROWS) throw new ExecError(`${at}: more than ${MAX_ROWS} rows`); return rows; };

/**
 * plan: output of validatePlan. tables: { t1: loadTable(...) }. params: { N1: {kind, value}, T1: ... }.
 * settings: { fyStartMonth: 4 }.
 */
export function run(plan, tables, params, settings) {
  const notes = [];
  const data = new Map(Object.entries(tables).map(([k, t]) => [k, t.rows]));
  const P = (ph) => {
    const p = params[ph.slice(1, -1)];
    if (p.kind === 'text') return p.value;
    const v = toScaled(p.value);
    if (v === null) throw new ExecError(`value ${ph} is not a number`);
    return v;
  };
  const fyStart = settings.fyStartMonth ?? 4;

  for (const st of plan.steps) {
    const at = `step "${st.id}"`;
    let out;
    switch (st.op) {
      case 'filter': {
        const tests = st.where.map((c) => {
          const f = c.field;
          switch (c.cmp) {
            case 'blank': return (r) => r[f] === null;
            case 'not_blank': return (r) => r[f] !== null;
            case 'fy': { const y = fyLabel(c.value); return (r) => r[f] !== null && fiscal(r[f], fyStart).fy === y; }
            case 'quarter': { const q = +c.value[1]; return (r) => r[f] !== null && fiscal(r[f], fyStart).quarter === q; }
            case 'month': { const mo = MONTHS.indexOf(c.value.slice(0, 3).toLowerCase()) + 1; return (r) => r[f] !== null && fiscal(r[f], fyStart).month === mo; }
            case 'year': { const y = Number(P(c.value) / S); return (r) => r[f] !== null && fiscal(r[f], fyStart).year === y; }
          }
          const v = c.value === 0 ? 0n : typeof c.value === 'string' && !c.value.startsWith('{') ? c.value : P(c.value);
          if (typeof v === 'string') { // text: case-insensitive, trimmed
            const t = v.trim().toLowerCase();
            return c.cmp === 'eq' ? (r) => r[f] !== null && r[f].toLowerCase() === t
              : (r) => r[f] !== null && r[f].toLowerCase() !== t;
          }
          const ops = { eq: (x) => x === 0, ne: (x) => x !== 0, gt: (x) => x > 0, gte: (x) => x >= 0, lt: (x) => x < 0, lte: (x) => x <= 0 };
          return (r) => r[f] !== null && ops[c.cmp](cmp(r[f], v));
        });
        out = data.get(st.in).filter((r) => tests.every((t) => t(r)));
        break;
      }
      case 'group': {
        const rows = data.get(st.in);
        const groups = new Map();
        for (const r of rows) {
          const k = key(r, st.by);
          if (!groups.has(k)) groups.set(k, []);
          groups.get(k).push(r);
        }
        if (st.by.length === 0 && groups.size === 0) groups.set('[]', []);
        const inSchema = plan.schemas.get(st.in);
        const checkCurrency = inSchema.has('currency') && !st.by.includes('currency');
        let blanks = 0;
        out = [...groups.values()].map((g) => {
          const o = { _src: g.flatMap((r) => r._src) };
          for (const f of st.by) o[f] = g[0][f];
          for (const a of st.aggs) {
            if (a.fn === 'count') { o[a.as] = BigInt(g.length) * S; continue; }
            if (checkCurrency && inSchema.get(a.field) === 'money' && new Set(g.map((r) => r.currency)).size > 1) {
              throw new ExecError(`${at}: rows in one group have different currencies; group by currency or filter to one currency first`);
            }
            const vals = g.map((r) => r[a.field]).filter((v) => v !== null);
            blanks += g.length - vals.length;
            if (a.fn === 'sum') o[a.as] = vals.reduce((s, v) => s + v, 0n);
            else if (!vals.length) o[a.as] = null;
            else if (a.fn === 'avg') o[a.as] = divRound(vals.reduce((s, v) => s + v, 0n), BigInt(vals.length));
            else o[a.as] = vals.reduce((m, v) => (cmp(v, m) * (a.fn === 'min' ? -1 : 1) > 0 ? v : m));
          }
          return o;
        });
        if (blanks) notes.push(`${at}: ${blanks} blank value(s) were skipped`);
        break;
      }
      case 'derive': {
        const side = (r, x) => (x.startsWith('{') ? P(x) : r[x]);
        let zero = 0;
        out = data.get(st.in).map((r) => {
          const a = side(r, st.left), b = side(r, st.right);
          let v = null;
          if (a !== null && b !== null) {
            if (st.fn === 'add') v = a + b;
            else if (st.fn === 'sub') v = a - b;
            else if (st.fn === 'mul') v = divRound(a * b, S);
            else if (b === 0n) zero++;
            else v = st.fn === 'div' ? divRound(a * S, b) : divRound(a * 100n * S, b);
          }
          return { ...r, [st.as]: v };
        });
        if (zero) notes.push(`${at}: ${zero} row(s) divide by zero; left blank`);
        break;
      }
      case 'sort': {
        const d = st.desc ? -1 : 1;
        out = [...data.get(st.in)].sort((a, b) => {
          const c = cmp(a[st.by], b[st.by]);
          return a[st.by] === null || b[st.by] === null ? c : c * d; // blanks always last
        });
        break;
      }
      case 'limit': {
        const n = Number.isInteger(st.n) ? st.n : Number(P(st.n) / S);
        if (!(Number.isInteger(n) && n >= 1 && n <= 100000)) throw new ExecError(`${at}: limit must be a whole number 1-100000`);
        out = data.get(st.in).slice(0, n);
        break;
      }
      case 'period': {
        const label = (d) => {
          if (d === null) return null;
          const f = fiscal(d, fyStart), fyName = `FY${String(f.fy).slice(2)}`;
          return st.unit === 'month' ? d.slice(0, 7) : st.unit === 'year' ? d.slice(0, 4)
            : st.unit === 'fy' ? fyName : `${fyName}-Q${f.quarter}`;
        };
        out = data.get(st.in).map((r) => ({ ...r, [st.as]: label(r[st.field]) }));
        break;
      }
      case 'select':
        out = data.get(st.in).map((r) => Object.fromEntries([...st.fields.map((f) => [f, r[f]]), ['_src', r._src]]));
        break;
      case 'join': {
        const L = data.get(st.left), R = data.get(st.right);
        const lk = st.on.map((k) => k.left), rk = st.on.map((k) => k.right);
        const nullKey = (r, ks) => ks.some((k) => r[k] === null);
        const idx = new Map();
        for (const r of R) if (!nullKey(r, rk)) { const k = key(r, rk); if (!idx.has(k)) idx.set(k, []); idx.get(k).push(r); }
        const blankOf = (rows) => Object.fromEntries(Object.keys(rows[0] ?? {}).map((f) => [f, null]));
        const lBlank = blankOf(L), rBlank = blankOf(R);
        const used = new Set();
        out = [];
        for (const l of L) {
          const ms = nullKey(l, lk) ? [] : idx.get(key(l, lk)) ?? [];
          for (const r of ms) { used.add(r); out.push({ ...r, ...l, _src: [...l._src, ...r._src] }); }
          if (!ms.length && st.how !== 'inner' && st.how !== undefined) out.push({ ...rBlank, ...l });
          cap(out, at);
        }
        if (st.how === 'full') {
          for (const r of R) if (!used.has(r)) {
            const row = { ...lBlank, ...r };
            st.on.forEach((k) => { row[k.left] = r[k.right]; });
            out.push(row);
          }
        }
        break;
      }
      case 'match': {
        const L = data.get(st.left), R = data.get(st.right);
        const exact = st.on.filter((k) => !k.tol), loose = st.on.filter((k) => k.tol);
        const bucket = new Map();
        for (const r of R) {
          if (exact.some((k) => r[k.right] === null)) continue;
          const k = key(r, exact.map((e) => e.right));
          if (!bucket.has(k)) bucket.set(k, []);
          bucket.get(k).push(r);
        }
        const within = (a, b, k) => {
          if (a === null || b === null) return false;
          const t = P(k.tol);
          const d = typeof a === 'string' ? BigInt(Math.abs(Date.parse(a) - Date.parse(b)) / 86400000) * S : a - b;
          return (d < 0n ? -d : d) <= t;
        };
        // ponytail: loose-only matching scans every pair (O(n·m)); add sorted windows if files get big.
        const cand = new Map(), back = new Map();
        for (const l of L) {
          if (exact.some((k) => l[k.left] === null)) { cand.set(l, []); continue; }
          const pool = bucket.get(key(l, exact.map((e) => e.left))) ?? [];
          const c = pool.filter((r) => loose.every((k) => within(l[k.left], r[k.right], k)));
          cand.set(l, c);
          for (const r of c) back.set(r, (back.get(r) ?? 0) + 1);
        }
        const status = new Map();
        let id = 0;
        for (const [l, c] of cand) {
          if (c.length === 1 && back.get(c[0]) === 1) {
            id++;
            status.set(l, ['matched', id]);
            status.set(c[0], ['matched', id]);
          } else if (c.length) {
            status.set(l, ['ambiguous', null]);
            for (const r of c) if (!status.has(r)) status.set(r, ['ambiguous', null]);
          }
        }
        const fields = new Set([...Object.keys(L[0] ?? {}), ...Object.keys(R[0] ?? {})]);
        fields.delete('_src');
        const emit = (r, side) => {
          const o = { _src: r._src };
          for (const f of fields) o[f] = r[f] ?? null;
          const [s, mid] = status.get(r) ?? ['unmatched', null];
          return Object.assign(o, { side, match_status: s, match_id: mid === null ? null : BigInt(mid) * S });
        };
        out = [...L.map((r) => emit(r, 'left')), ...R.map((r) => emit(r, 'right'))];
        break;
      }
      case 'dupes': {
        const groups = new Map();
        for (const r of data.get(st.in)) {
          if (st.keys.some((k) => r[k] === null)) continue;
          const k = key(r, st.keys);
          if (!groups.has(k)) groups.set(k, []);
          groups.get(k).push(r);
        }
        let g = 0;
        out = [...groups.values()].filter((x) => x.length > 1)
          .flatMap((x) => { g++; return x.map((r) => ({ ...r, dup_group: BigInt(g) * S })); });
        break;
      }
    }
    data.set(st.id, cap(out, at));
  }
  return { rows: data.get(plan.result), schema: plan.schema, notes };
}
