# User-friendly check: 8th Pay Commission
Step 10. Checked on 2026-12-23 from the built page at 390px (screenshot eighth-pay/default-390.png).
result: PASS
- [x] U1 Opening the page with no edits shows a believable result: "You could get about ₹7,080 (12.3%) more every month, plus about ₹1,69,920 arrears." Check: 35,400 × 1.83 = 64,782 against 35,400 × 1.63 = 57,702 pay now.
- [x] U2 Every field has a plain label, unit and one-line help (fitment factor "not announced yet", DA "was 63% from July 2026 and restarts at 0%").
- [x] U3 Numbers use lakh/crore style (₹1,69,920) and inputs use number keyboards.
- [x] U4 A blank or wrong input shows a message and no result; extreme values (S12, S42, S53) never show NaN.
- [x] U5 The headline is one sentence above the detail; a fitment that gives no rise says "At this fitment factor your pay would not rise."
- [x] U6 One change updates the result at once; no Calculate button.
- [x] U7 The table over time is by year and opens into months (shared YearMonthTable).
- [x] U8 The answer sits directly under the fields; on a phone the answer bar at the bottom also shows it while typing.
- [x] U9 Fields: 5 (basic, fitment factor, DA now, payment month, applies-from under Advanced). Ganak asks about 4 to 5 and Desi Salary about 4, but neither works out arrears; ours adds only the two dates arrears need, and one of them is tucked under Advanced.
