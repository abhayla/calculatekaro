# Spec review: SWP (systematic withdrawal plan)
Step 3. Written by fresh reviewers who had read only research.md and spec.md. No test and no code before this says PASS.
reviewer: fresh
open-findings: 0
verdict: PASS
spec-sha256: 3b6491685498f390b67215ecd1c944d4b65f85f845b77cebc19170afc58738a9

## Checked
Every field behaviour is stated and unambiguous; nothing contradicts the sites or the official rule; the scenario list is complete; simplicity rules hold; the maths was re-derived by hand and in code by the reviewers.

## Findings
Eight separate fresh reviewers, one per round, none sharing context.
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

## Round 9 (2026-12-23): default changed from 30,000 to 50,000 a month
Reason: the opening example read "more than 100 years", an odd first look; defaults only, no formula changed. Two further fresh reviewers (each saw only research.md and spec.md): the first said PASS with two Low findings (S11 and S3 wording), which were applied; the second reviewed the final text and said PASS, 0 open High or Medium. Both re-derived in Python: 197 full withdrawals for 50,000 on 50,00,000 at 10% (remainder 7,903.17 in month 198), S3 20 full withdrawals then about 49,267 in month 21, B*i/(1+i) = 39,555.28. Low findings left as they are: S48 example inputs not stated, S20 could state the 10 withdrawals plus a partial 11th.
