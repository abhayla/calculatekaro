# Spec: SWP (systematic withdrawal plan)
Step 2. Answers one question: "I have this much, I take this much every month, how long does it last and what is left?"

## Fields
The form is generated from the input schema. The period is the Workspace horizon (field "Horizon (years)" in the shared assumptions); this page opens at 20 years.

| Field | Unit | Default | Min | Max | Blank or zero | Shown when | Effect | Interactions |
|---|---|---|---|---|---|---|---|---|
| Total investment | ₹ | 50,00,000 | 0 | 100 crore | Blank is read as the default; 0 means nothing to withdraw: no withdrawals, result all zero, a note says "Enter an amount to invest" | always | Lump sum put in on the start date; everything else is measured against it | With 0, all other fields have no effect |
| Monthly withdrawal | ₹ | 30,000 | 0 | 10 crore | Blank is read as the default; 0 means no withdrawals: the money just grows and the balance at the horizon is shown | always | First withdrawal on the start date, then the same day every month | Rises by the yearly increase every 12 months; if it is more than the balance, the balance is paid out and the money has run out |
| Expected return | % p.a. | 10 | -50 | 50 | Blank is read as the default; 0 means no growth | always | Effective annual return, monthly rate (1+r)^(1/12)−1 | Gain in each withdrawal is what is taxed; at 0% or below no withdrawal has a gain, so no tax |
| Yearly increase in withdrawal | % | 0 | 0 | 50 | Blank or 0 means a flat withdrawal | under Advanced | Monthly withdrawal is multiplied by (1+g) after every 12 months | Makes the money run out sooner |
| Fund type | select | Equity fund | – | – | – | always | Equity: 20% on gain in units held 12 months or less, 12.5% above ₹1.25 lakh a financial year after that. Debt: gain at the Workspace slab | The slab is read from the Workspace tax slab; tax only appears in the optional after-tax view, like the other calculators |
| Horizon (shared) | years | 20 on this page | 1 | 40 | – | shared assumptions | Number of months simulated | Longer than the money lasts: balance is 0 and the later months pay nothing |

## Formula
i = (1+r)^(1/12) − 1. For month m = 0, 1, … , H−1 (H = horizon in months): the withdrawal W_m = W × (1+g)^floor(m/12) is taken at the start of the month, then the balance grows by i.
 B_after = B − min(W_m, B); B_next = B_after × (1+i).
At month H the balance left is redeemed once.
Run-out: the first month in which W_m is more than the balance is the run-out month. In that month the whole balance is paid; later months pay nothing. "Money lasts" = number of full months paid before that month, shown as years and months.
Tax on a withdrawal of amount A in month m: all units were bought on the start date, so the oldest units (FIFO) are all the same units and the gain share is 1 − 1/(1+i)^m. Gain = A × that share. Equity: month 12 or earlier at 20%; later at 12.5% on the gain left after the ₹1.25 lakh exemption for that financial year (April to March, by withdrawal date; the exemption is shared by all withdrawals in that year). Debt: gain × slab. The balance redeemed at the horizon is taxed the same way.

## Cashflows and timeline
- Cashflows (pre-tax, dated monthly): −investment at month 0; +withdrawal at each month it is paid (month 0 to H−1); +balance left at month H, marked as exit. After-tax layer: the same with tax taken out of each withdrawal and the exit.
- Timeline: month 0 to H, the balance at the start of the month before that month's withdrawal; at H the balance after the last growth.
- Summary: total invested = the investment; money received = withdrawals plus the balance left; final value = balance at H. Return metrics (XIRR, gain) follow the standard result.
- Breakdown: money lasts; total withdrawn (pre-tax); balance left at the horizon; tax on the gain in withdrawals (with the rule in the note).
- Warning: when the money runs out, "The money runs out in month N (X yr Y mo). The rest of the planned withdrawals, ₹Z, is not paid."
- Headline sentence above the detail: "Your money lasts beyond 20 years and ₹X is left" or "Your money lasts X years Y months".

## Year by month table
From the shared year-by-month component, no table of our own. Columns: Withdrawn in the year (flow, summed), Balance at year end (balance, year-end value). Year rows open into at most 12 month rows.

## Out of scope
Quarterly, half-yearly or yearly withdrawals; a delay before the first withdrawal; extra investments after the start; market ups and downs (constant return only); expense ratio and exit load beyond the return typed; surcharge and cess; senior-citizen or other slab differences (the Workspace slab is used); hybrid-fund tax; withdrawals from several funds.

## Scenarios
- S1: Default inputs: ₹50,00,000, ₹30,000, 10%, flat, equity, 20 years. Balance left is positive; headline says it lasts beyond 20 years.
- S2: Withdrawal equals B·i/(1+i) where B is the investment and i the monthly rate (the exact amount that leaves the balance unchanged with start-of-month timing): the balance stays at B for every month.
- S3: Withdrawal is more than the balance can fund (₹10,00,000, ₹50,000, 6%): run-out month named, last month pays the remainder, later months pay 0, final balance 0, no exit cashflow, warning shown.
- S4: Withdrawal 0: no withdrawal cashflows, balance grows to P(1+r)^(H/12), headline "lasts beyond the horizon".
- S5: Investment 0: result all zero, note shown, no error, no NaN.
- S6: Return 0%: balance falls by exactly W each month; tax 0.
- S7: Negative return (−10%): balance falls faster; no tax; money runs out sooner than S6.
- S8: Return at the maximum (50%) and minimum (−50%): finite numbers, no NaN.
- S9: Yearly increase 10%: withdrawal is W for months 0 to 11, 1.1W for 12 to 23, 1.21W for 24 to 35.
- S10: Yearly increase at the maximum (50%) over 40 years: finite, runs out early with the warning.
- S11: Yearly increase blank or 0: same as flat (S1).
- S12: Equity, withdrawal in months 0 to 12: all gain taxed at 20%.
- S13: Equity, withdrawals after month 12 with gain under ₹1.25 lakh in a financial year: no tax.
- S14: Equity, gain above ₹1.25 lakh in a financial year: only the excess taxed at 12.5%; the exemption resets on 1 April.
- S15: Equity, start date 1 April versus 1 October: the exemption is applied by financial year, so the split of tax across years differs, the total gain is the same.
- S16: Debt fund: every withdrawal's gain at the slab, from month 1; slab 0% gives no tax.
- S17: Balance redeemed at the horizon is taxed as in S12 to S16 (a horizon of 6 months is short-term).
- S18: Horizon 1 year (12 months): 12 withdrawals, exit at month 12.
- S19: Horizon 40 years (maximum): finite, 480 rows, table by year.
- S20: Investment at the maximum (100 crore) and withdrawal at the maximum (10 crore): finite numbers, the run-out warning on the first or second month.
- S21: Blank investment, blank withdrawal, blank return: read as defaults (S1).
- S22: Two SWP cards in one Workspace with different inputs (add twice), both shown in Compare with distinct colours.
- S23: SWP next to an FD with monthly payout at the same interest rate: both in Compare with FD (2 to 5 cards); the cashflow rows line up by month; the winner-by-risk shows FD.
- S24: Share link: save the Workspace with an SWP card and reopen it; inputs are restored.
- S25: Money runs out exactly at the last month of the horizon (balance equals the last withdrawal): no warning, balance 0.
