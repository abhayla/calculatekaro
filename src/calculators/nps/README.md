# NPS (`nps`)

Answers: "What will my NPS corpus be when I exit, how much can I take as a lump sum, and what monthly pension will the rest give?" Spec and its reviews: `docs/calc-evidence/nps/` (the spec there is the source of truth).

**Inputs:** monthly contribution, expected return (% p.a. effective, same every year), age now, exit age (60 to 85), subscriber type (private/any citizen or government), annuity rate (the visitor's assumption), share of corpus put into annuity (optional, advanced, blank = legal minimum), yearly increase in contribution (optional, advanced). The period shown is the Workspace horizon; this page opens at 30 years.

**Formula:** `i = (1+r)^(1/12) − 1`; contributions at the start of months 0..n−1 (`n = round(12 × (exit age − age now))`); `w(m) = (w(m−1) + c(m−1)) × (1+i)`; corpus `C = w(n)`. Legal minimum annuity `R(C)` (PFRDA Exits and Withdrawals Regulations as amended 12 Dec 2025): up to ₹8 lakh 0; ₹8 to 12 lakh `C − ₹6 lakh`; above 20% (private) or 40% (government). Annuity `A = min(C, max(R, share × C))`, lump sum `C − A`, pension `A × annuity rate / 12` from the month after exit.

**Tax (after-tax layer; the core result is pre-tax):** as we read the Income-tax Act 2025, Schedule II entry 6 and section 124, 60% of the corpus is exempt, so the lump sum is taxed on the part above 60% at the Workspace slab; the pension is taxed when received. This is our reading, not a settled ruling.

**Assumptions:** constant return, no charges beyond the return typed, the December 2025 small-corpus table applied to every subscriber, the annuity bought in the exit year, no surcharge or cess. Compare counts the annuity at its purchase price and the pension only as received; money is treated as locked until exit (liquidity = days to exit) and risk is one fixed "medium". Early exit, partial withdrawal, systematic withdrawal and joining after 60 are not modelled.

**Reference values:** hand-derived closed form, and the Kotak Neo and FundsIndia calculators (reproduced to the rupee under their nominal-rate convention), listed in `research.md`. This tool uses an effective yearly return like SIP and SWP, so it shows a lower corpus than those sites for the same typed rate; the difference is explained there.
