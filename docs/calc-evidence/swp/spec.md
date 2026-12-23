# Spec: SWP (systematic withdrawal plan)
Step 2. Answers one question: "I have this much, I take this much every month, how long does it last and what is left?"

## Fields
The form is generated from the input schema. The period is the Workspace horizon ("Horizon (years)" in the shared assumptions, 1 to 40 whole years, this page opens at 20). The start date is the Workspace start date (shared assumptions, default today). The headline never depends on the horizon (see Formula, "Money lasts"), so the user does not have to find the horizon box to learn how long the money lasts.

Typed values: a required field left blank, not a number, or outside its Min/Max shows an inline message that says what to enter (existing schema validation) and the result stays as it was until it is valid. Nothing is clamped silently and a blank is not replaced by the default (the user's numbers as typed). Min and Max are input sanity limits that stop overflow; they are not a limit on the number of fields. Decimals are allowed in every field; negatives only where Min is negative (Expected return).

| Field | Unit | Default | Min | Max | Blank or zero | Shown when | Effect | Interactions |
|---|---|---|---|---|---|---|---|---|
| Total investment | ₹ | 50,00,000 | 0 | 100 crore | Blank: message. 0: nothing invested, so no withdrawals and no run-out; all results 0 and a line says "Enter an amount to invest" | always | Lump sum put in on the start date | With 0 every other field has no effect (this rule wins over run-out) |
| Monthly withdrawal | ₹ | 30,000 | 0 | 10 crore | Blank: message. 0: no withdrawals; the money only grows | always | First withdrawal on the start date, then every month | Rises by the yearly increase every 12 months; if it is more than the balance, the balance is paid out and the money has run out |
| Expected return | % p.a. | 10 | -50 | 50 | Blank: message. 0: no growth | always | Effective annual return, monthly rate (1+r)^(1/12)−1 | A gain share of 0 or less means no tax |
| Increase withdrawal every year by | % | 0 | 0 | 50 | Blank: message. 0: flat withdrawal | under Advanced | Monthly withdrawal is multiplied by (1+g) after every 12 months | Makes the money run out sooner |
| Fund type | select | Equity fund | – | – | – | always | Chooses the tax rule applied to the gain in each withdrawal. The "Tax on the gain in withdrawals" line is always shown, so the choice visibly changes a number even with the after-tax view off | Debt uses the Workspace tax slab; the after-tax view (Workspace "Show tax impact") deducts the same tax from the cashflows |
| Horizon (shared) | years | 20 on this page | 1 | 40 | – | shared assumptions | Number of months simulated for cashflows, timeline and table | Does not change "Money lasts" |

## Formula
i = (1+r)^(1/12) − 1. For month m = 0, 1, … (month 0 is the start date): the withdrawal W_m = W × (1+g)^floor(m/12) is taken at the start of the month, then the balance grows by i.
 paid = min(W_m, B); B_next = (B − paid) × (1+i).
Run-out: the first month m in which W_m is more than the balance B (more by more than ₹0.005) is the run-out month. In that month the whole balance is paid; later months pay nothing. A withdrawal that exactly equals the balance is paid in full and the next month is the run-out month.
Money lasts: the number of full withdrawals paid before the run-out month, shown as years and months. It is found by running the same maths past the horizon, up to 100 years (1,200 months); if the balance is still positive then, it reads "more than 100 years". Cashflows, timeline and table stop at the horizon.
At the horizon month H the balance left is redeemed once (exit).
Tax on a withdrawal of amount A in month m: all units were bought on the start date, so the oldest units (FIFO) are all the same units and the gain share is 1 − 1/(1+i)^m, never below 0. Gain = A × that share. Equity: month 12 or earlier at 20%; later at 12.5% on the gain left after the ₹1.25 lakh exemption for that financial year (April to March, by the withdrawal date counted from the Workspace start date; one exemption shared by all withdrawals in the year). Debt: gain × slab. The balance redeemed at the horizon is taxed the same way. Assumes the user has no other long-term equity gains that year and no losses to set off (said in the README). No rounding inside the maths; amounts are displayed to the rupee.

## Cashflows and timeline
- Cashflows (pre-tax, dated monthly): −investment at month 0; +withdrawal in each month it is paid (month 0 to H−1); +balance left at month H, marked as exit. After-tax layer: the same with tax taken out of each withdrawal and the exit.
- Timeline: month 0 to H, the balance at the start of the month before that month's withdrawal; at H the balance after the last growth.
- Summary: total invested = the investment; money received = withdrawals plus the balance left; final value = balance at H; XIRR and gain as in the standard result. Risk is high for equity and low for debt (standard result field), so beside an FD the winner on risk is the FD for equity and a tie for debt.
- Breakdown: total withdrawn (pre-tax); tax on the gain in withdrawals (the rule in the note); money lasts. The balance left is not repeated in the breakdown (it is the summary's final value).
- Warning, only when the money runs out inside the horizon: "From month N the withdrawal is not paid in full; ₹Z of the planned withdrawals goes unpaid." N counts from 1 (the first withdrawal is month 1).
- Headline sentence above the detail, one line, plus a second smaller line "At 10% a year, before tax, same every year" using the typed return. The headline is the only place "Money lasts" is shown on the page (the breakdown row is hidden by the SWP view; Compare uses the breakdown data). Wording: "Your money lasts 16 years 5 months." or "Your money lasts more than 100 years." and, when it lasts beyond the horizon, "At the end of 20 years ₹X is left." (the number is the horizon typed, not a fixed 20).

## Year by month table
From the shared year-by-month component, no table of our own. Columns: Withdrawn in the year (flow, summed), Balance at year end (balance, year-end value). Year rows open into at most 12 month rows.

## Out of scope
Quarterly, half-yearly or yearly withdrawals; a delay before the first withdrawal; extra investments after the start; market ups and downs (constant return only); expense ratio and exit load beyond the return typed; surcharge and cess; senior-citizen or other slab differences (the Workspace slab is used); hybrid-fund tax; withdrawals from several funds; setting off losses or other gains against the exemption.

## Scenarios
- S1: Default inputs: ₹50,00,000, ₹30,000, 10%, flat, equity, 20 years. Balance left at 20 years is positive; withdrawal (₹30,000) is below the monthly growth (about ₹39,900), so the balance rises, the headline says "more than 100 years" and shows the balance at year 20.
- S2: Withdrawal equals B·i/(1+i) where B is the investment and i the monthly rate (the exact amount that leaves the balance unchanged with start-of-month timing): the balance stays at B for every month.
- S3: Withdrawal is more than the balance can fund (₹10,00,000, ₹50,000, 6%): run-out month named, last month pays the remainder, later months pay 0, final balance 0, no exit cashflow, warning shown.
- S4: Withdrawal 0: no withdrawal cashflows, balance grows to investment × (1+r)^(H/12), headline "more than 100 years".
- S5: Investment 0: result all zero, note shown, no error, no NaN.
- S6: Return 0%: balance falls by exactly W each month; tax 0.
- S7: Negative return (−10%): balance falls faster; no tax; money runs out sooner than S6.
- S8: Return at the maximum (50%) and minimum (−50%): finite numbers, no NaN.
- S9: Yearly increase 10%: withdrawal is W for months 0 to 11, 1.1W for 12 to 23, 1.21W for 24 to 35.
- S10: Yearly increase at the maximum (50%) over 40 years: finite, runs out early with the warning.
- S11: Yearly increase 0: same as flat (S1).
- S12: Equity, withdrawal in months 0 to 12: all gain taxed at 20%.
- S13: Equity, withdrawals after month 12 with gain under ₹1.25 lakh in a financial year: no tax.
- S14: Equity, gain above ₹1.25 lakh in a financial year: only the excess taxed at 12.5%; the exemption resets on 1 April.
- S15: Equity, start date 1 April versus 1 October: the exemption is applied by financial year, so the split of tax across years differs, the total gain is the same.
- S16: Debt fund: every withdrawal's gain at the slab, from month 1; slab 0% gives no tax.
- S17: Balance redeemed at the horizon is taxed as in S12 to S16 (a horizon of 1 year makes the exit short-term for equity).
- S18: Horizon 1 year (12 months): 12 withdrawals, exit at month 12.
- S19: Horizon 40 years (maximum): finite, 480 rows, table by year.
- S20: Investment at the maximum (100 crore) and withdrawal at the maximum (10 crore): finite numbers, the money lasts about 10 months, run-out warning shown.
- S21: Blank investment, blank withdrawal, blank return, blank increase: each shows its message and no result is computed; no value is replaced by a default.
- S22: Two SWP cards in one Workspace with different inputs (add twice), both shown in Compare with distinct colours.
- S23: SWP (equity) next to an FD with monthly payout at the same rate, and then with 3 more cards (5 in all): the metric table fills, cashflow rows line up by month, winner-by-risk is the FD; with debt the risk is a tie.
- S24: Share link: save the Workspace with an SWP card and reopen it; inputs are restored.
- S25: Money runs out exactly at the last month of the horizon (balance equals the last withdrawal within ₹0.005): no warning, balance 0, "lasts" equals the horizon.
- S26: Money lasts beyond the horizon (₹50,00,000, ₹50,000, 10%, horizon 10 years; lasts 16 yr 5 mo): headline gives the true length (past 10 years), the balance at year 10, no warning, because the maths runs past the horizon.
- S27: Withdrawal below the monthly growth (never runs out with a flat withdrawal): headline "more than 100 years".
- S28: A value outside Min or Max (investment 101 crore, return 60%, increase 51%, negative investment): inline message, no result computed, no NaN shown.
- S29: Non-number text in a number field: ignored by the number input; the field is blank, so S21.
- S30: Decimal inputs (return 7.25%, withdrawal 25,000.50): accepted and used as typed.
- S31: Month numbering: the warning and the table count the first withdrawal as month 1.
