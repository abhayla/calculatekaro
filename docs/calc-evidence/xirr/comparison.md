# Comparison check: XIRR
Step 8. Checked 2026-12-23.
result: PASS

## With FD
Test S27b: an FD added next to the default XIRR card is linked "Funded from XIRR" and receives the same dated amounts (−50,000 in month 0, −20,000 in month 5), and "Use its own inputs" gives the FD its own inputs back. Test S27c: an FD next to an XIRR card whose money all goes in on one day is not linked. Scenario runner: every scenario also ran in Compare next to an FD at 390px (screens/S1-compare.png and the others), with no console error, no NaN and no sideways scroll. Tests S24, S25, S26 cover the horizon being equal to, longer than and shorter than the typed dates.

## With four others
Test S28 (five cards: XIRR, FD, SIP, CAGR and a second XIRR): every metric row has five values, the return winner is the card with the highest XIRR, five timelines are overlaid. Test S27 (two XIRR cards with different inputs): both fill and the table crowns the better return. A total loss now shows −100.00% in the Compare table instead of n/a (shared change in core/comparison.ts, unit test in comparison.test.ts; CAGR with End value 0 is the only other card affected).

## Competitor figures
All figures in research.md are "live run": Kotak Neo 20.53%, Dhan 15.0%, 5paisa 11.04% and sum.money 14.86%, 17.60%, 33.33%, −50.00%, each typed into the real site on 2026-12-23. Nothing is a printed example.

## Share link
Tests S28 and S28b: the rows, choices and amounts of one card, and 200 rows, survive the share link and come back identical.
