# Research: No-cost EMI, what it really costs
Step 1 of docs/roadmap/LOOP.md. Wave 3, rank 16 (the last of the 13). A visitor at a phone shop or an online checkout sees "No-cost EMI" and wants to know: what do I really pay, compared with paying today?

## Sources
| Site | URL | Opened on | Live run or printed example |
|---|---|---|---|
| 1. Toolisky, No-cost EMI calculator | https://toolisky.com/tools/loans-emi/no-cost-emi-calculator | 2026-12-23 | printed example (page text read; the calculator is JavaScript and was not run, see "Live runs") |
| 2. CardTrail, No Cost EMI Hidden Charges Calculator | https://cardtrail.in/tools/emi-cost/ | 2026-12-23 | printed formulas and examples only (same reason) |
| 3. EaseMoney, No cost EMI calculator | https://easemoney.in/no-cost-emi-calculator/ | 2026-12-23 | printed example (same reason) |
| Worked examples, not calculators: emicalculator.net, Razorpay docs, Zerodha Varsity, ClearTax | https://emicalculator.net/how-can-a-no-cost-emi-become-expensive/ , https://razorpay.com/docs/payment-gateway/affordability/no-cost-emi , https://zerodhavarsity.substack.com/p/the-actual-cost-of-no-cost-emi , https://cleartax.in/s/gst-on-no-cost-emi | 2026-12-23 | printed examples, used as reference cases |

How the numbers were obtained: the three calculators are JavaScript pages. This session had no browser connected, so only the page text was read. Every competitor figure below is therefore a printed example or a printed formula, never a live run; the inputs to run live are in "Live runs" and have been handed to the quality-checks thread. A printed example can be out of date (the SWP pilot found one), so the final reviewer must treat these as unconfirmed until a live run is recorded.

## Fields
What each calculator asks, and what we keep.
| Field | Toolisky | CardTrail | EaseMoney | Ours |
|---|---|---|---|---|
| Product price | "Product price (MRP)" | "Purchase price" (presets 10K to 1.5L+) | "Product Price" (default ₹50,000) | KEEP: "Price on the EMI plan" |
| Months | EMI tenure | Tenure (3, 6, 9, 12, 18, 24 buttons) | EMI Duration (default 12) | KEEP: "Months" |
| Discount for paying in full | "Cash discount (%)" | none | none | KEEP, in rupees: "Discount for paying in full" (the checkout shows rupees off; see spec) |
| Processing fee | "Processing fee (one-time)", GST not added | "Processing fee (₹)", 18% GST added automatically | none (text only) | KEEP: "Processing fee" , 18% GST added by us |
| Bank interest rate | none | "Interest rate (% p.a.)" hint "0% for no-cost EMI, 12-18% for bank EMI" | "Regular Interest Rate" default 14% | KEEP, in Advanced: "Bank's interest rate", because GST is charged on the interest part and the interest part depends on the rate |
| Category, platform | none | Category (no effect) and Platform (auto-fills "typical fees") | none | DROP: no effect on the number; a platform list would name sellers and banks |
| Down payment | none | none | "Down Payment" default ₹0 | DROP: a no-cost EMI at checkout has none; it would split one price into two fields |
| GST | not calculated; page says it may apply to the fee | 18% on the fee only | page text: 18% on interest every month and on fee; not in the calculator | KEEP, not asked: derived from the rule in "Rules and rates" |

Outputs: Toolisky shows cash price, total EMI outgo, true hidden cost and an approximate effective yearly rate. CardTrail shows "You pay extra", EMI per month, total interest, total you pay and an EMI schedule. EaseMoney shows the no-cost EMI, the regular EMI, "interest saved" and a "24% saved" bar, which answers a different question (how much the seller discount saves against a normal loan) and does not say what the visitor really pays. Ours shows the one-sentence answer (extra rupees and the equivalent yearly rate), then the pieces and the year table.

Field count: Toolisky 4, CardTrail 6 (two are context only), EaseMoney 4. Ours 5 (price, months, discount, fee, and the bank rate under Advanced). The brief says to ask only what the checkout page shows; the bank rate is shown at checkout next to the plan (Amazon, Flipkart and bank pages print it), and it is the only way to find the interest part GST is charged on, so it is kept, defaulted to 15%, and sits under Advanced.

## Sample inputs and outputs
All printed examples from the pages listed above (not live runs). "Ours" is filled in `review.md` and the tests.
| Id | Inputs | Printed output | Source |
|---|---|---|---|
| A | price ₹25,000, 6 months, bank rate 13%, fee ₹199, no discount | discount that cancels the interest ₹921.2 (loan ₹24,078); GST on interest about ₹166 (total ₹25,166); fee with GST ₹235, total ₹25,401, about ₹401 over cash; yearly rate "5.52%" | https://emicalculator.net/how-can-a-no-cost-emi-become-expensive/ |
| B | price ₹15,000, 3 months, 15%, no fee, no discount | interest ₹367.33; amount charged to card ₹14,632.67; GST on interest ₹32.92 + ₹22.09 + ₹11.11 = ₹66.12; total paid ₹15,066.12 | https://razorpay.com/docs/payment-gateway/affordability/no-cost-emi |
| C | price ₹40,000, 6 months, paying in full gets 5% off (₹2,000), fee ₹499 | forgone discount ₹2,000; cash price ₹38,000; total via EMI ₹40,499; true cost ₹2,499; "effective APR about 22.5%"; GST excluded by the page | https://toolisky.com/tools/loans-emi/no-cost-emi-calculator |
| D (extra) | price ₹30,000, 3 months, 15% | interest ₹734.66, GST ₹132.24 (monthly: 65.85, 44.17, 22.22) | https://cleartax.in/s/gst-on-no-cost-emi |
| E (extra) | price ₹42,000, 6 months, 13%, fee ₹299 | page says interest ₹1,518, GST ₹273, fee with GST ₹353, real cost ₹42,626 | https://toolisky.com/blog/no-cost-emi-calculator |
| F (extra, not used as a reference) | price ₹1,28,000, 12 months, ₹8,000 off, fee ₹100 + GST | page says the bank splits ₹1.2 lakh into ₹1 lakh principal and ₹20,000 interest, GST on interest ₹3,600, fee ₹118, discount really worth ₹4,282 | https://zerodhavarsity.substack.com/p/the-actual-cost-of-no-cost-emi |

