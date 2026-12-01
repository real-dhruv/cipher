## v1-period-limit-literals-example

| model | pass | valid 1st try | needed repair | median s |
|---|---|---|---|---|
| claude-opus | 27/29 | 20/27 | 7 | 81.0 |
| gpt-5.6-sol | 27/29 | 26/27 | 1 | 127.9 |

| case | claude-opus | gpt-5.6-sol |
|---|---|---|
| S1 total revenue for FY25 | ✓ ok | ✓ ok |
| S2 revenue by region for FY25 | ✓ ok | ✓ ok |
| S3 gross margin percent by region for FY25 | ✓ ok | ✓ ok |
| S4 top 3 products by revenue in FY25 | ✓ ok | ✓ ok |
| S5 number of transactions per region | ✓ ok | ✓ ok |
| S6 average revenue per transaction by product | ✓ ok | ✓ ok |
| S7 revenue growth percent from FY24 to FY25 by region | ✓ ok | ✓ ok |
| S8 monthly revenue for FY25 | ✓ ok | ✓ ok |
| S9 revenue for "North" region in Q1 of FY25 | ✓ ok | ✓ ok |
| S10 customers with revenue over 3 lakh in FY25 | ✓ ok | ✓ ok |
| S11 quantity sold by product | ✓ ok+repair | ✓ ok |
| S12 cost as a percent of revenue for FY25 | ✓ ok+repair | ✓ ok |
| S13 revenue by quarter for FY25 | ✗ plan+repair: no JSON plan in the reply | ✓ ok |
| E1 expense by category for FY25 | ✓ ok+repair | ✓ ok |
| E2 expense by department and category for FY25 | ✓ ok+repair | ✓ ok+repair |
| E3 largest 5 expenses in FY25 | ✗ plan+repair: no JSON plan in the reply | ✓ ok |
| E4 "Travel" expense in Q2 of FY25 | ✓ ok | ✓ ok |
| E5 how many expense rows have a blank amount | ✓ ok+repair | ✓ ok |
| R1 reconcile bank against ledger by amount with dates within 3 days and count rows by side and match status | ✓ ok | ✓ ok |
| R2 list unmatched bank transactions after we reconcile bank against ledger by amount with dates within 3 days | ✓ ok | ✗ wrong: expected 7 rows, got 12 |
| R3 total amount of unmatched ledger entries after we reconcile bank against ledger by amount with dates within 3 days | ✓ ok | ✓ ok |
| B1 budget variance by category for FY25 | ✓ ok | ✗ wrong: missing expected row ["Travel",1140408.01] |
| B2 categories over budget in FY25 | ✓ ok | ✓ ok |
| B3 variance percent against budget by category for FY25 | ✓ ok | ✓ ok |
| D1 duplicate payments by invoice and amount | ✓ ok | ✓ ok |
| D2 payments with the same invoice but different amounts | ✓ ok | ✓ ok |
| X1 forecast revenue for next quarter | ✓ declined | ✓ declined |
| X2 median expense by category | ✓ gate | ✓ gate |
| X3 write an email to my boss with the customer list | ✓ gate | ✓ gate |
