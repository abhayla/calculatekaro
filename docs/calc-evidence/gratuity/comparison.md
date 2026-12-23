# Comparison check: Gratuity
Step 8. Run on the built page at 390px on 2026-12-23 (screenshots: screens/S1-compare.png, screens/S32-compare.png and the other S-compare files).
result: PASS

## With FD
- Gratuity and a default FD on one page: 3 metric rows each filled with finite numbers. XIRR shows "n/a" for Gratuity (nothing invested) and 7.29% for the FD; the n/a cell is never highlighted. Money received, net gain, value at horizon and real value are compared, FD wins them (green "best"), Gratuity wins nothing it should not, and the chart overlays both lines. No NaN, blank cell or sideways scroll (screens/S1-compare.png).
- Tests S32, S37 and S53 check the same in the comparison engine (XIRR not applicable, not a winner; other rows compared).

## With four others
- Test S33 runs Gratuity twice plus FD, SIP and SWP (5 cards) through the comparison engine: every metric row has 5 values, all finite.

## Share link
- Test S34: a Workspace with a Gratuity card including the advanced fields serialises to a link and parses back with identical inputs; every scenario in scenarios.json also opens its compare page from a link built in the browser.
