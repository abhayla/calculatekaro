# Pre-leased apartment (`apartment`)

Under-construction flat, optionally with a builder rent guarantee. Pay by loan, builder instalments or all cash; one exit price at the end of the horizon. Design record: `docs/calc-4-apartment/DESIGN.md`; rules: `docs/plug-and-play/SIMPLICITY.md`.

**Inputs (all in `params.ts`, the form is generated from it):** total price (all-in); possession after; maintenance; how you pay; loan amount, rate, tenure (loan only); guarantee tick; rent per month; rent starts (from booking / after possession) and guarantee years (guarantee only); rent increase per year; exit price; optional take-home pay (Advanced). Hidden stress-only fields: possession delay, rent after the guarantee (% of rent). The user's numbers are used as typed.

**Formulas**
- Loan as typed (capped at the price); own money at booking = price - loan. The bank pays the builder evenly until possession; pre-EMI = disbursed amount x rate / 12; EMI = `L*i*(1+i)^n / ((1+i)^n - 1)` from the month after possession (checked: Rs 40L, 8.75%, 20 years = Rs 35,348).
- Instalments: 10% at booking, the other 90% equally over the possession months.
- Rent: the typed rent, from month 1 or from possession when the guarantee is ticked (flat or growing yearly); without a guarantee it starts after possession. After the guarantee ends the same rent continues (scaled only by the hidden stress field).
- Exit: you receive the typed exit price at the end of the horizon, less the loan still owed. The value timeline rises from the amount paid to the exit price at one steady rate; the implied yearly growth is shown.
- Monthly cashflow = rent received - (own money, pre-EMI, instalments, EMI, maintenance) - income tax (only in the optional after-tax layer).

**Tax (isolated in `tax.ts` + `tax-rules.ts`, new regime, optional layer, planning grade):** unchanged; capital gains = 12.5% + cess on exit price minus total price.

**Assumptions:** guarantee not assumed; risk `high`, liquidity 180 days; one embedded loan.

**Result view:** `view.tsx` shows the short answer, the overlay chart of every calculator added, at a glance, stress cases (`stress.ts`, flat only), the builder checklist and a month-by-month table.
