# User-friendly check: PPF
Step 10. Checked on 2026-12-23 from the built page at 390px (scenario start date 1 January 2027) (screens/S1-page.png, S11-page.png, S22-page.png, S35-page.png) and by using the page in the scenario run.
result: PASS
- [x] U1 Opening the page with no edits shows a believable result: "Your PPF pays ₹44,97,837 on 1 April 2042, all tax-free." for ₹1,50,000 a year opened on the default start date of 23 December 2026 (₹24,00,000 deposited, interest ₹20,97,837; test S39). The scenario screenshots fix the start at 1 January 2027, so they show ₹44,95,353 on 1 April 2042 for the same inputs (screens/S1-page.png).
- [x] U2 Every field has a plain label and one-line help: "Deposit each year" (limit ₹1.5 lakh), "How you deposit" (Once a year / Every month), "Account term" (extension rule), "Interest rate" (% p.a., the government resets it each quarter). No jargon.
- [x] U3 Lakh/crore style everywhere (₹1.50L hint, ₹24,00,000); number fields use the decimal keyboard (phone audit: 16px, 44px).
- [x] U4 A wrong value shows its message and no result (screens/S11-page.png "must be at least 500"); the extreme case ₹1,50,000 at 15% for 35 years shows ₹17,49,74,630 with no NaN and no layout break (screens/S22-page.png).
- [x] U5 The headline is one sentence above the detail: what PPF pays, on which date, tax-free; two plain lines under it say how many deposits and how the 15 years are counted.
- [x] U6 One change updates the result at once; no Calculate button.
- [x] U7 The table over time is by year and opens into months (shared YearMonthTable; test S17).
- [x] U8 The headline sits right under the form (screens/S1-page.png), no scrolling past the form twice; the phone bottom bar repeats it.
- [x] U9 Fields: 4 against Groww 3, Calxo 3, CalculatorLib 3. The two extras (once a year or monthly, account term) each change the payout and are plain selects. Accepted known effect: any term of 20 years or more shows the "cannot normally be closed before it matures" note on the default 16-year horizon until the visitor sets Years to look ahead higher; the note says how many years to set.
