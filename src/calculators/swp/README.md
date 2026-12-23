# SWP (`swp`)

**Inputs:** total investment, monthly withdrawal, expected return (% p.a. effective), yearly increase in withdrawal (advanced), fund type (equity / debt). The period is the Workspace horizon.

**Formula:** monthly rate `i = (1+r)^(1/12) − 1`; each month the balance grows by `i`, then the withdrawal is paid at month end: `B_m = B_{m-1}(1+i) − W_m`, `W_m = W·(1+g)^floor((m−1)/12)`. If `W_m` exceeds the balance, the balance is paid out, the money has run out, and the unpaid total is reported. Any balance left at the horizon is redeemed once (exit).

**Tax (after-tax layer; core is pre-tax):** only the gain inside a withdrawal is taxed. All units are bought on day 0, so FIFO equals average cost and the gain share of a withdrawal is `1 − 1/NAV_m` with `NAV_m = (1+i)^m`. Equity: 20% STCG up to month 12, then 12.5% LTCG above ₹1.25 lakh per financial year (April–March, by withdrawal date). Debt: slab. No TDS for residents. Sources: `core/tax-constants.ts`.

**Assumptions:** constant return, no expense ratio or exit load beyond the entered return, tax settled at withdrawal. A one-time investment only (no top-ups). Liquidity 3 days; risk high (equity) / low (debt).
