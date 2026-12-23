# User-friendly check: Stock average price
Step 10. Checked on 2026-12-23 from the built page at 390px (screens/S1-page.png, S3-page.png, S16-page.png, S6-page.png) and by using the page in the scenario run.
result: PASS
- [x] U1 Opening the page with no edits shows a believable result: "Your average price is ₹266.67 a share." for 100 @ 250 and 200 @ 275, with Shares 300, Money spent ₹80,000, Value now ₹90,000 and +₹10,000 (+12.50%).
- [x] U2 Every field has a plain label and unit: "Shares" with "shares" under it, "Price per share", "Current price per share", "If you buy more: shares". Help text is one block on the purchases ("One row per purchase... Over 50 purchases? Type the older ones as one purchase.") and a line each on the other three fields. No jargon.
- [x] U3 Numbers use lakh/crore style (₹1,10,000; ₹1,00,00,000.00); share and price boxes use the decimal keypad at 16px.
- [x] U4 Wrong input shows a message and no result: no counted purchase shows "Type the shares and the price of at least one purchase." under the rows (screens/S6-page.png); a half-filled row is left out with a plain warning naming it (screens/S5-page.png); extreme values wrap inside the tiles (screens/S30-page.png).
- [x] U5 The headline is one sentence above the detail, with "Arithmetic only. This page does not tell you to buy or sell." under it.
- [x] U6 One change updates the result at once; there is no Calculate button.
- [x] U7 The table over time is by year and opens into months (shared table; test S28).
- [x] U8 Two purchase rows and one "+ Add another purchase" button, as people expect; each row's shares and price are visible and editable without tapping anything open. The answer comes right after the form and the phone bottom bar repeats the headline. With many purchases the form is long; this is recorded as a fact (S52), not a failure.
- [x] U9 Fields: 2 purchase columns plus current price and an optional buy-more pair, against Groww (purchases plus current price), Fermor and Fincover (purchases only, no current price on Fincover). The page is better on the edges: fractional shares and paise are kept (Groww rounds), a price of 0 counts as free shares (Groww treats it as blank), a half-filled row is reported instead of silently ignored.
