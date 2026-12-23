# User-friendly check: Balance transfer
Step 10. Checked on 2026-12-23 from the built page at 390px (scenario start 1 January 2027): screens/S1-page.png (default), S5-page.png (the longer-tenure trap), S22-page.png (extreme values).
result: PASS
- [x] U1 Opening the page with no edits shows a believable result: "Switching saves you ₹5,10,366 in total. You get the ₹25,000 cost back after 9 months (Oct 2027)." (test S35 for the real start date).
- [x] U2 Every field has a plain label and one-line help: loan still owed, years left, rate now, rate on the new offer, cost of switching (what to include), years on the new loan (blank = same).
- [x] U3 Lakh/crore style everywhere; amount and percent fields use the decimal keyboard (phone audit 16px, 44px).
- [x] U4 A wrong value shows the shared message and no result (test S21); the extreme case 100 crore, 40 years, 30% shows finite figures with no layout break (screens/S22-page.png).
- [x] U5 The headline is one sentence that answers "is it worth it"; the longer-tenure trap is spelled out in it (screens/S5-page.png) with a note under it.
- [x] U6 One change updates the result at once; no Calculate button.
- [x] U7 The table over time is by year and opens into months (shared YearMonthTable; test S16).
- [x] U8 The headline sits right under the form (screens/S1-page.png); the phone bottom bar repeats it.
- [x] U9 Fields: 5 plus one optional, against sum.money 5 and HDFC 4; fees are one number instead of several.
