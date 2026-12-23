# Spec review: PPF (Public Provident Fund)
Step 3. Written from the reports of fresh reviewers who read only research.md and spec.md (plus LOOP.md step 2-3, SIMPLICITY.md, the core types, cashflow maths, schema validation and contract check, the FD, CAGR and SWP modules, the shared year-month table and the CAGR spec review). Four rounds, each by a different reviewer; no test and no code before this says PASS.
reviewer: fresh
open-findings: 0
verdict: PASS
spec-sha256: 3d7a0ce569495bc6f6afc09dc43011f2774ce549c2927203366c35efb102ae18

## Checked
- Fields, defaults, min, max, blank, zero and the exact shared-validator messages ("must be a finite number", "must be at least 500", "must be at most 150000", "must be at least 0", "must be at most 15", "must be one of yearly, monthly", "must be one of 15, 20, 25, 30, 35"; select matching is strict, so a numeric 15 is rejected).
- Scheme rules against the quoted text of paras 4, 5, 7, 11 and 12: interest on the lowest balance from the 5th, credited each 31 March without in-year compounding, maturity 15 years after the end of the opening financial year (192 months for an April opening, 184 December, 183 January, 182 February, 181 March), extension blocks of 5 years with deposits.
- Figures recomputed by three separate scripts (not the author's): every figure in S1 to S16, S22, S23 and S31 to S44 matched within one rupee (S1 45,17,702.07; month-180 values 40,68,209.22; 13,56,069.74; 44,38,858.78; Calxo's 20, 25 and 30-year figures; monthly 39,44,599.22 with a closed-form month-12 check 1,55,768.75; December start 44,97,836.53; XIRR for S1 7.0952%); the S39 note of about 2,483 rupees less at the payout was recomputed too.
- Term against horizon (three cases), the 12-month warning rule and its 11 and 12-month boundaries, the exit cashflow equal to the timeline value at its month, deposits only before the horizon, compatibility with contract-check (H+1 timeline points, exit month within the horizon), after-tax layer equal to pre-tax.
- Default path: the Workspace start date is today, so S39 covers a December start; S1 is an explicit April start and research.md says the Groww match holds only for April.
- Simplicity: no figure shown twice on the page, the deposit amount and the total are not repeated in the headline line, no number in help text that can go stale, one copy of the 5th-of-month rule.
- Competitors: only Groww was run live; Calxo and CalculatorLib are labelled printed examples; the spec's reference scenarios agree with all of them.

## Findings
Rounds 1 to 3 had Medium findings (a figure shown twice, wrong blank-deposit message, stale rate in help text, misleading select label, liquidity disagreeing with the payout date, scenario gaps, the default path not covered, a wrong first-year interest remark); all were fixed in the spec and re-checked. The final round found no High or Medium finding.
Accepted Low findings: monthly mode has no outside reference, only the hand model and a closed-form month-12 check (the step 11 reviewer should run monthly deposits on the real sites); Calxo and CalculatorLib were not run live; term 20 or longer always shows the horizon warning on the default 16-year page (record in usability.md); the first deposit's day is not modelled (stated on the page).
