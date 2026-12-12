# Mutual Fund SIP (`sip`)

**Inputs:** monthly SIP, lump sum at start, expected return (% p.a. effective), annual step-up %, SIP duration (years), fund type (equity / debt).

**Formula:** monthly rate `i = (1+r)^(1/12) − 1`; contribution at the start of each month (step-up compounding yearly); `V_m = V_{m-1}·(1+i) + c_m`. Contributions stop after the SIP duration, the corpus keeps growing to the horizon, then is redeemed once.

**Pre-tax core, tax layer:** `cashflows`/`summary` are pre-tax; the `afterTax` layer applies the exit tax below.

**Exit tax:** equity — 12.5% LTCG above ₹1,25,000 (unchanged for Tax Year 2026-27); debt — gain at the workspace slab. Redemption is modelled as a single exit at the horizon (no staggered harvesting).

**Assumptions:** constant return (no volatility), no expense-ratio drag beyond the entered return, no exit load. Liquidity 3 days; risk high (equity) / low (debt).

**Verified against:** Groww SIP method (monthly rate `(1+r)^(1/12)−1`, annuity-due; ₹1,000×12 at 12% ≈ ₹12,766), and Budget 2024 s.112A (12.5%, ₹1.25 lakh). Sources are cited in `core/tax-constants.ts` and `sip.test.ts`.
