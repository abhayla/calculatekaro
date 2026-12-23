# Independent review: Home Loan Balance Transfer
Step 11. A different fresh reviewer, who has not seen the author's reasoning.
reviewer: fresh
open-findings: 0
result: PASS
verdict: PASS

## Side by side
The reviewer could not open the three sites (no browser tools, and the RBI page was blocked by the proxy). The rows below are the author's live runs of 2026-12-23 (research.md, run in Chrome on the real sites), checked by the reviewer against its own independent EMI maths: every figure in our column matched the reviewer's script to the paisa.
| Site | Inputs | Their output | Our output |
|---|---|---|---|
| https://sum.money/in/loan-balance-transfer-calculator/ | 50,00,000, 15 years, 9.5% to 8.5%, cost 25,000 | EMI 52,211 to 49,237, net saving 5,10,366, break-even 9 months | EMI ₹52,211 to ₹49,237, saves ₹5,10,366, back after 9 months |
| https://fincalculator.in/home-loan-balance-transfer-calculator | 50,00,000, 10 years left, new loan 20 years, 9.5% to 8.5% | net -26,75,105 yet "payback 2 months" | -₹26,75,025, "switching costs you more", no payback claimed |
| https://homeloans.hdfc.bank.in/home-loan-balance-transfer-calculator | 25,00,000, 20 years, 9.03% to 8.2%, no cost | EMI 22,541 to 21,223, saving 3,16,358 | EMI ₹22,541 to ₹21,223, saves ₹3,16,358 |

## Checked again
Own EMI script against switchPlan and headlines for defaults, 10y with a 20-year new loan, same rate, higher rate, cost above saving, 0.5 years left, and a shorter loan at the same rate: all matched. Headlines true, trap plain. Blank new years, horizon shorter than the loan and the Compare card behave per spec. Site checklist and usability pages were read; scenarios.json passes 126/126 (rerun by the author after merging the integration branch).

## Findings
High 0, Medium 0. Low: help and breakdown label wording differs slightly from the spec text (Compare only); rule 3 with a zero EMI change used different wording (fixed); the RBI "quote" was a summary (now labelled so); the shared Comparison block repeats the switch total (shared code, left alone). Not checked by the reviewer: the RBI page itself (blocked); the author read it on 2026-12-23.
