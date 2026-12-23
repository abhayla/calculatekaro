# No-cost EMI (`no-cost-emi`)

Answers: "I see no-cost EMI at checkout; what do I really pay compared with paying today?" The answer is one sentence: the extra rupees and the equivalent yearly rate. Spec and its reviews: `docs/calc-evidence/no-cost-emi/` (the spec there is the source of truth).

**Inputs:** price on the EMI plan (₹1 to 10 crore, the sum of the EMIs), months (2 to 60; a decimal is counted to the nearest whole month, half up, with a warning), discount for paying in full (₹, below the price), processing fee (₹, with GST below the cash price) and, under Advanced, the bank's interest rate (0 to 36% a year, default 15). The two cross-field rules are raised by `analyse` as an input error on the named field. The page opens on a 2-year horizon.

**Formula:** EMI = price ÷ months. The bank lends only the loan `L = EMI × (1 − (1+i)^−n) ÷ i` (i = rate ÷ 12), so the seller's discount `price − L` pays the interest. GST (18%, `core/gst-constants.ts`, with its sources and the day it was read) is charged on each month's interest and on the fee. Extra = discount given up + GST on interest + fee with GST. The equivalent yearly rate is the monthly rate (found by bisection) at which the cash price less the fee equals the payments, times 12.

**Result:** an amount owed, all cashflows negative: the fee with GST at month 0, then each month's EMI and GST on interest; a plan longer than the horizon is settled at the horizon as one "exit" row, with a warning. Timeline: the amount still to pay. No tax effect (GST paid is not deductible), risk low, liquidity 0 days; Compare shows XIRR as n/a.

**Reference values:** Razorpay's and ClearTax's worked examples, emicalculator.net's example and a plain-loop check in `docs/calc-evidence/no-cost-emi/research.md`. No seller, bank or platform is named on the page.
