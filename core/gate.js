// The outbound gate. Everything sent to an AI is built HERE, only from:
//   1. the fixed template below,
//   2. fixed role names the user mapped (never header names or cell values),
//   3. the user's question after it passes the closed word list.
// Nothing in this file ever receives table rows, so the outbound text cannot depend on them.

export const ROLES = {
  amount: 'money', revenue: 'money', cost: 'money', expense: 'money', budget: 'money',
  actual: 'money', debit: 'money', credit: 'money', balance: 'money', tax: 'money', price: 'money',
  quantity: 'number',
  date: 'date',
  category: 'text', region: 'text', product: 'text', customer: 'text', supplier: 'text',
  account: 'text', department: 'text', description: 'text', reference: 'text',
  currency: 'text', employee: 'text', project: 'text', status: 'text', invoice: 'text',
};

// What a table is, picked by the user from this fixed list (helps the AI tell "bank" from "ledger").
export const KINDS = ['bank statement', 'ledger', 'sales', 'expenses', 'budget', 'payments', 'invoices', 'purchases', 'other'];

const WORDS = new Set(`
a an the of for by in on per and or with without to from between than is are was were be
each all every which what who show me my our us give get list find tell compute calculate
top bottom greater less more fewer over under above below at least most only not no where when
how much many total totals subtotal grand sum count number average mean min minimum max maximum remaining
highest lowest largest smallest biggest best worst first last second next previous prior
margin margins gross net profit profitability loss losses income sales spend spending spent
variance variances growth ratio percent percentage share contribution change changes increase
decrease difference diff delta vs versus against compare comparison compared breakdown split
group grouped grouping sort sorted order ordered rank ranked ranking trend trends
duplicate duplicates duplicated repeat repeated same different identical similar
reconcile reconciliation reconciled match matched matching unmatched missing exception exceptions
tolerance within exact exactly approximately ambiguous both either neither other
day days daily week weeks weekly month months monthly quarter quarters quarterly
year years yearly annual annually fiscal fy ytd mtd qtd period periods date dates
january february march april may june july august september october november december
jan feb mar apr jun jul aug sep sept oct nov dec
positive negative zero blank blanks empty null nonzero
table tables file files sheet ledger bank statement book books entry entries record records
row rows transaction transactions payment payments receipt receipts invoice invoices bill bills
vendor vendors item items line lines value values
budgeted actuals overspend overspent underspent overrun forecast plan planned
gst vat tds cogs opex capex ebitda ebit pat roi
it its this that these those there their them they do does did can should would
up down out into after before since until during
i we you your have has had having but also just then if so as like via using use used based basis per cent
sold sell sells selling buy bought purchase purchases purchased paid pay pays owe owed due overdue
receive received receivable receivables payable payables side sides open closed pending cleared outstanding
aging ageing opening closing cash flow flows debtor debtors creditor creditors turnover unit units
against across along among any some none few several including excluding except only also again
`.trim().split(/\s+/));

const MULT = { k: 1e3, thousand: 1e3, lakh: 1e5, lakhs: 1e5, lac: 1e5, m: 1e6, million: 1e6,
  crore: 1e7, crores: 1e7, cr: 1e7, billion: 1e9 };

