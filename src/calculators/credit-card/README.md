# Credit Card (`credit-card`)

A liability module: what a revolving credit-card balance costs if you pay only the minimum due, against a fixed monthly payment. Design approved by the owner on 2026-12-12 (mock-up 6).

**Inputs:** outstanding amount, interest per month (%), how you pay (fixed amount / minimum only), fixed payment, minimum due %. Advanced: smallest minimum due (₹200), 18% GST on interest (on by default).

**Formula (each month, no new spends):** interest = balance × monthly rate; GST = interest × 18%. Minimum due = the month's interest and GST in full + minimum % of the balance, at least the floor, never more than what is owed. So the debt falls every month (RBI's 2022 card directions bar a minimum due that lets the debt grow, and SBI Card's rule from 15 July 2025 bills 100% of GST and finance charges plus 2% of the balance: business-standard.com, "SBI cardholders to pay more monthly: new rules for minimum amount due"). A fixed payment is never less than the minimum due. Without GST a fixed payment `P` clears a balance `B` in `n = −ln(1 − B·r/P) / ln(1 + r)` months. Yearly rate shown = monthly × 12 and effective `(1 + r)^12 − 1`, before GST.

**StandardResult:** payments are negative cashflows; the timeline is minus the balance. One card models one plan (`plan` select); add it twice to compare both. The breakdown of the fixed plan always shows the minimum-only yardstick and the saving. A balance still unpaid at the Workspace horizon is closed with an `exit` cashflow so every card settles on the same date. A payoff longer than 50 years stops there: the balance left stays in the timeline and the exit, and a warning says so. A fixed payment below the minimum due pays the minimum due in those months and raises a warning. No tax effect, so `afterTax` equals the core.

**Assumptions:** no new purchases, no late fee, no annual fee, payment made on the due date, interest on the whole balance from day one (no interest-free period once a balance is revolved). Default 3.5% a month is a common Indian card rate; cards range from about 2.5% to 3.75%. Default minimum share 5% (many banks); some large issuers use 2%, which roughly doubles the payoff time. The numbers differ from the illustrative mock-up because GST on interest is included by default.

**Verified against:** the annuity formula above (₹1L, 3.5%, ₹10,000 a month: 13 months without GST), `(1.035)^12 − 1 = 51.1%`, and a first month worked by hand with GST (interest ₹3,500, GST ₹630, minimum due ₹9,130, balance ₹95,000). See `credit-card.test.ts`.
