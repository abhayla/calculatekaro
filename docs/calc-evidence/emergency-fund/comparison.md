# Comparison check: Emergency fund
Step 8. Run on the built page at 390px on 2026-12-23 (screens/S1-compare.png, S5-compare.png, S7-compare.png from the scenario run) and in tests S5, S22a, S22b, S22c, S23, S24.
result: PASS

## With FD
- Mechanics PASS: the default emergency fund next to an FD (screens/S1-compare.png). The shared Workspace links the new FD to the emergency fund because the plan pays out every month while the fund is incomplete: the FD card reads "Funded from Emergency fund" and offers "Use its own inputs". Every metric row is filled (total invested ₹2,30,000, value at horizon ₹2,50,312, net gain ₹20,312, XIRR 5.98%, real value ₹2,22,777, liquidity 1 d, risk LOW), the chart overlays both, no NaN, no sideways scroll at 390px.
- Test S22b (FD on its own inputs, ₹10,00,000 for 2 years): the liquidity row highlights the emergency fund (1 day against 3), the risk row is not highlighted (both low), the FD wins value at horizon.
- Test S22c: with already-enough or nothing-saved inputs nothing is paid out monthly, so an added FD is not linked (shared rule, unchanged).
- Return metrics: with ₹0 invested (S5) the XIRR rows read "n/a" and are not highlighted, through the shared `isNotApplicable` rule; no contract change was needed.

## With four others
- Test S23: two emergency funds (one with nothing invested), FD, SIP, SWP and CAGR in one comparison: 6 values in every row, no NaN, XIRR n/a only for the card with nothing invested.
- Fund not complete within the horizon (S7, S4, S5, S8): the shared card shows the plain-words warning once ("The fund is not complete within the 24 months you are looking at."); the view prints no warning.

## Competitor figures
Reference figures (PGIM India saving needed, Finnovate months to reach, Finnovate/PGIM amount needed) are all "live run" on 2026-12-23; see research.md. Fi Money's rule-based amount is not compared (it picks the months itself).

## Share link
Test S24: a Workspace with an emergency fund card (₹55,000, 9 months, ₹1,20,000 saved, ₹15,000, 7%) serialises to a link and parses back with the same five inputs. The scenario run (step 7) reopens the link in the browser for every scenario in the Compare place.
