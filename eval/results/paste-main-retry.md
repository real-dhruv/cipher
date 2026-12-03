## paste-main-retry

mode: paste (baseline: the whole table pasted into the prompt)

| model | pass | valid 1st try | needed repair | median s |
|---|---|---|---|---|
| claude-opus | 2/4 | 4/4 | 0 | 48.5 |

| case | claude-opus |
|---|---|
| S1 total revenue for FY25 | ✗ format: no JSON rows in reply |
| S12 cost as a percent of revenue for FY25 | ✓ ok |
| B1 budget variance by category for FY25 | ✓ ok |
| B3 variance percent against budget by category for FY25 | ✗ format: no JSON rows in reply |
