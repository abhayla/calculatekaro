# Spec review: No-cost EMI
Step 3. Written by a fresh reviewer who has read research.md and spec.md (plus LOOP.md section 4 steps 1-3, SITE-CHECKLIST.md, SIMPLICITY.md, the scenario runner and gate scripts, the passed Emergency fund spec and review, and the shared code: core types, cashflow-math, comparison, schema-validation, workspace, contract-check, funded-account, scenario-matrix, Home Loan, the YearMonthTable and rules-check). No test and no code before this says PASS. This is the seventh independent pass: passes one to six each returned FAIL on clarity points (the discount-versus-price and fee rules, the funding auto-link, the year-table exit row, the 15% rate not being visible, which scenario runs where), all fixed in the spec; this pass found no High and no Medium.
reviewer: fresh
open-findings: 0
verdict: PASS
spec-sha256: a6fc99878ea56a6fd59d3ced9c93cf1c3cd327c5820d59290f71368a4cb57dc4

## Checked
- Figures recomputed from the formula text with an independent script: S1 (extra 1,615.81, rate 11.29%), S3, S4, S5 (GST 66.12, monthly 32.92, 22.09, 11.11), S6 (400.63, 5.53%), S7, S8 (23.35%), S9 (5,455.22, 71.78%), S11, S12, S15 (rate 1,199,998.8% so "more than 10,00,000%"), S23 (total paid 50,615.81), S25, S31, S32 (tiny extra, loan not collapsed), S34, S35 (5,99,997.61%). All match to the paisa and to two decimals of rate.
- Shared code: an input error raised from compute is shown under the named field with no result card; the XIRR rows read n/a for a card that only pays out; the closing "exit" row at month H passes the contract check; an FD added after the card is auto-linked, an FD or SIP added first is not, and five cards is the limit; `defaultHorizonYears: 2` gives a 24-month page; the scenario matrix tolerates the two cross-field rules; the daily rules check reads `id` then `checkedOn` from `core/*-constants.ts`.
- Research: no contradiction; every competitor figure is a printed example (said plainly), the 5.53% against 5.52% and the Toolisky and CardTrail differences are recorded, the GST sources are named.
- Simplicity: five fields, none duplicated, numbers as typed, the answer stated once, the GST rate and date stated once.
- Runnability: every scenario has a compute test, a page run on the fixed start date and 24-month horizon, and a Compare run next to an FD; the parts a page run cannot see are assigned to named tests.

## Findings
No High, no Medium. Low points taken into the build without changing the spec: name a compute test "S24 ..."; the months field is of type duration; the huge effective-rate text reads "more than 10,00,000%" above that bound; help texts stay short; S28's "extra below the price" holds for the named samples only.
