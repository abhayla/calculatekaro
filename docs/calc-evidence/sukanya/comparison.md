# Comparison check: Sukanya Samriddhi
Step 8. Run on the built page at 390px on 2026-12-23 (screens/S1-compare.png is the default Compare page with an FD; S25-compare.png and S34-compare.png carry changed inputs) and in tests S22 to S25. Scenarios that cannot be typed into the form (a different horizon or start date, two cards, five cards) are proved by those tests, and their screenshots are the default page.
result: PASS

## With FD
- Mechanics PASS: Sukanya Samriddhi (₹1,50,000 a year, defaults) next to an FD in one Compare page: every metric row is filled (total invested, value at horizon, money received, net gain, XIRR 8.20%, real value, liquidity 7,670 days, risk LOW), no "n/a", NaN or blank, no sideways scroll at 390px (screens/S1-compare.png). Test S23 (FD added first, then SSY) checks both cards have a value in every row, both are risk low, and the FD keeps its typed ₹10,00,000.
- Auto-link (shared behaviour, not changed here): a card that keeps depositing after day one counts as a funding source, so an FD added AFTER an SSY card is auto-linked to the SSY deposits, exactly as after SIP or PPF. With the FD added first the FD keeps its typed amount.
- XIRR: 8.19% for the page's January scenario start against the typed 8.2% (flows dated on actual days); test S35.

## With four others
- Test S24: SSY, FD, SIP, SWP and CAGR in one comparison: five values in every metric row, none "n/a"; SSY risk low, liquidity 7,670 days.
- Two SSY cards (yearly and monthly) keep their own inputs and payouts ₹71,82,119 and ₹69,32,648 (test S22).

## Share link
Test S25: an SSY card with age 2, ₹60,000, monthly and rate 7.5 serialises to a link and parses back with the same four inputs; the scenario run reopens the link for every scenario.
