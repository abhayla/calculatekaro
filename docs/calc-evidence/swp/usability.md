# User-friendly check: SWP
Step 10. Checked on 2026-12-23 from the built page at 390px, re-checked after the year table and the Compare/answer-position fixes (screenshots in the project files: swp/v3/).
result: PASS
- [x] U1 Opening the page with no edits shows a believable result: "Your money lasts 16 years 5 months." on ₹50 lakh at 10% with ₹50,000 a month (the default was ₹30,000, which read "more than 100 years", an odd first look; changed 2026-12-23, defaults only).
- [x] U2 Every field has a plain label, unit and one-line help: "10 means 10% a year", "The first withdrawal is on the start date"; the equity/debt help names hybrids.
- [x] U3 Numbers use lakh/crore style (₹50.00L hint, ₹72.00L tiles); inputs use decimal keyboards (inputmode decimal).
- [x] U4 Blank or wrong input shows a message and no result (blank investment tested); extreme input (S8, S10, S20) never gives NaN.
- [x] U5 The headline is one sentence above the detail ("Your money lasts 1 year 9 months." after ₹10 lakh / ₹50,000).
- [x] U6 One change updates the result at once; there is no Calculate button.
- [x] U7 Any table over time is by year and opens into months: PASS. The shared YearMonthTable shows a row per year (Withdrawn summed, Balance left at year end) and opens into months; checked at 390px.
- [x] U8 The answer comes straight after the form (PR 44: no shared assumptions or picker in between): the headline sits right under the five fields, about one phone screen of scrolling; screenshot swp/v3/swp-390-full.png.
- [x] U9 Fields: 5, against Groww 4, Finnovate 5, Motilal Oswal 6, ClearTax 5. Extra against Groww: yearly increase (2 of 4 sites have it, retirees need it) and fund type (the only way tax shows in the number). Dropped: frequency, start delay.