function allowedWord(w) {
  if (WORDS.has(w) || Object.hasOwn(ROLES, w)) return true;
  if (/^fy\d{2}(\d{2})?$|^fy\d{2}-\d{2}$|^q[1-4]$|^h[12]$/.test(w)) return true;
  for (const base of [w.replace(/'s$/, ''), w.replace(/ies$/, 'y'), w.replace(/es$/, ''), w.replace(/s$/, '')]) {
    if (base !== w && (WORDS.has(base) || Object.hasOwn(ROLES, base))) return true;
  }
  return false;
}

// Decimal string × multiplier, exact (no floats).
function scaleDecimal(s, mult) {
  if (mult === 1) return s;
  const zeros = String(mult).length - 1;
  const [i, f = ''] = s.split('.');
  const digits = (i + f.padEnd(zeros, '0')).replace(/^0+(?=\d)/, '');
  const cut = digits.length - Math.max(0, f.length - zeros);
  const rest = f.length > zeros ? '.' + digits.slice(cut) : '';
  return digits.slice(0, cut) + rest;
}

/**
 * Check a typed question. Numbers and "quoted text" become placeholders ({N1}, {T1}) whose
 * values stay local. Every other word must be on the closed list, or the question is blocked.
 */
// True while `w` could still become an allowed word (the user is mid-word): the panel stays quiet instead of flagging it.
export const isWordPrefix = (w) => w.length > 0 && [...WORDS, ...Object.keys(ROLES)].some((x) => x.startsWith(w));

export function checkQuestion(question) {
  const blocked = [];
  const params = {};
  const out = [];
  let n = 0, t = 0;
  if (question.length > 400) blocked.push('(question longer than 400 characters)');
  const re = /"([^"]{1,100})"|“([^”]{1,100})”|(\d[\d,]*(?:\.\d+)?)(?:\s*(k|thousand|lakhs?|lac|m|million|crores?|cr|billion)\b)?|([\p{L}][\p{L}\p{N}'-]*)|([%])|([,.?!:;()\/&₹$€£\s-])|(\S)/giu;
  for (const m of question.matchAll(re)) {
    const [, q1, q2, num, mult, word, pct, , bad] = m;
    if (q1 !== undefined || q2 !== undefined) {
      const name = `T${++t}`;
      params[name] = { kind: 'text', value: (q1 ?? q2).trim() };
      out.push(`{${name}}`);
    } else if (num !== undefined) {
      const name = `N${++n}`;
      const value = scaleDecimal(num.replace(/,/g, ''), mult ? MULT[mult.toLowerCase()] : 1);
      params[name] = { kind: 'number', value };
      out.push(`{${name}}`);
    } else if (word !== undefined) {
      const w = word.toLowerCase();
      if (/^[a-z][a-z0-9'-]*$/.test(w) && allowedWord(w)) out.push(w);
      else blocked.push(word);
    } else if (pct !== undefined) {
      out.push('%');
    } else if (bad !== undefined) {
      blocked.push(bad);
    }
  }
  if (n + t > 10) blocked.push('(more than 10 numbers or quoted values)');
  if (!out.some((w) => !w.startsWith('{') && w !== '%')) blocked.push('(no question words)');
  return { ok: blocked.length === 0, blocked, text: out.join(' '), params };
}

/**
 * tables: [{ id: 't1', kind: 'sales', roles: ['date', 'revenue', ...] }] — fixed vocabulary only.
 * Returns the exact text that will be sent. Deterministic: same inputs → same bytes.
 */
export function buildPrompt(checked, tables) {
  if (!checked.ok) throw new Error('question did not pass the gate');
  const tableLines = tables.map(({ id, roles, kind = 'other' }) => {
    if (!/^t[12]$/.test(id)) throw new Error('bad table id');
    if (!KINDS.includes(kind)) throw new Error(`unknown table kind ${kind}`);
    for (const r of roles) if (!Object.hasOwn(ROLES, r)) throw new Error(`unknown role ${r}`);
    return `${id}${kind === 'other' ? '' : ` (${kind})`}: ${[...new Set(roles)].sort().map((r) => `${r}(${ROLES[r]})`).join(', ')}`;
  });
  const valueLines = Object.entries(checked.params).map(([k, v]) => `{${k}}: ${v.kind}`);
  return `${TEMPLATE_HEAD}

TABLES
${tableLines.join('\n')}

VALUES (kept on the user's device; refer to them only by name, e.g. "{N1}")
${valueLines.join('\n') || '(none)'}

QUESTION
${checked.text}

${TEMPLATE_CPL}
${END}`;
}

export const END = '[/Cipher request]';

const TEMPLATE_HEAD = `[Cipher] You are the planner for Cipher, a privacy tool for finance work. You cannot see the user's data and never will. Write a calculation plan in Cipher Plan Language (CPL); Cipher runs it on the user's device.

Reply with ONLY one \`\`\`json code block containing the plan, nothing else. If the question cannot be answered with these tables and operations, reply with only a json code block holding {"error": <a short reason, in quotes>}.`;

const TEMPLATE_CPL = `CPL
{"steps": [<step>, ...], "result": "<id of the step to show>"}
Every step has a unique "id" (lowercase letters, digits, _). "in"/"left"/"right" name a table (t1, t2) or an EARLIER step id. Use exactly the keys shown; no others.

filter {"id","op":"filter","in","where":[{"field","cmp","value"}]}
  cmp eq|ne|gt|gte|lt|lte → value is a VALUES name like "{N1}" or "{T1}"
  cmp fy → value like "FY25" (fiscal year, the device knows when it starts)
  cmp quarter → value "Q1".."Q4" (fiscal quarter); cmp month → value "jan".."dec"; cmp year → value "{N#}"
  cmp blank|not_blank → no value. All conditions must hold (AND).
  Literals allowed only here: 0 for number comparisons; "left"/"right" for side; "matched"/"unmatched"/"ambiguous" for match_status.
group  {"id","op":"group","in","by":[fields],"aggs":[{"fn":"sum|count|avg|min|max","field","as"}]}
  count takes no field. "by": [] gives grand totals. Output fields: by + each "as".
derive {"id","op":"derive","in","as","fn":"add|sub|mul|div|pct","left","right"}
  left/right are fields or "{N#}". pct = left / right × 100. Adds field "as".
sort   {"id","op":"sort","in","by","desc":true|false}
limit  {"id","op":"limit","in","n"}   n is a whole number or "{N#}" (e.g. "top {N1}").
period {"id","op":"period","in","field","unit":"month|quarter|fy|year","as"}
  Adds a text label from a date field ("2024-04", "FY25-Q1", "FY25", "2024") to group or sort by.
select {"id","op":"select","in","fields":[fields in display order]}
join   {"id","op":"join","left","right","on":[{"left","right"}],"how":"inner|left|full"}
  Key fields with the same name merge. Other field names must not clash (rename them earlier with group "as").
match  {"id","op":"match","left","right","on":[{"left","right","tol"}]}
  One-to-one reconciliation; "tol" is optional, a "{N#}" (money units, or days for dates).
  Output keeps both sides' rows and adds side (text: left|right), match_status (text: matched|ambiguous|unmatched), match_id (number).
dupes  {"id","op":"dupes","in","keys":[fields]}
  Rows that share all keys with another row. Adds dup_group (number).

Field types: money, number, date, text. sum/avg need money or number. Compare dates only with fy/quarter/month/year.
Any step can use the output of an earlier step: filter, derive and sort work on group totals too.

RECIPES (general finance; adapt field names)
margin % : group sums → derive sub (revenue − cost) → derive pct (profit / revenue)
growth % : filter+group each period separately (or period+group) → join on the key → derive sub → derive pct over the earlier period
variance : group actual and budget totals → join on the key → derive sub (actual − budget); over budget = filter variance gt 0
top N    : sort desc → limit n
by month/quarter : period → group by the label
unmatched rows   : match → filter match_status eq "unmatched" (and side eq "left"/"right")

EXAMPLE (tables and question differ from yours)
Question: "average spend per supplier over {N1} for fy24, highest first"
{"steps": [
 {"id": "fy", "op": "filter", "in": "t1", "where": [{"field": "date", "cmp": "fy", "value": "FY24"}]},
 {"id": "tot", "op": "group", "in": "fy", "by": ["supplier"], "aggs": [{"fn": "sum", "field": "amount", "as": "total"}, {"fn": "count", "as": "n"}]},
 {"id": "big", "op": "filter", "in": "tot", "where": [{"field": "total", "cmp": "gt", "value": "{N1}"}]},
 {"id": "avg", "op": "derive", "in": "big", "as": "avg_spend", "fn": "div", "left": "total", "right": "n"},
 {"id": "out", "op": "sort", "in": "avg", "by": "avg_spend", "desc": true}
], "result": "out"}`;

/**
 * Follow-up asking the AI to fix a plan the validator rejected. Safe to send: validator messages are
 * built only from the plan the AI wrote and the role names already sent — the validator never sees data.
 * Execution errors (which can depend on data) must NEVER be passed here.
 */
export function buildRepair(validatorMessage) {
  const msg = String(validatorMessage).replace(/[^\w\s"{}.,:;()\-'/|#]/g, '').slice(0, 300);
  return `[Cipher] Your plan was rejected: ${msg}\nReply with ONLY one corrected \`\`\`json code block, same format.\n${END}`;
}
