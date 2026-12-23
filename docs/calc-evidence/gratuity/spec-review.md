# Spec review: Gratuity
Step 3. Written by fresh reviewers who had read only research.md and spec.md. No test and no code before this says PASS.
reviewer: fresh
open-findings: 0
verdict: PASS
spec-sha256: ce7293590ec352e2516d0832b2993df1674ce06af1c39126eaf4e287fcbd21ba

## Checked
Every field behaviour is stated and unambiguous (labels, help text, option keys, blanks, boundaries); the formula, month rounding, eligibility, 50% wage rule, raise steps, cap and tax(m) were re-derived by hand by the reviewers; nothing contradicts the three live competitor runs or the official rules in research.md; contract fit (non-empty cashflows, H+1 timeline, return n/a, after-tax layer) read against types.ts, comparison.ts, cashflow-math.ts and contract-check.ts; the simplicity rules hold.

## Findings
Six separate fresh reviewers, one per round, none sharing context. Rounds 1 to 5 each returned FAIL and every High and Medium finding was fixed in the spec before the next round: round 1 (2 High: tax claim not supported when the 50% rule lifts wages; headline depended on the horizon), round 2 (cap warning vs S8, E after horizon, tax line ambiguity, S9 inputs, select option keys), round 3 (cashflow label order, rules-note text, scenario inputs, more tax scenarios), round 4 (cap warning needs eligibility, years counted when not eligible), round 5 (one wording contradiction on where the government and death sentences live). Round 6 returned PASS with no open High or Medium, on the spec with the hash above. Remaining Low findings, not fixed because any edit changes the hash: S7 wording ("so far rounds to 95 months"), the "blank is not 0" sentence is about the input value only, the after-tax summary is derived by buildStandardResult.
