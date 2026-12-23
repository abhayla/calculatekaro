# User-friendly check: No-cost EMI
Step 10. Checked 2026-12-23 on the 390px screenshots (screens/S1-page.png and the others).
result: PASS
- [x] U1 Opening the page with no edits shows a believable result: "You pay about ₹1,616 more than paying ₹49,000 today, like borrowing at 11.29% a year."
- [x] U2 Every field has a plain label and one-line help in checkout words (price on the EMI plan, months, discount for paying in full, processing fee); no GST or tax term is asked; the only advanced field is the bank's rate
- [x] U3 Amounts use lakh/crore style; amount boxes open the decimal keypad; fields are 16px with 44px taps (shared phone audit passes)
- [x] U4 Wrong input shows a message under the field ("must be less than the price on the EMI plan"); extreme values (₹10 crore, 60 months, 36%) show no NaN and no broken layout (scenarios S15, S25, S35)
- [x] U5 The headline answers the question in one sentence above the detail, followed by what the extra is made of and the rate used
- [x] U6 One change updates the result at once; no Calculate button
- [x] U7 The paid-and-still-to-pay table groups by year and opens into months
- [x] U8 The answer shows in the bar at the bottom of the phone while typing, and under the form in screens/S1-page.png
- [x] U9 Four fields plus one advanced against four to six on the competitor tools; GST is worked out, not asked
