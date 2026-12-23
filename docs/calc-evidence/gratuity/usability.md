# User-friendly check: Gratuity
Step 10. Checked on 2026-12-23 from the built page at 390px (screens/S1-page.png).
result: PASS
- [x] U1 Opening the page with no edits shows a believable result: "You get ₹3,46,154 gratuity when you leave." for ₹60,000 basic + DA and 10 years of service; matches Groww, Kotak Neo and Business Today.
- [x] U2 Every field has a plain label, unit and one-line help (for example "7 years 8 months is 7.67", "0 if you are leaving now"); employer size says who is covered.
- [x] U3 Amounts use lakh/crore style (₹60,000 hint, ₹3,46,154 headline); inputs use decimal keyboards.
- [x] U4 Out-of-range or blank required input gives a field-named message and no result (tests S28, S29); extreme values never give NaN (S27, S43).
- [x] U5 The headline is one sentence above the detail; when not eligible it says what is missing ("need 5 years").
- [x] U6 One change updates the result at once; no Calculate button.
- [x] U7 The table over time is by year and opens into months (test S35).
- [x] U8 The answer comes straight after the form; on phones a bottom bar also shows it (shared layout).
- [x] U9 Fields: 4 visible and 3 advanced, against Groww 2, Kotak Neo 2, Business Today 3 (plus covered toggle). Extra against them: years still to work (needed to plan the exit), employer size (÷26 or ÷30, 2 of 3 sites ask it), and under Advanced the labour-code wage rule, fixed-term and a raise, which none of the three sites handle.
