## paste-heldout

mode: paste (baseline: the whole table pasted into the prompt)

| model | pass | valid 1st try | needed repair | median s |
|---|---|---|---|---|
| claude-opus | 7/10 | 10/10 | 0 | 16.0 |
| gpt-5.6-sol | 5/10 | 10/10 | 0 | 39.1 |

| case | claude-opus | gpt-5.6-sol |
|---|---|---|
| H1 which region had the highest gross profit in FY24 | ✓ ok | ✗ wrong: missing expected row ["North",232714.21] |
| H2 average cost per unit by product for FY25 | ✓ ok | ✓ ok |
| H3 share of FY25 revenue by region as a percent of total revenue | ✗ wrong: missing expected row ["North",20.180230688379037] | ✗ wrong: missing expected row ["North",20.180230688379037] |
| H4 number of expense entries per month in FY25 | ✓ ok | ✓ ok |
| H5 total expense for "Finance" department in FY25 | ✓ ok | ✗ wrong: missing expected row [2264912.92] |
| H6 ledger entries with no match in the bank statement after we reconcile by amount with dates within 3 days | ✓ ok | ✓ ok |
| H7 how many bank rows matched after we reconcile bank against ledger by amount with dates within 3 days | ✗ wrong: missing expected row [45] | ✗ wrong: missing expected row [45] |
| H8 suppliers with more than 17 payments | ✗ wrong: missing expected row ["Fern & Co",28] | ✓ ok |
| H9 largest payment per supplier | ✓ ok | ✓ ok |
| H10 products with revenue growth above 10 percent from FY24 to FY25 | ✓ ok | ✗ wrong: expected 2 rows, got 3 |
