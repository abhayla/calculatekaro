# Under-construction Home (`under-construction`)

What a flat bought before it is built really costs once loan interest is counted. Owner-approved design: mock-up v2, 2026-12-22 (decisions below). Engine `schedule.ts` (pure), form-to-engine mapping `plan-input.ts`, result `view.tsx`.

**Inputs:** flat price (the builder's price, GST included), upfront payment, stamp duty and registration, possession after N years, take a home loan (yes/no), rate, EMI years after possession, what you pay while it is built (pre-EMI / builder pays the interest / full EMI), and a checkbox "I have the builder's payment plan" that opens rows of stage, date and that stage's % of the price.

**How the money moves**
- Default plan: the upfront payment at booking, then the rest in equal slices at the start of every quarter of construction (₹1 Cr, ₹20 L upfront, 5 years: ₹20 L + 20 × ₹4 L). A custom plan replaces it: each row's % of the price is due in the row's calendar month. The running total is calculated beside the rows. Rows must have dates in order, none before booking or after possession, and add up to 100%; otherwise the form shows why and no result is drawn. Nothing is adjusted silently.
- The buyer's upfront money pays the builder first; the bank pays everything after it. The bank's money is never part of what the buyer pays the builder, and the upfront payment is never part of the loan.
- A payment due `t` months after booking is paid at the start of loan month `t + 1` and earns interest from that month (month 0 = the start date's month).
- **Pre-EMI:** while building, interest each month = loan paid out so far × rate / 12; no principal. After possession the EMI is the standard formula on the whole loan over the EMI years. **Builder pays:** the same interest, but it is left out of the buyer's cost and shown apart. **Full EMI:** each payout re-works the EMI over the months left to possession + EMI years, so principal is repaid from the first payout and the loan ends the same date. This end-date rule is our reading; [Kotak's explainer](https://www.kotak.bank.in/en/stories-in-focus/loans/home-loan/pre-emi-vs-full-emi.html) says only that full EMI starts from the first disbursement and that lenders differ.
- **Real cost** = price + stamp duty and registration + the interest the buyer pays. EMI principal repays the price, so it is never added again. Shown twice on purpose: at possession (interest paid so far) and when the loan ends (all interest). Stamp duty is a deliberate exception to the "one all-in price" rule (owner decision 2026-12-22): one amount, outside the builder's 100%, paid at booking from the buyer's pocket, never loan-funded.
- Without a loan every payment is from own money and the cost is the price (plus stamp duty).

**Dates in the result:** the year table labels a row by the month it covers (interest accrues over that month); its cash leaves at the end of that month, so a cashflow carries the next month's date. Your own payments to the builder carry the due month.

**StandardResult:** cashflows are everything the buyer pays (stamp duty, own payments to the builder, pre-EMI/EMI), negative; timeline = minus the price still owed (loan balance + builder payments not yet made); a purchase longer than the horizon is settled with an `exit` cashflow so cards end on the same date. No flat resale value is assumed (as in Home Loan), so XIRR is 0 and the comparison is about cost. New tax regime: no deduction for a home you live in, so `afterTax` equals the core.

**Left out on purpose:** rent paid while waiting, possession delay, GST/stamp-duty rules by state, processing fees, loan top-ups.

**Verified against:** ₹1 Cr, ₹20 L upfront, 8.5%, 5 years, 20-year EMI, zero stamp duty: pre-EMI ₹17.85 L (= 3 × ₹4 L × (1+…+20) × 8.5%/12), EMI ₹69,426 (₹43,391 per ₹50 L at 8.5% for 20 years, the standard bank formula, × 1.6), so ₹1.1785 Cr at possession and ₹2.0447 Cr when the loan ends. See `schedule.test.ts` and `under-construction.test.ts`. The sample builder plan in the tests (10%, 15%, 20%, then eleven 5% stages) uses made-up dates.
