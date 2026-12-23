# Comparison check: NPS
Step 8. Run on the built page at 390px on 2026-12-23 (screens/S1-compare.png and S29-compare.png from the scenario run: NPS with an FD at a 30-year horizon) and in tests S29 and S43.
result: PASS

## With FD
- Mechanics PASS: NPS next to an FD on one page, every metric row filled (total invested ₹36,00,000, value at horizon ₹41,58,585, money received ₹1,66,34,342, net gain ₹1,30,34,342, XIRR 8.83%, real value ₹28,96,207, liquidity 10,950 days, risk MEDIUM); the chart overlays both; no "n/a" for a normal NPS, no NaN, no blank cell, no sideways scroll at 390px.
- Platform behaviour found and now in the spec (S29): an FD added after an NPS card is auto-linked to it ("Funded from NPS. The inputs below are not used", with "Use its own inputs"), exactly as after a SIP, because NPS pays out every month in the shared sense. A test asserts the link and that "Use its own inputs" restores the FD's own figures.
- The Compare default horizon (10 years) is shorter than the exit: NPS then shows nothing received, the locked balance as value, and the plain-words warning (S19, S43).

## With four others
- Test S29: FD, CAGR, SWP, SIP and NPS in one workspace (five instances, the platform maximum, built with NPS added last so the linking does not apply): every instance runs, the comparison table is built, and the NPS cell shows received ₹0 and the locked balance at the 10-year horizon.
- Two NPS cards (private and government) next to an FD: three instances, both run, the government card keeps a 40% annuity.

## Share link
Test S29: both workspaces serialise to a link and parse back with identical summaries. The scenario run (step 7) also reopens the link in the browser for every scenario in the Compare place.
