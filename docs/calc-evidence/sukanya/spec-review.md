# Spec review: Sukanya Samriddhi (SSY)
Step 3. Written from the reports of two fresh reviewers who read only research.md and spec.md (plus LOOP.md steps 2-3, SIMPLICITY.md, the core types, cashflow maths, schema validation and contract check, and the PPF module as the closest example). Two rounds, each by a different reviewer; no test and no code before this says PASS.
reviewer: fresh
open-findings: 0
verdict: PASS
spec-sha256: 442241f9b2a0227aea4924e4b9160479cac9803ad68719d07727e64c3c6139fc

## Checked
- Fields, defaults, min, max, blank, zero and the exact shared-validator messages ("must be a finite number", "must be at least 250", "must be at most 150000", "must be at least 0", "must be at most 15", "must be one of 0, 1, ..., 9", "must be one of yearly, monthly"; select matching is strict, so the number 5 is rejected).
- Scheme rules against the quoted paragraphs 3(1), 4, 5 and 9(1): under 10 at opening, 15 years of deposits, 21 years to maturity, interest on the lowest balance from the 5th credited each 31 March, 250 to 1.5 lakh a financial year.
- Figures recomputed by two separate scripts (not the author's): S1 to S12, S14, S21, S32 to S36 all within a rupee (S1 71,82,119.17; month 156 value 35,34,633.89; monthly 69,32,647.84; December start 71,92,037.55; all ten age-18 values; XIRR 8.1947%).
- Contract fit (H+1 timeline points, exit month within the horizon, non-empty breakdown, shared YearMonthTable row construction), horizon shorter, equal and longer cases and the 12-month warning rule.
- Simplicity: no figure shown twice on the page, no duplicate fields, no start-year field (the Workspace start date is the opening date), no rate number in help text, no personal details of a real family.

## Findings
Round 1 had three Medium findings (S16 said 19 full years where 20 is right; the age field's Effect cell said no rupee figure changes although the age-18 value depends on it; the label "age now" contradicted reading the age on the opening date). All were fixed in the spec; round 2 re-checked them and found no High or Medium finding.
Accepted Low findings: the tile label "You deposit, to the payout date" and the breakdown label "Total you deposit, to the payout date" differ on purpose (different surfaces); S14's month-120 value equals the S12 age-8 value because both read month 120; the "Show tax impact" toggle is the Workspace's own and is checked in S18 by running it.
