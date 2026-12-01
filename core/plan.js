// Validates a plan returned by the AI. The AI is untrusted: anything not explicitly allowed here
// is rejected, and the whole plan is rejected if any part fails. Nothing here executes anything.

const NAME = /^[a-z][a-z0-9_]{0,40}$/;
const PH = /^\{([NT])\d{1,2}\}$/;
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const NUMERIC = new Set(['money', 'number', 'percent']);
const KEYS = {
  filter: ['in', 'where'],
  group: ['in', 'by', 'aggs'],
  derive: ['in', 'as', 'fn', 'left', 'right'],
  sort: ['in', 'by', 'desc'],
  limit: ['in', 'n'],
  select: ['in', 'fields'],
  join: ['left', 'right', 'on', 'how'],
  match: ['left', 'right', 'on'],
  dupes: ['in', 'keys'],
  period: ['in', 'field', 'unit', 'as'],
};
// Literals the AI may write itself: they are fixed vocabulary, not data.
const ENUM = { side: ['left', 'right'], match_status: ['matched', 'unmatched', 'ambiguous'] };

class PlanError extends Error {}
const fail = (msg) => { throw new PlanError(msg); };
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const isName = (x) => typeof x === 'string' && NAME.test(x) && !(x in Object.prototype);

function exactKeys(obj, required, optional = [], where) {
  if (!isObj(obj)) fail(`${where}: expected an object`);
  for (const k of Object.keys(obj)) {
    if (!required.includes(k) && !optional.includes(k)) fail(`${where}: unknown key "${k}"`);
  }
  for (const k of required) if (!Object.hasOwn(obj, k)) fail(`${where}: missing "${k}"`);
}

function arr(x, min, max, where) {
  if (!Array.isArray(x) || x.length < min || x.length > max) fail(`${where}: expected ${min}-${max} items`);
  return x;
}

/** The first balanced {...} in a model reply that parses as JSON (code fences and chatter tolerated). */
export function extractJSON(text) {
  const t = String(text).slice(0, 50000);
  for (let a = t.indexOf('{'); a >= 0; a = t.indexOf('{', a + 1)) {
    let depth = 0, str = false, esc = false;
    for (let i = a; i < t.length; i++) {
      const c = t[i];
      if (str) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') str = false; continue; }
      if (c === '"') str = true;
      else if (c === '{') depth++;
      else if (c === '}' && --depth === 0) {
        try { const v = JSON.parse(t.slice(a, i + 1)); if (v && typeof v === 'object' && !Array.isArray(v) && ('steps' in v || 'error' in v)) return v; } catch { /* try next { */ }
        break;
      }
    }
  }
  fail('no JSON plan in the reply');
}

/**
 * tables: { t1: Map(field → type), ... }   params: { N1: {kind:'number'}, T1: {kind:'text'} }
 * Returns { error } if the AI declined, else { steps, result, schema }.
 */
