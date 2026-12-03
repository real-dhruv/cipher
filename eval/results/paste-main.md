## paste-main

mode: paste (baseline: the whole table pasted into the prompt)

| model | pass | valid 1st try | needed repair | median s |
|---|---|---|---|---|
| claude-opus | 15/26 | 26/26 | 0 | 28.0 |
| gpt-5.6-sol | 12/26 | 26/26 | 0 | 70.9 |

| case | claude-opus | gpt-5.6-sol |
|---|---|---|
| S1 total revenue for FY25 | ✗ infra: empty reply (exit null) | ✗ wrong: missing expected row [2145437.07] |
| S2 revenue by region for FY25 | ✓ ok | ✗ wrong: missing expected row ["North",432954.15] |
| S3 gross margin percent by region for FY25 | ✓ ok | ✗ wrong: missing expected row ["East",29.406483956497] |
| S4 top 3 products by revenue in FY25 | ✓ ok | ✗ wrong: row 1 wrong or out of order |
| S5 number of transactions per region | ✓ ok | ✗ wrong: missing expected row ["North",64] |
| S6 average revenue per transaction by product | ✗ wrong: missing expected row ["Doohickey",21053.21195652174] | ✓ ok |
| S7 revenue growth percent from FY24 to FY25 by region | ✗ format: no JSON rows in reply | ✗ wrong: missing expected row ["East",6.734559404310102] |
| S8 monthly revenue for FY25 | ✓ ok | ✓ ok |
| S9 revenue for "North" region in Q1 of FY25 | ✓ ok | ✓ ok |
| S10 customers with revenue over 3 lakh in FY25 | ✓ ok | ✗ wrong: missing expected row ["Everest Mart",357092.98] |
| S11 quantity sold by product | ✓ ok | ✗ wrong: missing expected row ["Doohickey",1080] |
| S12 cost as a percent of revenue for FY25 | ✗ infra: empty reply (exit null) | ✗ wrong: missing expected row [64.67784067886923] |
| S13 revenue by quarter for FY25 | ✓ ok | ✗ wrong: missing expected row [541067.84] |
| E1 expense by category for FY25 | ✓ ok | ✓ ok |
| E2 expense by department and category for FY25 | ✗ format: no JSON rows in reply | ✓ ok |
| E3 largest 5 expenses in FY25 | ✓ ok | ✓ ok |
| E4 "Travel" expense in Q2 of FY25 | ✓ ok | ✓ ok |
| E5 how many expense rows have a blank amount | ✓ ok | ✓ ok |
| R1 reconcile bank against ledger by amount with dates within 3 days and count rows by side and match status | ✗ wrong: expected 6 rows, got 4 | ✗ wrong: expected 6 rows, got 4 |
| R2 list unmatched bank transactions after we reconcile bank against ledger by amount with dates within 3 days | ✗ wrong: expected 7 rows, got 8 | ✗ wrong: expected 7 rows, got 8 |
| R3 total amount of unmatched ledger entries after we reconcile bank against ledger by amount with dates within 3 days | ✓ ok | ✓ ok |
| B1 budget variance by category for FY25 | ✗ infra: empty reply (exit null) | ✓ ok |
| B2 categories over budget in FY25 | ✓ ok | ✓ ok |
| B3 variance percent against budget by category for FY25 | ✗ infra: empty reply (exit null) | ✓ ok |
| D1 duplicate payments by invoice and amount | ✗ wrong: expected 10 rows, got 5 | ✗ wrong: expected 10 rows, got 5 |
| D2 payments with the same invoice but different amounts | ✗ wrong: expected 6 rows, got 3 | ✗ wrong: expected 6 rows, got 3 |
