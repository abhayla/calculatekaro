# Spec: <calculator name>
Step 2. For every field: label and unit, default, minimum and maximum, what blank or zero does, when it is shown or hidden, how it changes the result, how it interacts with other fields.

## Fields
| Field | Unit | Default | Min | Max | Blank or zero | Shown when | Effect | Interactions |
|---|---|---|---|---|---|---|---|---|

## Formula

## Cashflows and timeline
What the standard result holds: dated monthly cashflows, monthly timeline, summary metrics (return metrics n/a when nothing is invested), breakdown.

## Year by month table
Which columns, which are balances (year-end value) and which are flows (summed).

## Standard behaviours
Answer each line for this calculator (write "n/a: reason" if it does not apply). Settling these in the first draft saves review rounds.
- Invalid or out-of-range input: which message, shown where, and what the result area shows meanwhile.
- Blank field: treated as what, and is it shown as an error or as a hint?
- Advanced fields collapsed: they use their defaults; say which ones, and that the headline is the same with them collapsed.
- Month labels: calendar month and year from the start date, in the year-by-month table and the chart.
- Boundaries: exactly the minimum, exactly the maximum, one step outside each; the rounding rule and the tolerance used in tests (for example 1 rupee or 0.01%).
- Run-out or early end: what happens, what the table and the summary show.
- Numbers that are n/a (for example return when nothing is invested): shown as "n/a", never 0 or NaN.

## Out of scope

## Scenarios
One line each, numbered. Cover every option of every select and toggle, min, max, zero and blank of each field, each interaction, each run-out or early-end case.
- S1: 
- S2: 
- S3: 
- S4: 
- S5: 
