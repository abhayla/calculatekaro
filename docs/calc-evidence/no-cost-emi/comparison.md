# Comparison check: No-cost EMI
Step 8. Checked 2026-12-23.
result: PASS

## With FD
Test S20: an FD added after the default No-cost EMI card is linked ("Funded from No-cost EMI", it receives the same monthly amounts); an FD added first is not linked. Every metric row is filled with no NaN, the cashflow table starts on month 0, and the XIRR rows for the EMI card read n/a (nothing is ever received). Scenario runner: every scenario also ran in Compare next to an FD at 390px (screens/S1-compare.png and the others), with no console error, no NaN and no sideways scroll.

## With four others
Test S21 (five cards: FD, SIP, CAGR and two No-cost EMI cards with different inputs): every metric row has five values, the only n/a cells are the XIRR rows of the two EMI cards, and nothing is linked.

## Competitor figures
Not run live. The cloud session could not reach the three EMI calculator sites (HTTP 403) and the Chrome extension was offline. Every competitor figure in research.md is a printed example from the site's own page or a lender's documentation (Razorpay, ClearTax, emicalculator.net), reproduced to the paisa by tests S5, S6 and S7. A live run of the three sites with the research.md sample inputs is still owed before deploy.

## Share link
Test S22: a Workspace with a No-cost EMI card (price 75,000, 9 months, discount 3,000, fee 499, bank rate 16) serialises and parses back to the same five inputs.
