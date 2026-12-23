# Spec review: Home loan balance transfer
Step 3. Four rounds, each by a different fresh reviewer who read only research.md and spec.md (plus LOOP.md steps 2-3, SIMPLICITY.md, the core types, schema validation and cashflow maths, and Home Loan as the closest example). No test and no code before this says PASS.
reviewer: fresh
open-findings: 0
verdict: PASS
spec-sha256: 3e1d18edca4165e048a2134ba8f1586ed1ddc2b6488cb3faa098d1f3738dab36

## Checked
- Every field's default, min, max, blank, zero and message against src/calculators/core/schema-validation.ts (including the optional blank "Years on the new loan" returning null).
- Every numeric figure in scenarios S1 to S42 and the competitor figures in research.md recomputed by the reviewers' own scripts (all within 1 rupee; fincalculator.in is 80 rupees away because it rounds the EMI, inside the stated 100 rupee tolerance); every month, date and duration text.
- Headline rules 0 to 6, break-even and captions a to e swept by script over about 450,000 grid and random inputs in rounds 3 and 4: exactly one rule applies everywhere, no false saving claims, break-even never after the old loan ends.
- Contract fit against Home Loan (H+1 timeline points, month-0 cost cashflow, exit at horizon, warning wording, summary of an all-outflow loan) and the shared year-by-month table.
- Simplicity rules: one all-in cost, no duplicate fields, saving stated once in the headline.

## Findings
Round 1: 1 High (wrong S8 figures for the 25,000-cost variant), 2 Medium (rule 3 blamed the tenure when the cost was the cause; captions not stated as independent). Round 2: 3 Medium (a shorter new loan with a rising EMI got "cost back after 12 years" which is false; the constants file is new, not existing; rule 3 blamed the tenure when the rate was higher). Round 3: 1 Medium (rule 3 still blamed the tenure when the cost was bigger than the extra interest). Round 4: 1 Medium ("EMI rises by 0 rupees" when the change rounds to zero) and LOW wording points. Every finding was fixed in the spec (rule 0 added, rule 3 conditions tightened, the zero-EMI clause dropped, scenarios S37 to S42 added) and the Low items were applied or accepted.
Honest limit: the round-4 fix (dropping the EMI clause when it rounds to zero, scenario S42) and the editorial Low fixes were not re-read by a fifth reviewer; the step-11 reviewer is asked to check them.

## Change after the review
While writing the tests the author found that the Compare table marks return-rate rows "n/a" for any card with money only going out (src/calculators/core/comparison.ts `isNotApplicable`), as it does for Home Loan, so S26, S27, S28 and the "Numbers that are n/a" line now say so instead of "no n/a". No rule, field, figure or scenario number changed; the hash above is of the spec with this edit and the diff was re-read against the reviewed text. The step-11 reviewer is asked to re-check it.
