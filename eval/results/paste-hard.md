## paste-hard

mode: paste (baseline: the whole table pasted into the prompt)

| model | pass | valid 1st try | needed repair | median s |
|---|---|---|---|---|
| claude-opus | 5/15 | 15/15 | 0 | 27.8 |
| gpt-5.6-sol | 8/15 | 15/15 | 0 | 63.3 |

| case | claude-opus | gpt-5.6-sol |
|---|---|---|
| C1 gross profit by product for "Blue Lotus Ltd" in FY25 | ✓ ok | ✓ ok |
| C2 top 2 customers by gross profit in FY24 | ✓ ok | ✓ ok |
| C3 average monthly revenue for FY25 | ✗ wrong: missing expected row [178786.4225] | ✓ ok |
| C4 revenue by region and quarter for FY24 | ✗ format: no JSON rows in reply | ✓ ok |
| C5 products where cost is over 65 percent of revenue in FY25 | ✓ ok | ✓ ok |
| C6 number of customers with revenue over 3 lakh in FY24 | ✓ ok | ✗ wrong: missing expected row [4] |
| C7 share of FY25 expense by department as a percent of total expense | ✓ ok | ✓ ok |
| C8 monthly expense for "Software" in FY25 | ✗ wrong: expected 10 rows, got 12 | ✗ wrong: expected 10 rows, got 12 |
| C9 remaining budget by category for FY25 | ✗ wrong: missing expected row ["Travel",-1140408.01] | ✓ ok |
| C10 total amount of matched bank transactions after we reconcile bank against ledger by amount with dates within 3 days | ✗ wrong: missing expected row [223088.69] | ✗ wrong: missing expected row [223088.69] |
| C11 number of payments per supplier in Q4 of FY25 | ✗ wrong: missing expected row ["Aarav Traders",5] | ✗ wrong: missing expected row ["Aarav Traders",5] |
| C12 average payment amount by supplier for FY25 | ✗ wrong: missing expected row ["Blue Lotus Ltd",9862.62705882353] | ✓ ok |
| L1 revenue by region for FY25 | ✗ infra: empty reply (exit null) | ✗ infra: empty reply (exit null) |
| L2 top 5 customers by gross profit in FY25 | ✗ format: no JSON rows in reply | ✗ infra: empty reply (exit null) |
| L3 gross margin percent by product for FY25 | ✗ format: no JSON rows in reply | ✗ infra: empty reply (exit null) |
