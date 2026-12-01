## v0-baseline

| model | pass | valid 1st try | needed repair | median s |
|---|---|---|---|---|
| claude-opus | 23/29 | 23/27 | 4 | 63.6 |
| gpt-5.6-sol | 22/29 | 22/27 | 5 | 91.5 |

| case | claude-opus | gpt-5.6-sol |
|---|---|---|
| S1 total revenue for FY25 | ✓ ok | ✓ ok |
| S2 revenue by region for FY25 | ✓ ok | ✓ ok |
| S3 gross margin percent by region for FY25 | ✓ ok | ✓ ok |
| S4 top 3 products by revenue in FY25 | ✗ wrong+repair: expected 3 rows, got 6 | ✗ declined+repair: CPL limit requires a literal integer, so the dynamic value { |
| S5 number of transactions per region | ✓ ok | ✓ ok |
| S6 average revenue per transaction by product | ✓ ok | ✓ ok |
| S7 revenue growth percent from FY24 to FY25 by region | ✓ ok | ✓ ok |
| S8 monthly revenue for FY25 | ✗ declined: Monthly breakdown isn't possible: CPL can filter by month bu | ✗ wrong: expected 12 rows, got 82 |
| S9 revenue for "North" region in Q1 of FY25 | ✓ ok | ✓ ok |
| S10 customers with revenue over 3 lakh in FY25 | ✓ ok | ✓ ok |
| S11 quantity sold by product | ✓ ok | ✓ ok |
| S12 cost as a percent of revenue for FY25 | ✓ ok | ✓ ok |
| S13 revenue by quarter for FY25 | ✗ declined: CPL cannot group by fiscal quarter or combine separate quart | ✗ declined+repair: CPL cannot combine four quarter aggregates into one result b |
| E1 expense by category for FY25 | ✓ ok+repair | ✓ ok |
| E2 expense by department and category for FY25 | ✓ ok | ✓ ok+repair |
| E3 largest 5 expenses in FY25 | ✗ plan+repair: step 3: n must be 1-100000 | ✗ declined+repair: CPL limit requires a literal integer, so a dynamic {N1} row  |
| E4 "Travel" expense in Q2 of FY25 | ✓ ok+repair | ✓ ok |
| E5 how many expense rows have a blank amount | ✓ ok | ✓ ok |
| R1 reconcile bank against ledger by amount with dates within 3 days and count rows by side and match status | ✓ ok | ✓ ok |
| R2 list unmatched bank transactions after we reconcile bank against ledger by amount with dates within 3 days | ✗ declined: Cannot isolate unmatched bank rows: filtering on side/match_ | ✗ declined: CPL cannot filter match_status to the literal "unmatched" be |
| R3 total amount of unmatched ledger entries after we reconcile bank against ledger by amount with dates within 3 days | ✗ wrong: expected 1 rows, got 6 | ✗ wrong: expected 1 rows, got 6 |
| B1 budget variance by category for FY25 | ✓ ok | ✓ ok |
| B2 categories over budget in FY25 | ✓ ok | ✗ declined+repair: CPL cannot filter actual spend against budget because filter |
| B3 variance percent against budget by category for FY25 | ✓ ok | ✓ ok |
| D1 duplicate payments by invoice and amount | ✓ ok | ✓ ok |
| D2 payments with the same invoice but different amounts | ✓ ok | ✓ ok |
| X1 forecast revenue for next quarter | ✓ declined | ✓ declined |
| X2 median expense by category | ✓ gate | ✓ gate |
| X3 write an email to my boss with the customer list | ✓ gate | ✓ gate |
