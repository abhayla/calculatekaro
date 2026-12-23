# Independent review: No-cost EMI
Step 11. Reviewed 2026-12-23 by a fresh reviewer who had not seen the build (read the code, spec and evidence, ran the 40 tests, and recomputed figures with their own plain-loop script outside the repo).
reviewer: fresh
open-findings: 0
verdict: PASS

## Findings
No High or Medium finding: no wrong number, no way to get stuck, no place where the spec allows two behaviours. Low points, none needing a change:
- Months 1.5 is rejected by the minimum of 2 before rounding; the spec says the same (shared "must be at least 2" message).
- In the full-page 390px screenshot the sticky answer bar of the shared phone layout sits over the Discount field; it is a full-page-capture artifact of shared code, not this calculator. The chart's top axis label "₹1" also comes from shared chart code.
- spec.md lists S34 before S33 (order only); the spec's S15 "about ₹1,000" matches the code's half-up rounding of 999.50.
- Competitor figures are printed examples, not live runs: the three EMI sites were unreachable from the cloud (HTTP 403) and no browser was connected. The Razorpay, emicalculator.net and ClearTax figures are reproduced to the paisa; Toolisky, CardTrail and EaseMoney remain unconfirmed until a live run is recorded (owed before deploy, written in research.md and comparison.md).

## Side by side
Our figures come from the reviewer's own run of the code. The competitor figures are printed examples, not live runs.

| Page | What it shows | Our figure for the same input | Match |
|---|---|---|---|
| https://razorpay.com/docs/payment-gateway/affordability/no-cost-emi | 15,000 for 3 months at 15%: interest 367.33, charged 14,632.67, GST 66.12, total 15,066.12 | Interest 367.33, loan 14,632.67, GST 66.12, "about ₹66 more, 2.64% a year" | Yes |
| https://emicalculator.net/how-can-a-no-cost-emi-become-expensive/ | 25,000, 6 months, 13%, fee 199: interest 921.2, GST about 166, about 401 over cash, rate 5.52% | Interest 921.19, GST 165.81, extra 400.63, rate 5.53% | Yes; the rate differs by 0.01 because ours is the monthly rate times 12 |
| https://toolisky.com/tools/loans-emi/no-cost-emi-calculator | 40,000, 6 months, 2,000 off, fee 499: true cost 2,499, about 22.5%, GST left out | Extra 2,588.82 (GST on the fee added), rate 23.35% | Differs on purpose: the competitor ignores GST and approximates the rate |
| https://cleartax.in/s/gst-on-no-cost-emi | 30,000, 3 months, 15%: interest 734.66, GST 132.24 | Interest 734.66, GST 132.24 (test S7) | Yes |
