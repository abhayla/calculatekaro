# Calculator 1 — Car: Loan vs Full-Payment (Person vs Company)

Design record (SSOT). Updated 2026-06-17. India context, FY2025-26.

## Scenarios (4, side-by-side, all data visible)
1. Person · full cash   2. Person · loan   3. Company · full cash   4. Company · loan

## Domain research — same vs different (sourced: ClearTax, BankBazaar, Taxmann, IT Act)
SAME across buyer types (→ shared inputs): ex-showroom price, GST+cess, road tax,
registration, insurance; car-loan interest rate (credit-based, not entity-based);
GST ITC blocked for both (Sec 17(5)).
DIFFERENT (→ computed, company business-use only):
- Depreciation 15% WDV (Sec 32; half-year if used <180 days) → tax shield. Company, cash AND loan.
- Loan interest 100% deductible (Sec 37) → tax shield. Company, loan only.
- Individual (personal use): zero depreciation, zero interest deduction.

## Input model (decided)
Shared: car price · ONE interest rate · tenure (months) · loan amount (down-payment = price − loan).
Editable assumptions: corporate tax rate (default 25.17%, 115BAA) · depreciation 15% WDV + half-year
toggle · opportunity-cost / investment-return rate on cash (loan-vs-cash crux, on by default).

## Computed outputs (per scenario)
EMI (reducing-balance), total interest, depreciation tax saved (company), interest tax saved
(company loan), opportunity cost of cash deployed, and NET effective cost. Lowest net cost = winner.

## Open (product/UI) — being gathered one question at a time
- Results presentation format (table / cards / + charts) — IN PROGRESS
- mobile/responsive, visual style, live-calc vs button, scale/hosting — pending
