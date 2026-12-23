# Emergency fund (`emergency-fund`)

Answers: "How much should I keep aside, how far along am I, and when will I get there at my monthly saving?" Spec and its reviews: `docs/calc-evidence/emergency-fund/` (the spec there is the source of truth).

**Inputs:** monthly spending (₹1 to 1 crore), months of cover (1 to 36, decimals allowed, the visitor's choice, no warning on it), already saved (₹0 to 100 crore), monthly saving (₹0 to 1 crore), and under Advanced the return on savings (0 to 20% a year, default 6). The page opens on a 2-year horizon.

**Formula:** needed = spending × months of cover. Monthly rate = (1 + return)^(1/12) − 1. The saving goes in at the start of each month while the fund is below the amount needed, then the balance earns the monthly rate: `B(m+1) = (B(m) + saving) × (1 + rate)`. The fund is complete at the first month `B(m)` reaches the needed amount (within ₹0.005); the search looks up to 600 months. This matches PGIM India's calculator to the rupee (research.md). Exported pure helpers: `monthsToReach(inputs)`, `headlineFor(inputs)`, `showsSavingNote(inputs)`, `notCompleteWarning(months)`; text formats in `format.ts`.

**Result:** cashflows: Already saved out at month 0, Monthly saving out each month until the fund is complete (never at or after the horizon), the balance in at the horizon as an exit. Timeline: the fund balance month by month. Interest is taxed at the Workspace slab on the exit (after-tax layer). Risk low, liquidity 1 day. Warning only when the fund is not complete within the horizon.

**Assumptions:** same return every year; nothing withdrawn; the target does not grow with inflation (the Workspace real value covers that). With nothing saved and nothing added the exit is 0 and Compare shows the XIRR rows as n/a.

**Reference values:** live runs of Fi Money, Finnovate and PGIM India on 2026-12-23 and the hand formula, in `docs/calc-evidence/emergency-fund/research.md`.
