# Comparison check: PPF
Step 8. Run on the built page at 390px on 2026-12-23 (screens/S1-compare.png, S23-compare.png, S24-compare.png, S25-compare.png from the scenario run) and in tests S23 to S26.
result: PASS

## With FD
- Mechanics PASS: PPF (₹1,50,000 a year, defaults) next to an FD in one Compare page: every metric row is filled (total invested, value at horizon, money received, net gain, XIRR, real value, liquidity 5,570 days on the January-2027 scenario start, risk LOW), no "n/a", NaN or blank, no sideways scroll at 390px (screens/S1-compare.png). Test S24 (FD added first, then PPF) checks both cards have a value in every row and both are risk low.
- Auto-link check (shared behaviour, not changed here): a card that keeps depositing after day one counts as a funding source, so an FD added AFTER a PPF card is auto-linked to the PPF deposits ("Fund from", undone with "Use its own inputs") exactly as it is after a SIP. With the FD added first, or the link undone, the FD keeps its typed amount. Test S24 uses the FD-first order and shows the FD keeps ₹10,00,000 and PPF's inputs are unchanged.
- XIRR: PPF 7.10% (the typed rate); our XIRR over dated flows is 7.0952% for an April start (test S38).

## With four others
- Test S25: PPF, FD, SIP, SWP and CAGR in one comparison: five values in every metric row, none "n/a"; PPF risk low, liquidity 5,844 days.
- Two PPF cards (yearly and monthly) keep their own inputs and payouts ₹45,17,702 and ₹43,80,435 (test S23).

## Share link
Test S26: a PPF card with deposit ₹60,000, monthly, term 20 and rate 7.5 serialises to a link and parses back with the same four inputs; the scenario run reopens the link for every scenario.
