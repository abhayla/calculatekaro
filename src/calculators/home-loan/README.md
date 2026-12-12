# Home Loan (`home-loan`)

A liability module: EMI, yearly and one-time prepayments, and one rate change. Design approved by the owner on 2026-12-12 (mock-up 4, `docs/plug-and-play/MIGRATION.md`).

**Inputs:** loan amount, rate (% p.a.), tenure (years), extra prepayment each year, what a prepayment reduces (tenure or EMI). Advanced: one-time prepayment and when, rate change (after N years, new rate; 0 years = never).

**Formula:** `EMI = P·r·(1+r)^n / ((1+r)^n − 1)`, `r` = yearly rate / 12, monthly reducing balance (interest = opening balance × `r`). The first EMI is one month after disbursal. A yearly prepayment is paid with the 12th, 24th, ... EMI; it is never more than the balance.

- **Tenure mode (default):** the EMI stays, the loan ends sooner. After a rate change the EMI also stays and the tenure moves; if the old EMI could not clear the loan within 40 years of the start, the EMI is raised just enough to finish at 40 years and a warning is shown. The prepaid loan and its no-prepayment yardstick are held to the same raised EMI (`summarizeLoan`), so prepaying never shows a loss.
- **EMI mode:** the end date stays; after each prepayment or rate change the EMI is recalculated on the balance over the remaining months.

**StandardResult:** EMIs and prepayments are negative cashflows; the timeline is minus the outstanding balance (rises to 0). No disbursal inflow is recorded (the money goes to the seller), so `totalInvested` = everything paid (principal + interest), `totalGain` is minus that and XIRR is 0; the cost of borrowing is the interest shown in the breakdown. If the loan outlives the Workspace horizon, the balance is closed with an `exit` cashflow at the horizon so every card settles on the same date; the breakdown ("interest saved", "cleared in") always covers the whole loan. "Interest without prepayment" is the same loan with both prepayments removed and the rate change kept.

**Tax:** new regime only (owner decision 2026-12-11). The interest and principal deductions for a home you live in exist only in the old regime (Income Tax Department, new tax regime FAQs: interest on a housing loan for a self-occupied property is not allowed), so the `afterTax` layer equals the core. A let-out home is out of scope.

**Assumptions:** monthly rests, no processing fee, no prepayment penalty (floating-rate home loans to individuals carry none under RBI rules), EMI not rounded to the rupee. Liquidity 0 days, risk low.

**Verified against:** emicalculator.net default example (₹50L, 9%, 20 years: EMI ₹44,986, total interest ₹57,96,711) and the standard bank EMI formula (₹50L, 8.5%, 20 years: ₹43,391; ₹10L, 10%, 10 years: ₹13,215). See `home-loan.test.ts`.