export function validatePlan(plan, tables, params) {
  if (isObj(plan) && Object.keys(plan).length === 1 && typeof plan.error === 'string') {
    return { error: plan.error.slice(0, 300) };
  }
  exactKeys(plan, ['steps', 'result'], [], 'plan');
  const schemas = new Map(Object.entries(tables));
  const ids = new Set(schemas.keys());

  const src = (ref, where) => {
    if (typeof ref !== 'string' || !schemas.has(ref)) fail(`${where}: "${ref}" is not a table or earlier step`);
    return schemas.get(ref);
  };
  const field = (schema, f, where) => {
    if (typeof f !== 'string' || !schema.has(f)) fail(`${where}: unknown field "${f}"`);
    return schema.get(f);
  };
  const param = (v, kind, where) => {
    const m = typeof v === 'string' && v.match(PH);
    const name = m && v.slice(1, -1);
    if (!m || !Object.hasOwn(params, name) || params[name].kind !== kind) {
      fail(`${where}: expected a ${kind} value name like {${kind === 'number' ? 'N' : 'T'}1}`);
    }
    return v;
  };
  const newName = (schema, n, where) => {
    if (!isName(n)) fail(`${where}: bad name "${n}"`);
    if (schema.has(n)) fail(`${where}: name "${n}" already exists`);
    return n;
  };

  for (const [i, step] of arr(plan.steps, 1, 40, 'steps').entries()) {
    const at = `step ${i + 1}`;
    if (!isObj(step) || typeof step.op !== 'string' || !Object.hasOwn(KEYS, step.op)) {
      fail(`${at}: unknown operation "${step?.op}"`);
    }
    const optional = step.op === 'sort' ? ['desc'] : step.op === 'join' ? ['how'] : [];
    exactKeys(step, ['id', 'op', ...KEYS[step.op].filter((k) => !optional.includes(k))], optional, at);
    if (!isName(step.id) || ids.has(step.id)) fail(`${at}: id "${step.id}" is invalid or reused`);
    let out;

    switch (step.op) {
      case 'filter': {
        const s = src(step.in, at);
        for (const [j, c] of arr(step.where, 1, 10, `${at} where`).entries()) {
          const w = `${at} where ${j + 1}`;
          const blank = c?.cmp === 'blank' || c?.cmp === 'not_blank';
          exactKeys(c, blank ? ['field', 'cmp'] : ['field', 'cmp', 'value'], [], w);
          const t = field(s, c.field, w);
          const literal = c.value === 0 && NUMERIC.has(t) || ENUM[c.field]?.includes(c.value) && ['eq', 'ne'].includes(c.cmp);
          if (['eq', 'ne'].includes(c.cmp)) {
            if (t === 'date') fail(`${w}: compare dates with fy/quarter/month/year`);
            if (!literal) param(c.value, t === 'text' ? 'text' : 'number', w);
          } else if (['gt', 'gte', 'lt', 'lte'].includes(c.cmp)) {
            if (!NUMERIC.has(t)) fail(`${w}: ${c.cmp} needs a number field`);
            if (!literal) param(c.value, 'number', w);
          } else if (['fy', 'quarter', 'month', 'year'].includes(c.cmp)) {
            if (t !== 'date') fail(`${w}: ${c.cmp} needs a date field`);
            const ok = c.cmp === 'fy' ? /^FY\d{2}(\d{2})?$|^FY\d{2}-\d{2}$/i.test(c.value)
              : c.cmp === 'quarter' ? /^Q[1-4]$/i.test(c.value)
              : c.cmp === 'month' ? typeof c.value === 'string' && MONTHS.includes(c.value.slice(0, 3).toLowerCase())
              : param(c.value, 'number', w);
            if (!ok) fail(`${w}: bad ${c.cmp} value`);
          } else if (!blank) fail(`${w}: unknown comparison "${c.cmp}"`);
        }
        out = new Map(s);
        break;
      }
      case 'group': {
        const s = src(step.in, at);
        out = new Map();
        for (const f of arr(step.by, 0, 5, `${at} by`)) out.set(newName(out, f, at), field(s, f, at));
        for (const [j, a] of arr(step.aggs, 1, 20, `${at} aggs`).entries()) {
          const w = `${at} agg ${j + 1}`;
          exactKeys(a, a?.fn === 'count' ? ['fn', 'as'] : ['fn', 'field', 'as'], [], w);
          let t = 'number';
          if (a.fn !== 'count') {
            t = field(s, a.field, w);
            if (['sum', 'avg'].includes(a.fn) && !NUMERIC.has(t)) fail(`${w}: ${a.fn} needs a number field`);
            if (['min', 'max'].includes(a.fn) && t === 'text') fail(`${w}: ${a.fn} needs a number or date field`);
            if (!['sum', 'avg', 'min', 'max'].includes(a.fn)) fail(`${w}: unknown function "${a.fn}"`);
          }
          out.set(newName(out, a.as, w), t);
        }
        break;
      }
      case 'derive': {
        const s = src(step.in, at);
        if (!['add', 'sub', 'mul', 'div', 'pct'].includes(step.fn)) fail(`${at}: unknown function "${step.fn}"`);
        const side = (v) => (PH.test(v ?? '') ? (param(v, 'number', at), null) : field(s, v, at));
        let l = side(step.left), r = side(step.right);
        if (l === null && r === null) fail(`${at}: at least one side must be a field`);
        l ??= ['add', 'sub'].includes(step.fn) ? r : 'number';
        r ??= ['add', 'sub'].includes(step.fn) ? l : 'number';
        if (!NUMERIC.has(l) || !NUMERIC.has(r)) fail(`${at}: ${step.fn} needs number fields`);
        let t;
        if (step.fn === 'pct') t = 'percent';
        else if (step.fn === 'add' || step.fn === 'sub') {
          if (l !== r) fail(`${at}: cannot ${step.fn} ${l} and ${r}`);
          t = l;
        } else if (step.fn === 'mul') {
          if (l !== 'number' && r !== 'number') fail(`${at}: multiply needs one plain number side`);
          t = l === 'number' ? r : l;
        } else t = l === r ? 'number' : r === 'number' ? l : fail(`${at}: cannot divide ${l} by ${r}`);
        out = new Map(s);
        out.set(newName(s, step.as, at), t);
        break;
      }
      case 'sort': {
        const s = src(step.in, at);
        field(s, step.by, at);
        if (Object.hasOwn(step, 'desc') && typeof step.desc !== 'boolean') fail(`${at}: desc must be true/false`);
        out = new Map(s);
        break;
      }
      case 'limit': {
        const s = src(step.in, at);
        if (!(Number.isInteger(step.n) && step.n >= 1 && step.n <= 100000)) param(step.n, 'number', `${at} n`);
        out = new Map(s);
        break;
      }
      case 'select': {
        const s = src(step.in, at);
        out = new Map();
        for (const f of arr(step.fields, 1, 50, at)) out.set(newName(out, f, at), field(s, f, at));
        break;
      }
      case 'join': {
        const L = src(step.left, at), R = src(step.right, at);
        if (Object.hasOwn(step, 'how') && !['inner', 'left', 'full'].includes(step.how)) fail(`${at}: bad how`);
        const merged = new Set();
        for (const [j, k] of arr(step.on, 1, 3, `${at} on`).entries()) {
          exactKeys(k, ['left', 'right'], [], `${at} on ${j + 1}`);
          if (field(L, k.left, at) !== field(R, k.right, at)) fail(`${at}: join keys have different types`);
          if (k.left === k.right) merged.add(k.left);
        }
        out = new Map(L);
        for (const [f, t] of R) {
          if (merged.has(f)) continue;
          if (out.has(f)) fail(`${at}: field "${f}" exists on both sides; rename it first`);
          out.set(f, t);
        }
        break;
      }
      case 'match': {
        const L = src(step.left, at), R = src(step.right, at);
        for (const [j, k] of arr(step.on, 1, 3, `${at} on`).entries()) {
          const w = `${at} on ${j + 1}`;
          exactKeys(k, ['left', 'right'], ['tol'], w);
          const t = field(L, k.left, w);
          if (t !== field(R, k.right, w)) fail(`${w}: keys have different types`);
          if (Object.hasOwn(k, 'tol')) {
            if (t === 'text') fail(`${w}: tolerance needs a number or date field`);
            param(k.tol, 'number', w);
          }
        }
        out = new Map(L);
        for (const [f, t] of R) {
          if (out.has(f) && out.get(f) !== t) fail(`${at}: field "${f}" has different types on each side`);
          out.set(f, t);
        }
        for (const f of ['side', 'match_status']) out.set(newName(out, f, at), 'text');
        out.set(newName(out, 'match_id', at), 'number');
        break;
      }
      case 'period': {
        const s = src(step.in, at);
        if (field(s, step.field, at) !== 'date') fail(`${at}: period needs a date field`);
        if (!['month', 'quarter', 'fy', 'year'].includes(step.unit)) fail(`${at}: unit must be month|quarter|fy|year`);
        out = new Map(s);
        out.set(newName(s, step.as, at), 'text');
        break;
      }
      case 'dupes': {
        const s = src(step.in, at);
        for (const f of arr(step.keys, 1, 5, `${at} keys`)) field(s, f, at);
        out = new Map(s);
        out.set(newName(s, 'dup_group', at), 'number');
        break;
      }
    }
    ids.add(step.id);
    schemas.set(step.id, out);
  }
  if (!plan.steps.some((s) => s.id === plan.result)) fail(`result "${plan.result}" is not a step id`);
  return { steps: plan.steps, result: plan.result, schema: schemas.get(plan.result), schemas };
}

export { PlanError };
