# User-friendly check: NPS
Step 10. Checked on 2026-12-23 from the built page at 390px (screens/S1-page.png, S16-page.png, S28-page.png) and by using the page in the scenario run.
result: PASS
- [x] U1 Opening the page with no edits shows a believable result: "At 60 you would have about ₹2.08Cr: about ₹1.66Cr as a lump sum and about ₹20,793 a month as pension." for ₹10,000 a month at 10% from age 30.
- [x] U2 Every field has a plain label, unit and one-line help ("Your age now: Between 18 and 59.", "Annuity rate: … 6 is only an illustration, not a quote."). No jargon: the annuity is explained in the page note and FAQ.
- [x] U3 Numbers use lakh/crore style (₹2.08Cr, ₹41.59L, ₹36,00,000); the number fields use the decimal keyboard (the phone audit checks 16px inputs and 44px taps).
- [x] U4 Wrong input shows a message and no result: blank or out-of-range fields show "must be a finite number" / "must be at most 59" under the field and no old result stays (S26); a zero contribution shows only "Enter a monthly contribution."; extreme input (₹10 crore a month at 50%, S17) wraps in the tiles with no NaN.
- [x] U5 The headline is one sentence above the detail and names the corpus, the lump sum and the monthly pension, with a plain line under it ("Same return every year, before tax. Rules as of 23 Dec 2026.").
- [x] U6 One change updates the result at once; there is no Calculate button.
- [x] U7 The table over time is by year and opens into months (shared YearMonthTable: You pay in, You receive, Value).
- [x] U8 The answer comes straight after the form: the headline sits right under the fields (screens/S1-page.png); the shared assumptions are below it, so no scrolling past the form twice. The share to put into the annuity and the yearly increase are tucked under Advanced.
- [x] U9 Fields: 6 visible (+2 under Advanced), against Groww 3, Kotak Neo 5 and FundsIndia 6 (research.md "Fields"); the extra ones are what the 2025 rules make necessary (subscriber type, annuity rate, exit age). Better than both: it applies the December 2025 exit rules (both still use 40%) and shows the lump sum, the pension and the tax, not only the corpus.
