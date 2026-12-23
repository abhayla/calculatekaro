# CAGR (`cagr`)

Answers: "My money went from this to that in this long. What yearly growth rate is that?" Spec and its reviews: `docs/calc-evidence/cagr/` (the spec there is the source of truth).

**Inputs:** start value (₹1 to 100 crore), end value (₹0 to 1,000 crore), period in years (0.25 to 50, decimals as typed). Nothing else; no advanced fields. The page opens at a 5-year horizon.

**Formula:** `CAGR = (end ÷ start)^(1 ÷ years) − 1`. End 0 is −100%. Exported pure helper `cagrPct(inputs)`; the headline wording is `headlineFor(inputs)`; percent and rupee text is in `format.ts` (Indian grouping, 2 decimals, a true minus, never "−0.00%", a rate above 10,00,000% reads "more than 10,00,000%").

**Period and horizon:** the period is this calculator's own question; the Workspace horizon is how far Compare looks. M = months of the period (half up, at least 3). Period = horizon: start out at month 0, end value in at month M. Period shorter: end value in at M and held as cash to the horizon (warning). Period longer: the value on the same smooth line at the horizon is the exit (warning); the headline stays for the typed period.

**Result:** two cashflows (start out, end in as an exit), timeline start × (end ÷ start)^(m ÷ M) (a straight line to 0 when the end value is 0), summary XIRR set from the two flows exactly (the shared solver gives 0 beyond its range) and capped at 10,00,000, risk medium and liquidity 3 days (neutral placeholders; the asset is unknown), no tax (the after-tax layer equals the pre-tax one). Breakdown: growth a year (text, as the headline shows it), total growth, gain over the full period.

**Assumptions:** same growth every year, no money added or withdrawn in between, no tax, no inflation inside the headline. An annualised rate for a period under a year assumes the same growth goes on for a full year.

**Reference values:** live runs of Groww, 5paisa and Aditya Birla Capital on 2026-12-23 and the hand formula, in `docs/calc-evidence/cagr/research.md`.
