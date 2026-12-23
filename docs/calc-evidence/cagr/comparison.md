# Comparison check: CAGR
Step 8. Run on the built page at 390px on 2026-12-23 (screens/S1-compare.png, S26-compare.png, S27-compare.png, S28-compare.png from the scenario run) and in tests S26 to S31.
result: PASS

## With FD
- Mechanics PASS: CAGR (₹1,00,000 to ₹2,00,000, 5 years) next to an FD on one page: every metric row filled (total invested ₹1,00,000, value at horizon ₹2,00,000, money received, net gain ₹1,00,000, XIRR 14.86%, real value ₹1,49,452, liquidity 3 d, risk MEDIUM), the winner highlight is on the FD for risk (LOW) and on the FD for the larger value when the FD has the longer tenure, the chart overlays both, no "n/a", NaN or blank cell, no sideways scroll at 390px.
- compute-level check, test S27: an FD of ₹1,00,000 for 5 years at the quarterly nominal rate 4 × ((1 + CAGR)^(1/4) − 1) = 14.106% matures to ₹2,00,000 within ₹1, the same end value as the CAGR card, and the cashflow rows line up on months 0 and 60.
- Return metrics: CAGR invests ₹1,00,000 so XIRR, gain and real value are all real numbers; there is no "n/a" to handle (start value is at least ₹1).

## With four others
- Test S28: CAGR, FD, SIP, SWP and a second CAGR in one comparison: 5 values in every metric row, no n/a, winner by risk is the FD (low) over CAGR (medium), SIP and SWP (high), the XIRR winner equals the card with the highest XIRR among the five results, and the CAGR card's XIRR is within 0.1 percentage points of 14.87%.
- Period shorter than the horizon (period 3, horizon 5): the end value sits as cash from month 36, the timeline is flat, and the shared card shows the plain-words warning (S12). Period longer than the horizon (S11, S14): the exit is on the same smooth line at month 60, the warning names the months.

## Share link
Test S29: a Workspace with a CAGR card (₹2,50,000 to ₹90,000 in 2.5 years) serialises to a link and parses back with the same three inputs. The scenario run (step 7) also reopens the link in the browser for every scenario in the Compare place.
