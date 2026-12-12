# Fixed Deposit (`fd`)

**Inputs:** deposit amount, rate (% p.a.), tenure (years), compounding (monthly/quarterly, cumulative only), payout (cumulative / monthly).

**Formula:** cumulative value = `P · (1 + r/n)^(n·t)` with n = 12 (monthly) or 4 (quarterly), accrued smoothly between periods for the timeline. Monthly payout = `P · r / 12` per month, principal returned at maturity.

**Assumptions:** core results are pre-tax; the `afterTax` layer taxes interest at the workspace slab (`taxSlabPct`); cumulative interest is taxed at maturity (deferral of annual-accrual tax is not modelled); TDS (10% above ₹50,000/yr, unchanged for Tax Year 2026-27) is shown as an advance, not an extra cost. Tenure shorter than the horizon → proceeds held as cash, not reinvested. Longer → valued as accrued at the horizon, no premature-withdrawal penalty. Liquidity 3 days, risk low.

**Verified against:** fincalculator.in published value ₹10L @ 7.1% quarterly 5y = ₹14,21,747 (P(1+r/4)^4n); TDS threshold from Budget 2025 (₹50,000 from 1-Apr-2025). Sources in `core/tax-constants.ts` and `fd.test.ts`.
