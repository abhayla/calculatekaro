# User-friendly check: Emergency fund
Step 10. Checked on 2026-12-23 from the built page at 390px (screens/S1-page.png, S3-page.png, S5-page.png, S15-page.png) and by using the page in the scenario run.
result: PASS
- [x] U1 Opening the page with no edits shows a believable result: "You will reach your ₹2,40,000 emergency fund in 1 year 6 months." for ₹40,000 a month, ₹50,000 saved and ₹10,000 a month at 6%, with You need ₹2,40,000, Covered now 1.3 months, Still to save ₹1,90,000.
- [x] U2 Every field has a plain label, unit and one-line help: "Monthly spending: Everything you spend in a month, including rent and EMIs.", "Months of cover: ... for example 6.", "Already saved: ... Type 0 if none.", "Monthly saving: ... Type 0 if nothing yet.", "Return on savings: ... for example in a liquid fund or FD. 0 is allowed." No unexplained jargon.
- [x] U3 Numbers use lakh/crore style (₹2,40,000, ₹1,90,000, the ₹40,000 hint under each amount field); the number fields use the decimal keyboard (the phone audit checks 16px and 44px).
- [x] U4 Wrong input shows the message under the field and no result card ("must be at least 1", "must be a finite number"); extreme values (S27) and not-reached cases (S5, S8) show a plain sentence, never NaN, blank or a broken layout.
- [x] U5 The headline is one sentence above the detail and answers "when will I get there": it also covers already enough, saving nothing and not reaching it in 50 years.
- [x] U6 One change updates the result at once; there is no Calculate button.
- [x] U7 The table over time is by year and opens into months (shared YearMonthTable: Saved in the year, Fund at year end); test S25 and the screenshot.
- [x] U8 The answer comes straight after the form: the headline sits right under the fields and Advanced (screens/S1-page.png), so the visitor does not scroll past the form twice.
- [x] U9 Fields: 5 (one under Advanced), against Fi Money 4, Finnovate 5 (three of them spending boxes), PGIM India 4. The extras are justified: "Already saved" answers "how far along am I", "Monthly saving" answers "when", and the return is advanced. The page does not split spending into types (Finnovate's three boxes) and does not adjust the months by income source or dependants (Fi Money): the months are the visitor's choice.
