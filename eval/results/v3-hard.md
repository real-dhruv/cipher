## v3-hard

mode: cipher

| model | pass | valid 1st try | needed repair | median s |
|---|---|---|---|---|
| claude-opus | 14/15 | 15/15 | 0 | 5.3 |
| gpt-5.6-sol | 13/15 | 14/15 | 1 | 13.1 |

| case | claude-opus | gpt-5.6-sol |
|---|---|---|
| C1 gross profit by product for "Blue Lotus Ltd" in FY25 | ✗ wrong: expected 6 rows, got 0 | ✗ wrong: expected 6 rows, got 0 |
| C2 top 2 customers by gross profit in FY24 | ✓ ok | ✓ ok |
| C3 average monthly revenue for FY25 | ✓ ok | ✓ ok |
| C4 revenue by region and quarter for FY24 | ✓ ok | ✓ ok |
| C5 products where cost is over 65 percent of revenue in FY25 | ✓ ok | ✓ ok |
| C6 number of customers with revenue over 3 lakh in FY24 | ✓ ok | ✓ ok |
| C7 share of FY25 expense by department as a percent of total expense | ✓ ok | ✓ ok+repair |
| C8 monthly expense for "Software" in FY25 | ✓ ok | ✗ wrong: expected 10 rows, got 0 |
| C9 remaining budget by category for FY25 | ✓ ok | ✓ ok |
| C10 total amount of matched bank transactions after we reconcile bank against ledger by amount with dates within 3 days | ✓ ok | ✓ ok |
| C11 number of payments per supplier in Q4 of FY25 | ✓ ok | ✓ ok |
| C12 average payment amount by supplier for FY25 | ✓ ok | ✓ ok |
| L1 revenue by region for FY25 | ✓ ok | ✓ ok |
| L2 top 5 customers by gross profit in FY25 | ✓ ok | ✓ ok |
| L3 gross margin percent by product for FY25 | ✓ ok | ✓ ok |
