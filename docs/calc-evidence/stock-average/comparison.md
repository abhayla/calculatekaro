# Comparison check: Stock average price
Step 8. Run on the built page at 390px on 2026-12-23 (screens/S1-compare.png, S25 to S27 from the scenario run) and in tests S25 to S27, S44 and S49.
result: PASS

## With FD
- Mechanics PASS: a stock card (100 @ 250 and 200 @ 275, current 300) next to an FD on one page: every metric row filled (total invested ₹80,000, value at horizon ₹90,000, net gain ₹10,000, XIRR 12.50%, liquidity 1 d, risk HIGH), the chart overlays both, no "n/a", NaN or blank cell, no sideways scroll at 390px.
- The stock card pays nothing out every month, so it neither funds nor is funded by the FD (test S25).
- The "buy more" what-if never enters Compare (test S16): the cashflows, XIRR and value are the same with or without it.

## With four others
- Test S26: FD, SIP, SWP and two stock cards (one with every purchase free, so money spent is 0) in one comparison: 5 timelines, no NaN; the all-free card shows total invested 0 and Compare shows its XIRR as n/a, so it is not highlighted.
- Test S49: a Workspace with 5 stock cards serialises to a link under 16,000 characters and parses back to 5 cards with the same rows.

## Share link
Test S27 and S44: a stock card with typed rows, blank (null) cells and a buy-more entry round-trips through the share link unchanged. The scenario run also reopens the link in the browser for every scenario in the Compare place.
