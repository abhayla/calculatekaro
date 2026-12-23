# SWP (`swp`)

Answers: "I have this much, I take this much every month, how long does it last?" Spec and its reviews: `docs/calc-evidence/swp/` (the spec there is the source of truth).

**Inputs:** total investment, monthly withdrawal, expected return (% p.a. effective, same every year), increase withdrawal every year by (optional, advanced), fund type (equity / debt). The period is the Workspace horizon; this page opens at 20 years.

**Formula:** monthly rate `i = (1+r)^(1/12) − 1`. Withdrawals are taken at the start of each month (the first on the start date), then the balance grows: `B_next = (B − paid) × (1+i)`, `paid = min(W_m, B)`, `W_m = W × (1+g)^floor(m/12)`. A flat withdrawal of `B·i/(1+i)` leaves the balance unchanged. The balance left at the horizon is redeemed once (exit).

**Money lasts:** the same maths run past the horizon, up to 1,201 withdrawals; "more than 100 years" if the 1,201st is paid in full.

**Tax (after-tax layer; the core result is pre-tax):** only the gain inside a withdrawal is taxed. All units are bought on day 0, so oldest-first equals average cost and the gain share is `1 − 1/(1+i)^m`. Equity: 20% up to and including the 13th withdrawal (12 months held), then 12.5% on long-term gain above ₹1.25 lakh a financial year (April–March, used in date order; short-term gain never uses it). Debt: slab. Sources and read dates in `core/tax-constants.ts` and `docs/calc-evidence/swp/research.md`.

**Assumptions:** constant return, no expense ratio or exit load beyond the return typed, no surcharge or cess, no other equity gains or losses, 2026-27 rules for every date, all money invested on the start date at the amount typed. A single lump sum (no top-ups). Liquidity 3 days; risk high (equity) / low (debt).

**Reference values:** hand-derived closed form (annuity-due) and the worked examples of Groww, Finnovate, ClearTax and Motilal Oswal MF listed in `research.md`, with the differences explained there.
