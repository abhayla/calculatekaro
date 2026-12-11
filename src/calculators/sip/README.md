# Mutual Fund SIP (`sip`)

**Inputs:** monthly SIP, lump sum at start, expected return (% p.a. effective), annual step-up %, SIP duration (years), fund type (equity / debt).

**Formula:** monthly rate `i = (1+r)^(1/12) − 1`; contribution at the start of each month (step-up compounding yearly); `V_m = V_{m-1}·(1+i) + c_m`. Contributions stop after the SIP duration, the corpus keeps growing to the horizon, then is redeemed once.

**Exit tax:** equity — 12.5% LTCG above ₹1,25,000 (FY 2025-26); debt — gain at the workspace slab. Redemption is modelled as a single exit at the horizon (no staggered harvesting).

**Assumptions:** constant return (no volatility), no expense-ratio drag beyond the entered return, no exit load. Liquidity 3 days; risk high (equity) / low (debt).
