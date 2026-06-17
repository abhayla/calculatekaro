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

## UI/UX decisions (gathered one question at a time)
- Presentation: COMBINATION — comparison table (line-by-line, 4 cols, winner highlight) + per-scenario cards + charts (net-cost bar).
- Device: responsive, desktop-optimized, fully mobile-usable (4 cols reflow to stacked cards on mobile).
- Layout: left input panel; editable assumptions in a collapsible section below; results fill main area; stacks on mobile.
- Recalc: live, debounced (~200ms) as inputs/assumptions change; numeric fields (precise entry).
- Visual style: BOLD & COLORFUL, light/white theme. **G1 APPROVED 2026-06-17: Combo B (Light Dashboard)** — KPI tiles + 4 scenario cards on top; donut (winner composition) + grouped bars (net cost) + multi-color stacked bars (what drives each); breakdown table at bottom. Visual contract = docs/calc-1-car/options/comboB.html.

## Open (product) — being gathered next
- Scale / audience (public vs private, traffic), accounts/persistence — IN PROGRESS
- Hosting/domain (Hostinger VPS) — at deploy time
