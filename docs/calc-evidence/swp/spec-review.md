# Spec review: SWP (systematic withdrawal plan)
Step 3. Written by fresh reviewers who had read only research.md and spec.md. No test and no code before this says PASS.
reviewer: fresh (eight separate fresh reviewers, one per round, none shared context)
open-findings: 0
verdict: PASS
spec-sha256: 5bb14ecdf57c5fdf955b120e7a3552e3e33f0ae7c93eb340ac8a560a598c094a

## Checked
Every field behaviour is stated and unambiguous; nothing contradicts the sites or the official rule; the scenario list is complete; simplicity rules hold; the maths was re-derived by hand and in code by the reviewers.

## Findings
Round history (each round was a new reviewer who saw only research.md and spec.md):
1. FAIL: 4 High, 7 Medium. Start date source, field maximums vs "no cap", horizon minimum vs a 6-month scenario, period hidden in shared box, wrong S20, investment 0 vs run-out, figures shown twice, blank-as-default vs numbers-as-typed, ClearTax research wrong.
2. FAIL: 1 High, 8 Medium. Balance in headline duplicated the summary, month numbering, never-runs-out threshold wrong (B*i/(1+i) is the limit), tax line scope, date clamping, on-page tax note, shared fields.
3. FAIL: 4 Medium. Contradictions in S1/S26, month labels in scenarios, exemption order, Finnovate convention doubt.
4. FAIL: 6 Medium. Stale result under error, 100-year boundary, timeline labels, blank Advanced field, cost-basis assumption, research claim about delayed start.
5. FAIL: 3 Medium. Month numbering in S31, two tolerances, horizon inside Compare.
6. FAIL: 1 Medium. Compare "Money lasts" cell text for special states.
7. FAIL: 2 Medium. Cell text rule contradicted its list; month-0 cashflow rows unspecified.
8. PASS: no High or Medium. Six Low wording points (a year row cannot hold more than 12 months, exit not in "Withdrawn in the year", S20 exact, S7 same inputs, cell wording, investment 0 beats the not-withdrawing headline). These six were applied after the PASS as wording-only edits; none changes a number, a rule or a scenario outcome, and the hash above is of the spec with them.
Not verifiable by the reviewers: live competitor numbers, the holding-period wording of the Income-tax Act 2025 (research says so), shared-component behaviour. Step 11 re-checks the first two on the real sites.
