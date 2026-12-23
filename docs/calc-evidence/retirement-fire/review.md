# Independent review: Retirement and FIRE
Step 11. A different fresh reviewer, who had not seen the author's reasoning. The reviewer was told not to write in the repo, so the author copied its returned report into this file (the header values and the findings are the reviewer's). Two competitor rows could not be fully re-run live; that is said in the table, not hidden.
reviewer: fresh
open-findings: 0
result: PASS
verdict: PASS

## Side by side
The reviewer re-ran the competitor samples on the real sites where it could.
| Site | Inputs | Their output | Our output |
|---|---|---|---|
| https://www.motilaloswalmf.com/calculators/goal-calculator/retirement-planning-calculator | Re-run live in Chrome, two of the four research.md samples. A: target ₹2,00,00,000, 20 years, saved ₹10,00,000, 10%. B: target ₹1,00,00,000, 10 years, saved ₹10,00,000, 12%. | A: monthly ₹16,687, invested ₹50,04,987. B: monthly ₹29,124, invested ₹44,94,862. Both match research.md. Samples C and D not re-run. | A: ₹18,333 (18,332.52), 9.9% above the site. B: ₹30,773 (30,772.53), 5.7% above the site (R1, R2). The "5 to 10 percent more" claim holds for A and B. |
| https://www.finnovate.in/retirement-calculator | Neutral run from research.md (age 30, retire 55, end 80, spending ₹1,00,000, saved 0, saving ₹25,000, returns 11 and 8, inflation 6). NOT re-run live by the reviewer: the seven-step wizard needs real typing and clicking. | Not re-run live. research.md (author's live run on 2026-12-23) records required ₹9.61 Cr, projected ₹3.94 Cr, lasts until about age 64. | Not re-run live. The spec's R5 (need ₹10.29 Cr) was not independently re-derived by the reviewer; the direction of the convention gap is confirmed by the Motilal A and B runs. |
| https://www.hdfcfund.com/calculators/cost-of-child-education-calculator | Default page re-run live: 1 year, Medical course ₹44,00,000, 2% return, fixed 7% inflation. | Total cost ₹47,08,000, save ₹3,88,141 a month. | Our fee at 7% for 12 months is ₹44,00,000 × 1.07 = ₹47,08,000, an exact match (R6). Our page does not use the site's single-lump 2% SIP model, so the monthly figure is not compared. |

## Checked again
- Independent maths: the reviewer rebuilt the engine from the spec formulas only; it matches the spec and the page on S1, S3, S16, S20, S22, S23, S25 and S27 (S27's stepped figures that the spec review had left open now match: have 49,89,607, saving needed ₹12,356).
- S24: exact saving needed is 18,858.07, so the page's ₹18,859 (rounded up) is right; the spec's pinned 18,858 is a typo, stated in the README and asserted at 18,859 in the test.
- Tests: 47 of 47 pass. Pages re-run in a browser at 390px for S1, S7, S20, S23 and S36: headlines and tiles as specified, no sideways overflow, no NaN or Infinity.
- Spec against code: headline cases, tile rules, captions, breakdown order, out-of-range inflation and tolerance match; every money figure is clamped, no path to negative money, NaN or Infinity found.
- Shared code: the diff against the integration branch touches only this calculator's files, its evidence, its saved reference file and its ledger line.
- Site checklist rows 2, 5, 9, 11, 13 and usability U1, U3, U5, U9 agree with the code and screenshots. `npm run test:mobile` was not re-run by the reviewer (the author's run passed at 360 and 390px).

## Findings
High: none. Medium: none.
Low:
1. site-checklist.md row 3 said "15 schema fields"; there are 17. Fixed by the author.
2. spec.md still pins S24 as 18,858 and S34 says "T + N = 0" where it means P = 0; README and tests have the right values. Left as is, because editing the spec would invalidate its reviewed hash; recorded here.
3. The tile label "Spending in your first month" does not say retirement; it reads fine beside the headline and the sub-line. Kept, because the spec fixes the label and a test asserts it.
4. Finnovate was not re-run live by the reviewer, and Motilal samples C and D were not re-run; those rest on research.md and the hand derivation, which agrees.
