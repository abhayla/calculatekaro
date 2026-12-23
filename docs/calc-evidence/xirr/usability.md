# User-friendly check: XIRR
Step 10. Checked 2026-12-23 on the 390px screenshots (screens/S1-page.png and the others).
result: PASS
- [x] U1 Opening the page with no edits shows a believable result: three example rows and "Your money grew 15.51% a year."
- [x] U2 Every field has a plain label and one-line help: "Money you put in and took out", "Worth now", "As on"; the only jargon is XIRR in the title, explained by the intro and the FAQ
- [x] U3 Amounts use lakh/crore style on the page; amount boxes open the decimal keypad; the date boxes are the phone date pickers
- [x] U4 Wrong input names the row ("Row 2: pick a date."); extreme inputs (one rupee to 10,000 crore, 1980 to 2100) show no NaN and no broken layout (scenarios S20, S21, S23)
- [x] U5 The headline answers the question in one sentence above the detail
- [x] U6 One change updates the result at once; no Calculate button; adding a row copies the last one a month later
- [x] U7 The money-by-year table groups by year and opens into months
- [x] U8 The answer shows in the bar at the bottom of the phone while the rows are typed, and under the form in the screenshot (screens/S1-page.png)
- [x] U9 Three fields against four to five on Kotak Neo, Dhan and 5paisa; the extra row detail is the point of the calculator (dated rows)
