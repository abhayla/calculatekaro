# Comparison check: Retirement and FIRE
Step 8. Run on the built page at 390px on 2026-12-23 (screens/S1-compare.png, S20-compare.png, S36-compare.png from the scenario run) and in tests S32a, S32b, S33.
result: PASS

## With FD
- Mechanics PASS: the default retirement card next to an FD at the 40-year horizon (screens/S1-compare.png). Every metric row fills, the chart overlays both, no NaN, no sideways scroll at 390px. At 40 years the retirement payments outweigh the savings, so a later FD is not linked and keeps its own typed inputs (test S32a).
- Test S32b (horizon 10 years): the savings outweigh the payments inside the horizon, so an FD added after the card is offered as "Funded from Retirement and FIRE" and can be switched to its own inputs (shared rule `fundingSourceFor`); this is accepted in the spec.
- Education card (screens/S20-compare.png) next to an FD: same behaviour, a "Course fee" cashflow instead of spending.
- Return metrics: with nothing saved and nothing left (S17, S39) the XIRR rows read "n/a" through the shared rule; no contract change was needed.

## With four others
- Test S32a: two Retirement and FIRE cards (one retirement, one education), an FD, a SIP and a second FD in one comparison: 5 values in every metric row, 5 timelines, no NaN anywhere in any result.
- A per-card inflation override changes the retirement answer but not the education headline (test S32b, S28, S40).

## Share link
Test S33: a Workspace with a retirement card (saving ₹31,000, yearly increase 5%) and an education card (3 years) serialises to a link and parses back with the same inputs, and the results match. The scenario run reopens the link in the browser for every scenario in the Compare place (120 of 120 pass).
