# 8th Pay Commission (`eighth-pay`)

Answers: "If the 8th Pay Commission gives this fitment factor, how much more will I get every month, and how much arrears?" An estimate: nothing is announced. Spec, research and reviews: `docs/calc-evidence/eighth-pay/` (the spec there is the source of truth).

**Inputs:** current basic pay, fitment factor (shown with the unit ×), DA you get now, the month the new pay starts being paid, and (advanced) the month the revised pay applies from. Horizon, start date and tax slab are the Workspace's.

**Formula:** pay now = basic × (1 + DA/100); new pay = basic × fitment factor (DA restarts at 0%); difference D rounded to paise; extra E = D when D is at least ₹0.50, otherwise 0 (a fall of ₹0.50 or more also shows a warning). Arrears months A = months from the "applies from" month to the month before the "paid from" month (day ignored, never below 0); arrears = E × A, paid once in the payment month. Extra pay is paid every month from the payment month to the horizon.

**Standard result:** nothing is invested, so XIRR is n/a in Compare and out of the winner highlight; money received, value at horizon and real value compare normally. Timeline = extra pay received so far. After-tax layer = each amount × (1 − slab). Risk medium, liquidity 0 days.

**Not modelled (said on the page):** HRA and allowances, later DA instalments and increments, pension contribution, income tax beyond the Workspace slab, section 89 relief on arrears, differences by service or pay level.

**Sources:** `constants.ts` (each fact with its URL and the day it was read, "Rates as of 23 Dec 2026", review by 3 May 2027). Reference values: the worked examples of Testbook, Ganak and Desi Salary in `research.md`; no competitor computes arrears, so those cases are hand-derived.
