# Gratuity (`gratuity`)

Answers: "How much gratuity do I get when I leave this job?" Spec and its reviews: `docs/calc-evidence/gratuity/` (the spec there is the source of truth). Rules and their sources: `rules.ts`.

**Inputs:** monthly basic + DA, years of service so far, years still to work, employer size (10 or more = covered by the Act, fewer = not covered). Advanced: total monthly pay (optional, for the labour-code wage rule), fixed-term contract, yearly raise (optional). The period is the Workspace horizon ("Years to look ahead"); this page opens at 10 years.

**Formula:** wages `w = max(basic + DA, 50% of total pay) × (1 + raise)^floor(m/12)`; gratuity `= w × 15 ÷ 26 × years counted` (÷30 when not covered), at most ₹20 lakh. Covered employers count a part year of more than 6 months as a full year; others count completed years. Paid only after 5 years of service (1 year on a fixed-term contract), otherwise 0.

**Nothing invested:** the result has no outflow, so return shows "n/a" and is never highlighted; money received, net gain, value over time and real value still compare.

**Tax (after-tax layer; the core result is pre-tax):** the part above the exemption (basic + DA based, up to ₹20 lakh) is taxed at the Workspace slab; no surcharge or cess.

**Not covered:** government employees (pension rules), gratuity on death or disablement, and the ₹20 lakh tax-free limit already used with earlier employers.

**Reference values:** Groww, Kotak Neo and Business Today live runs on 23 Dec 2026 plus hand-derived figures, in `docs/calc-evidence/gratuity/research.md`.
