# User-friendly check: SWP
Step 10. Checked on 2026-12-23 from the built page at 390px (screenshots in the project files: swp/v2/).
result: FAIL
- [x] U1 Opening the page with no edits shows a believable result: "Your money lasts more than 100 years." with ₹72.00L withdrawn over 20 years on ₹50 lakh at 10%; withdrawal ₹30,000 is below the ₹39,555 that keeps the balance flat, so this is correct.
- [x] U2 Every field has a plain label, unit and one-line help: "10 means 10% a year", "The first withdrawal is on the start date"; the equity/debt help names hybrids.
- [x] U3 Numbers use lakh/crore style (₹50.00L hint, ₹72.00L tiles); inputs use decimal keyboards (inputmode decimal).
- [x] U4 Blank or wrong input shows a message and no result (blank investment tested); extreme input (S8, S10, S20) never gives NaN.
- [x] U5 The headline is one sentence above the detail ("Your money lasts 1 year 9 months." after ₹10 lakh / ₹50,000).
- [x] U6 One change updates the result at once; there is no Calculate button.
- [ ] U7 Any table over time is by year and opens into months: NOT MET. The shared year-by-month table has not landed, so the page has no table yet.
- [ ] U8 The 390px screenshot shows the answer without scrolling past the form twice: NOT MET. The result sits below the shared assumptions and the add-a-calculator picker, about 1.5 screens down. Same on every calculator page; layout of the shared Workspace page, outside this calculator.
- [x] U9 Fields: 5, against Groww 4, Finnovate 5, Motilal Oswal 6, ClearTax 5. Extra against Groww: yearly increase (2 of 4 sites have it, retirees need it) and fund type (the only way tax shows in the number). Dropped: frequency, start delay.
