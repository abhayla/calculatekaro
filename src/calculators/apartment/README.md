# Pre-leased apartment (`apartment`)

Under-construction flat, optionally with a builder rent guarantee. Pay by loan, builder instalments or all cash; exit by sale at the horizon or a builder buy-back. Design record: `docs/calc-4-apartment/DESIGN.md`.

**Inputs (all in `params.ts`, the form is generated from it):** base price, GST %, stamp duty + registration %, possession months, delay months, maintenance; pay mode (loan / instalments / cash) with down payment %, loan rate, tenure; **rent guarantee toggle (off by default)** with guaranteed rent, guarantee years, payout timing, "builder stops from month"; market rent, empty months a year, rent growth; price growth, selling cost, exit mode, buy-back month and price. Parking, legal and loan fees are assumed to be inside the price.

**Formulas**
- Loan = price × (1 − down%); bank pays the builder evenly until possession; pre-EMI = disbursed amount × rate / 12; EMI = `L·i·(1+i)^n / ((1+i)^n − 1)` from the month after possession (checked: ₹40L, 8.75%, 20 years = ₹35,348).
- Instalments: 10% + GST + stamp at booking, the other 90% equally over the possession months.
- Rent: guaranteed rent while the guarantee runs and the builder has not stopped; otherwise market rent × (12 − empty months)/12 after possession. Rent grows in yearly steps.
- Value: amount paid so far × (1 + growth)^(months/12). Sale proceeds = value × (1 − selling cost) − loan owed. Buy-back = the agreed price − loan owed; the cash is then held with no return.
- Monthly cashflow = rent received − (own money, pre-EMI, instalments, EMI, maintenance) − income tax (paid in March of each financial year); the sale/buy-back is a separate flow at the exit month.

**Tax (isolated in `tax.ts` + `tax-rules.ts`, new regime, slab from the Workspace + 4% cess, planning grade, not tax advice):** assured rent up to possession is taxed in full; later rent is let-out house property (30% standard deduction, loan interest after possession and one fifth of pre-possession interest for five years deducted; a loss is not usable and is reported); capital gains 12.5% + cess on sale proceeds minus total cost, no indexation. Per the owner decision the core `cashflows`/`summary` are pre-tax; the taxed version is `afterTax` (shown only when the Workspace's "Show tax impact" is on). The breakdown lists the tax amounts either way.

**Assumptions:** guarantee not assumed; risk `high`, liquidity 180 days; timeline = flat value − loan (pre-tax, before selling cost); possession after the horizon is valued at the amount paid and warned; one embedded loan (a separate Loan module needs contract v2 links, not built yet).

**Result view:** `view.tsx` (auto-discovered) shows the short answer, cash timeline, affordability against income (Advanced inputs `monthlyIncome`, `otherEmis`), the at-a-glance story, stress cases (`stress.ts`), a builder checklist and an expandable month-by-month table.