Hand checks of A, B and D with the plain reducing-balance formula (EMI = price ÷ months; loan = EMI × (1 − (1+i)^−n) ÷ i, i = rate ÷ 12; interest part = price − loan; GST 18% on each month's interest) match the printed figures to the paisa for B (₹367.33, ₹66.12) and D (₹734.66, ₹132.24), and to within a rupee for A (₹921.19 against ₹921.2; GST ₹165.81 against "about ₹166"). The yearly rate for A is 5.53% as a nominal rate (monthly rate × 12) against the page's 5.52%.

## Rules and rates
- **GST on the interest part and on the processing fee: 18%.** Legal basis: services by way of loans where the only consideration is interest are exempt (Notification 12/2017-Central Tax (Rate), entry 27(a)) but "interest in credit card services" is excluded from that exemption, as Circular No. 218/12/2024-GST of 26 June 2024, paragraph 2, says (https://gstcouncil.gov.in/sites/default/files/2024-09/circular-no-218-12-2024.pdf, read 2026-12-23). A processing fee is consideration for a taxable service (same circular, paragraph 8). The rate: heading 9971 "Financial and related services", residual entry, CGST 9% plus SGST 9% = 18%, Notification 11/2017-Central Tax (Rate) of 28 June 2017 (https://gstcouncil.gov.in/sites/default/files/2024-02/11-rate_notification-cgst-01.04.2019.pdf, the consolidated copy amended to 1 April 2019, read 2026-12-23; the copy says it has no legal force, the Gazette does). Banks and explainers apply 18% to the EMI interest and to the fee: Razorpay ("the customer will be charged the GST on interest by the bank", https://razorpay.com/docs/payment-gateway/affordability/no-cost-emi), BankBazaar (page updated 4 Jun 2026, https://www.bankbazaar.com/credit-card/gst-on-credit-card-emi.html), Axis Bank's charges sheet ("GST will be applicable on interest amount, processing fee & foreclosure charges", rate not printed, https://www.axis.bank.in/docs/default-source/default-document-library/charges-applicable-on-credit-card-emi-transactions.pdf). Not confirmed from a source: whether every issuer and every non-card EMI product (cardless EMI, NBFC finance) charges GST on the interest part; the page therefore says "as banks charge on credit-card EMIs" and lets the visitor set the bank rate to 0 to remove it.
- **How "no-cost" works:** the bank still charges interest; the seller gives a discount equal to that interest, so the EMIs add up to the full price while the bank lends less (Razorpay: ₹15,000 price, ₹14,632.67 charged to the card). The customer then pays GST on the interest and any fee. The cost the visitor can avoid is the cash discount given up (Toolisky: "forgone discount").
- No rate or limit in the calculator changes by date except the GST rate; it sits once in a constants file with its source and the day it was read, so the 90-day recheck applies.

## Search titles
Titles of pages that rank for "no cost emi calculator": "no cost emi calculator" (https://toolisky.com/tools/loans-emi/no-cost-emi-calculator), "No Cost EMI Hidden Charges Calculator" (https://cardtrail.in/tools/emi-cost/), "no cost emi calculator" (https://easemoney.in/no-cost-emi-calculator/). Our title: "No-Cost EMI Calculator India: What It Really Costs You".

## Differences
- **Toolisky leaves GST out and approximates the yearly rate** ("flat rate × 2 × tenure ÷ (tenure + 1)"); we add GST and solve the rate exactly from the payments. Sample C therefore differs on purpose: the page's ₹2,499 true cost is ₹2,000 + ₹499; ours is ₹2,000 + ₹499 + 18% on the fee, and with the bank rate at 0 there is no GST on interest. Who is right: the exact rate is the internal rate of the payments; the page itself says GST may apply to the fee.
- **Toolisky takes the cash discount as a percent; we take rupees.** The checkout shows "₹X off on full payment"; converting is the visitor's job otherwise.
- **The ₹42,000 example on toolisky.com/blog** puts the loan at ₹42,000 and gets interest ₹1,518; the standard no-cost method (EMI = price ÷ months, loan = what that EMI repays at the bank rate) gives ₹1,547.59 and GST ₹278.57, not ₹273. We follow the method of Razorpay and emicalculator.net, which our hand checks match to the paisa.
- **Zerodha Varsity (sample F)** fixes the interest at ₹20,000 as a figure the seller chose; ours derives the interest from the bank rate, so F is not a reference case.
- **EaseMoney** shows two different discounts for its own example (₹3,872 in the text, ₹4,740 in the widget) and a regular EMI that does not match its stated formula; not used.
- **CardTrail** adds GST on the fee only, not on the interest.

## Live runs
Not run. No browser was connected to this session, and the quality-checks thread reported (2026-12-23) that Abhay's Chrome extension was offline and that toolisky.com, cardtrail.in and easemoney.in are blocked from the cloud (HTTP 403). So for inputs A, B and C the three calculators are marked **not run**; every competitor figure above is a printed example, and our checks rest on hand arithmetic (reference cases B and D match the printed figures to the paisa). A live run of A, B and C on the three sites is still owed before deploy: it needs Chrome reconnected on the computer or the three hosts allowed.
