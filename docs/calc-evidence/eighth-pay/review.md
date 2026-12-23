# Independent review: 8th Pay Commission
Step 11. A fresh reviewer (a separate agent with no knowledge of how it was built) re-checked the numbers and the evidence files.
reviewer: fresh
open-findings: 0
result: PASS
verdict: PASS

## Side by side
Limit, stated plainly: the reviewer could only fetch page text. It could not drive any competitor calculator, so "their output" is what each page prints. The live runs of Ganak and Desi Salary in research.md were done by another session's real browser and are relayed here, not run by the reviewer. Our output was computed by running src/calculators/eighth-pay/index.ts and, independently, in Python with Decimal; both agree. Workspace start 2026-12-01, 10 years.
| Site | Inputs | Their output | Our output |
|---|---|---|---|
| https://testbook.com/news/8th-pay-commission-calculator/ | Basic 35,400, factor 1.83; second example basic 18,000, factor 1.83 | Printed examples: new basic ₹64,782 and ₹32,940 (plus HRA, gross, in-hand) | New basic ₹64,782 and ₹32,940, identical. Pay now ₹57,702 (DA 63%), extra ₹7,080 a month (12.27%), 24 months of arrears = ₹1,69,920. We stop at basic plus DA by design. |
| https://ganak.net/tax/8th-pay-commission-calculator/ | Basic 35,400, factor 1.92, DA 60% | Printed new basic ₹67,968 (relayed live run: same, +31.7% gross). No arrears figure. | New basic ₹67,968, identical. Pay now ₹56,640, extra ₹11,328 a month (20.0%), arrears ₹2,71,872. Their +32% includes HRA and TA changes; DA resets to 0 in both. |
| https://desisalary.com/tools/8th-pay-fitment-calculator/ | Basic 30,000 and 56,100, factor 2.28, DA 63% | Printed new basic ₹68,400 and ₹1,27,908 (relayed live run: DA charged at 63% of the new basic, and a display bug showing Rs 0) | New basic ₹68,400 and ₹1,27,908, identical. Extra ₹19,500 and ₹36,465 a month, arrears ₹4,68,000 and ₹8,75,160. We reset DA to 0 on the new pay (Desi Salary does not), so our extra is smaller. |

## Checked again
- Nine scenarios recomputed independently (default, S2, Ganak inputs, two Desi inputs, fitment below break-even, paid before applies-from, arrears after the horizon, paid before the start date); code and Python agree on extra, arrears months, arrears, payment month and money received. The default matches spec S63 (₹9,27,480 at start 2026-12-01; the app's own default start 2027-01-01 gives ₹9,34,560, as in the screenshots).
- Site checklist and U1 to U9 claims checked against view.tsx, index.ts, seo.json, README and the screenshots: nothing contradicts them. `npx vitest run src/calculators/eighth-pay`: 63 passed. The reviewer did not re-run the build, the mobile audit or the scenario run; those were run by the author (189/189, mobile ok at 360 and 390).
- Estimate wording, "Rates as of 23 Dec 2026", review-by 3 May 2027, fitment typed by the visitor, XIRR n/a in Compare: all present.

## Findings
No High or Medium findings.
1. Low. The dark answer bar appears over the Fitment field in full-page screenshots. It is the sticky phone bar caught in a full-page capture; it is the shared layout from PR 45, not changed here.
2. Low. The third table column header ("Total received so far") is cut at 390px inside its scroll wrapper, which the project rules allow.
3. Low (docs). Ganak's page prints ₹1,35,648 for factor 3.833; 35,400 × 3.833 = ₹1,35,688, which the live run showed. The printed figure is a typo on their side.
4. Low (docs). The spec assumes start 2026-12-01; the app default is 2027-01-01, so screenshots show ₹9,34,560 and tests show ₹9,27,480. Both are consistent.
5. Information. Arrears use today's DA, so they are likely slightly high; the page says so.
6. Information. The review-by caption switch uses the visitor's device date.
