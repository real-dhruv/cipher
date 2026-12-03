## v3-heldout

mode: cipher

| model | pass | valid 1st try | needed repair | median s |
|---|---|---|---|---|
| claude-opus | 10/10 | 10/10 | 0 | 5.2 |
| gpt-5.6-sol | 10/10 | 9/10 | 1 | 11.5 |

| case | claude-opus | gpt-5.6-sol |
|---|---|---|
| H1 which region had the highest gross profit in FY24 | ✓ ok | ✓ ok |
| H2 average cost per unit by product for FY25 | ✓ ok | ✓ ok |
| H3 share of FY25 revenue by region as a percent of total revenue | ✓ ok | ✓ ok+repair |
| H4 number of expense entries per month in FY25 | ✓ ok | ✓ ok |
| H5 total expense for "Finance" department in FY25 | ✓ ok | ✓ ok |
| H6 ledger entries with no match in the bank statement after we reconcile by amount with dates within 3 days | ✓ ok | ✓ ok |
| H7 how many bank rows matched after we reconcile bank against ledger by amount with dates within 3 days | ✓ ok | ✓ ok |
| H8 suppliers with more than 17 payments | ✓ ok | ✓ ok |
| H9 largest payment per supplier | ✓ ok | ✓ ok |
| H10 products with revenue growth above 10 percent from FY24 to FY25 | ✓ ok | ✓ ok |
