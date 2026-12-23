# PPF (`ppf`)

Answers: "I put this much into PPF. What does it pay, and when?" Spec and its reviews: `docs/calc-evidence/ppf/` (the spec there is the source of truth).

**Inputs:** deposit each year (₹500 to ₹1.5 lakh), how you deposit (once a year in April, or every month: the yearly amount ÷ 12), account term (15, 20, 25, 30 or 35 years, i.e. extensions in 5-year blocks) and interest rate (default from `core/small-savings-constants.ts`, editable). Start date = account opening month (the Workspace start date).

**Model (PPF Scheme 2019):** the term runs from the end of the financial year of opening, so an April-to-December opening pays out 1 April of (opening year + 1 + term) and a January-to-March opening 1 April of (opening year + term). Interest per month is on the lowest balance between the 5th and month end (deposits assumed in by the 5th), added each 31 March. No rounding inside the maths. Exported pure helpers: `ppfRun(inputs, startDate)` and `headlineFor(inputs, startDate)`.

**Horizon:** a payout inside the horizon is the exit and the value is held as cash after it (warning when 12 or more months are left); a payout beyond the horizon is not cut short, the figures stop at the horizon and a warning says when PPF matures.

**Result:** deposits as negative cashflows, one exit "PPF payout", risk low, liquidity = days to the payout, after-tax equals pre-tax (interest and payout are tax-free; no deposit saving under the new regime).

**Rates:** `core/small-savings-constants.ts` holds the rate with source, quote and check date; shown on the page as "Rates as of". Shaped so Sukanya Samriddhi can add its own entry later.

**Reference values:** live Groww runs, printed Calxo and CalculatorLib examples and an independent hand model, in `docs/calc-evidence/ppf/research.md`.
