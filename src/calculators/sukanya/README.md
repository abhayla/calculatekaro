# Sukanya Samriddhi (`sukanya`)

Answers: "I put this much into my daughter's Sukanya account. What will she have, and at which age?" Spec and its reviews: `docs/calc-evidence/sukanya/` (the spec there is the source of truth).

**Inputs:** daughter's age at opening (0 to 9, a select; the scheme needs her under 10), deposit each year (₹250 to ₹1.5 lakh), how you deposit (once a year on the opening anniversary, or every month: the yearly amount ÷ 12) and interest rate (default from `core/small-savings-constants.ts`, entry `sukanya`, editable). Start date = account opening month (the Workspace start date).

**Model (Sukanya Samriddhi Account Rules 2019):** deposits for the first 15 years from opening (15 yearly or 180 monthly deposits); the account matures 21 years after opening and keeps earning interest after the deposits stop. Interest per month is on the lowest balance between the 5th and month end (deposits assumed in by the 5th), added each 31 March. No rounding inside the maths. Exported pure helpers: `ssyRun(inputs, startDate)` and `headlineFor(inputs, startDate)`. The age only changes the headline age (age + 21) and which month the "value when she is 18" is read at.

**Horizon:** like PPF: a payout inside the horizon is the exit and the value is held as cash after it (warning when 12 or more months are left); a payout beyond the horizon is not cut short, the figures stop at the horizon and a warning says when SSY matures. Default horizon 21 years.

**Result:** deposits as negative cashflows, one exit "SSY payout", risk low, liquidity = days to the payout (7,670), after-tax equals pre-tax (interest and payout are tax-free; no deposit saving under the new regime).

**Rates:** `core/small-savings-constants.ts` holds the rate with source, quote and check date (shared with PPF; this folder imports nothing from the PPF folder); shown on the page as "Rates as of".

**Reference values:** live Kotak Neo and Groww runs, BankBazaar's live default page and an independent hand model, in `docs/calc-evidence/sukanya/research.md`. Groww disagrees with the rest and is not followed (see "Differences" there).
