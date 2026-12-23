# Comparison check: 8th Pay Commission
Step 8. Run on the built page at 390px on 2026-12-23 (screenshots in the project files: calculatekaro/eighth-pay/compare-fd-390.png and compare-five-390.png).
result: PASS

## With FD
- 8th Pay and an FD on one page: every row filled, no NaN or undefined, no sideways scroll (scrollWidth minus width = 0).
- Total invested shows ₹0 for 8th Pay (nothing is invested). XIRR shows "n/a" for 8th Pay and 7.29% for the FD; the "best" star on XIRR is not given to 8th Pay.
- Value at horizon ₹9,34,560 and money received ₹9,34,560 for 8th Pay (default inputs, ₹7,080 a month plus ₹1,69,920 arrears over the ten years), comparable with the FD on those rows.

## With four others
- FD, SIP, Rent vs Buy and Car Buy added next to 8th Pay (5 cards): all columns filled with finite numbers, one "best" per row, XIRR n/a only for 8th Pay, page 390px wide with no sideways scroll.

## Share link
The scenario run (step 7) opens each scenario from a #w= link built from the Workspace state, so the link round-trips for 8th Pay inputs (S1..S63, 189 results pass).
