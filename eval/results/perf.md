## Engine speed

Node v22.23.3, Apple M5. Exact fixed-point arithmetic throughout. Run: `node eval/perf.mjs`.

| workload | load (ms) | compute (ms) |
|---|--:|--:|
| 10,000 rows: load + margin by region×product | 26 | 8 |
| 100,000 rows: load + margin by region×product | 227 | 45 |
| 500,000 rows: load + margin by region×product | 921 | 198 |
| Reconcile 10,000 bank × 10,000 ledger rows (±3 days) | 17 | 30 |
