# Spec: SWP (systematic withdrawal plan)
Step 2. Answers one question: "I have this much, I take this much every month, how long does it last and what is left?"

## Fields
The form is generated from the input schema. The period is the Workspace horizon ("Horizon (years)" in the shared assumptions, 1 to 40 whole years, this page opens at 20; adding an SWP card to an existing Workspace never changes that Workspace's horizon, it inherits it). The start date is the Workspace start date (shared assumptions, default today; a start on the 29th to 31st uses the last day of shorter months). All cards in a Workspace share one horizon and one start date, so cards never compare on different horizons. The tax slab is the Workspace slab (0 to 45%, default 30%). The headline never depends on the horizon (see Formula, "Money lasts"), so the user does not have to find the horizon box to learn how long the money lasts.

Typed values: a required field left blank, not a number, or outside its Min/Max shows an inline message that says what to enter (existing schema validation) and no result is shown until it is valid (the result area shows the messages, never an old result). The yearly increase is an optional field: blank means no increase, the same as 0. Nothing is clamped silently and a blank is not replaced by the default (the user's numbers as typed). The tolerance for "is the balance enough" is ₹0.005 or one part in 10^9 of the balance, whichever is larger. Min and Max are input sanity limits that stop overflow; they are not a limit on the number of fields. Decimals are allowed in every field except the horizon (whole years); negatives only where Min is negative (Expected return).

| Field | Unit | Default | Min | Max | Blank or zero | Shown when | Effect | Interactions |
|---|---|---|---|---|---|---|---|---|
| Total investment | ₹ | 50,00,000 | 0 | 100 crore | Blank: message. 0: nothing invested, so no withdrawals and no run-out; all results 0 and a line says "Enter an amount to invest" | always | Lump sum put in on the start date | With 0 every other field has no effect (this rule wins over run-out and over the "not withdrawing" headline: investment 0 shows "Enter an amount to invest") |
| Monthly withdrawal | ₹ | 50,000 | 0 | 10 crore | Blank: message. 0: no withdrawals; the money only grows | always | The first withdrawal is taken on the start date (help text says so), then every month | Rises by the yearly increase every 12 months; if it is more than the balance, the balance is paid out and the money has run out |
| Expected return | % p.a. | 10 | -50 | 50 | Blank: message. 0: no growth | always | Effective annual return, monthly rate (1+r)^(1/12)−1 | A gain share of 0 or less means no tax |
| Increase withdrawal every year by | % | 0 | 0 | 50 | Blank or 0: flat withdrawal (optional field) | under Advanced | Monthly withdrawal is multiplied by (1+g) after every 12 months | Makes the money run out sooner |
| Fund type | select (Equity fund, including hybrids with 65% or more in equity / Debt fund) | Equity fund | – | – | – | always | Chooses the tax rule applied to the gain in each withdrawal. The "Tax on the gain in withdrawals and the balance left" line is always shown, so the choice visibly changes a number even with the after-tax view off | Debt uses the Workspace tax slab; the after-tax view (Workspace "Show tax impact") deducts the same tax from the cashflows |
| Horizon (shared) | years | 20 on this page | 1 | 40 | – | shared assumptions | Number of months simulated for cashflows, timeline and table | Does not change "Money lasts" |

## Formula
i = (1+r)^(1/12) − 1. For month m = 0, 1, … (month 0 is the start date): the withdrawal W_m = W × (1+g)^floor(m/12) is taken at the start of the month, then the balance grows by i.
 paid = min(W_m, B); B_next = (B − paid) × (1+i).
Months are counted from 0 at the start date (the first withdrawal is the 1st withdrawal, taken at month 0; the Nth withdrawal at month N−1). Everything shown to the user counts withdrawals from 1 ("withdrawal N" in the warning only); the chart, the year-by-month table and the cashflow list label points by calendar date (month and year), never by month number. The date of month m is the start date plus m months, day clamped to the month's length.
Run-out: the first month m in which W_m is more than the balance B (more by more than the tolerance defined above) is the run-out month. In that month the whole balance is paid; later months pay nothing. A withdrawal that exactly equals the balance is paid in full and the next month is the run-out month.
Money lasts: the number of full withdrawals paid before the run-out month, shown as years and months. It is found by running the same maths past the horizon, up to 100 years (1,200 months); the run is 1,201 withdrawals long: if the 1,201st is paid in full the headline reads "more than 100 years"; otherwise it reads the number of full withdrawals paid (at most 1,200, which is exactly 100 years). Cashflows, timeline and table stop at the horizon.
At the horizon month H the balance left is redeemed once (exit).
Tax on the Nth withdrawal of amount A, taken in month m = N−1 (the units have then been held m months): all units were bought on the start date, so the oldest units (FIFO) are all the same units and the gain share is 1 − 1/(1+i)^m, never below 0. Gain = A × that share. Equity: m of 12 or less at 20% (so the 13th withdrawal, m = 12, is still short-term); m above 12 at 12.5% on the gain left after the ₹1.25 lakh exemption for that financial year (April to March, by the withdrawal date counted from the Workspace start date). The exemption is used in date order: the long-term gain of a financial year is taxed only once the running total of that year's long-term gain passes ₹1.25 lakh. Short-term gains never use it. The rates and the ₹1.25 lakh are held fixed for the whole period. Debt: gain × slab. The balance redeemed at the horizon (m = H) is taxed the same way and shares the exemption of its financial year with the withdrawals in that year. Assumes no other long-term equity gains that year and no losses to set off, and no surcharge or cess; this and the next assumption are said in the note of the tax line on the page and in the README: all the money is taken to have been invested on the start date at the amount typed (units bought earlier at a lower cost would mean more gain and more tax). No rounding inside the maths; amounts are displayed to the rupee.

## Cashflows and timeline
- Cashflows (pre-tax, dated monthly): −investment at month 0 and, as a separate row on the same date, the first withdrawal (two rows, never netted; the Compare cashflow table adds rows of the same month); +withdrawal in each month it is paid (month 0 to H−1); +balance left at month H, marked as exit. After-tax layer: the same with tax taken out of each withdrawal and the exit.
- Timeline: month 0 to H, the balance at the start of the month before that month's withdrawal; at H the balance after the last growth. It is the same with or without "Show tax impact" (tax only changes the after-tax cashflows).
- Summary: total invested = the investment; money received = withdrawals plus the balance left; final value = balance at H; XIRR and gain as in the standard result. Risk is high for equity and low for debt (standard result field), so beside an FD the winner on risk is the FD for equity and a tie for debt.
- Breakdown: total withdrawn (pre-tax); "Tax on the gain in withdrawals and the balance left" (includes the exit redemption; the note gives the rule and the assumptions above); money lasts (a text value; the cell text is exactly the strings below, with no leading word such as "lasts"). Normal: the length alone, e.g. "16 years 5 months". Special states: withdrawal 0: "no withdrawals"; over 100 years: "more than 100 years"; exactly 100 years: "100 years"; first withdrawal not covered: "not the first withdrawal"; investment 0: "no investment". Units: "1 year", "2 years", "1 month", "5 months", joined by " ". The balance left is not repeated in the breakdown (it is the summary's final value).
- Warning, only when the money runs out inside the horizon: "From withdrawal N the money is not enough; ₹Z of the planned withdrawals goes unpaid." N counts from 1. ₹Z is the sum, over the months inside the horizon, of the planned withdrawal minus what was paid (a partly paid month counts its shortfall).
- Headline: one sentence above the detail, and it is the only place "Money lasts" is shown on the page (the SWP view hides the breakdown row; Compare uses the breakdown data). Wording: "You are not withdrawing anything." when the monthly withdrawal is 0; "Your money lasts 16 years 5 months." (singular "1 year", "5 months"; years alone "16 years"); "Your money lasts more than 100 years."; "Your money does not cover the first withdrawal." when the withdrawal is more than the investment at the start. Under it one smaller line: "Same return every year; before tax." (always true: the headline length is pre-tax whatever the after-tax view setting). The balance left is NOT in the headline (the Comparison card already shows the value at the horizon). Investment 0: the headline is replaced by "Enter an amount to invest"; XIRR and gain show as the standard result gives for no money invested (0).

## Year by month table
From the shared year-by-month component, no table of our own. Columns: Withdrawn in the year (flow, withdrawals only, the exit redemption is not counted; summed), Balance at the start of the year's last month (balance, taken from the timeline; labelled "Balance in the year's last month" and equal to the timeline's last point in that calendar year). Year rows are calendar years from the start date; month 0 sits in the first year and month H in its calendar year, so the first and last year rows may hold fewer than 12 months (the last has 1 to 12 points). Year rows open into the months they contain. The timeline has H+1 points (481 at 40 years).

## Out of scope
Quarterly, half-yearly or yearly withdrawals; a delay before the first withdrawal; extra investments after the start; market ups and downs (constant return only); expense ratio and exit load beyond the return typed; surcharge and cess; senior-citizen or other slab differences (the Workspace slab is used); hybrid funds with less than 65% equity; withdrawals from several funds; setting off losses or other gains against the exemption.

## Scenarios
- S1: Default inputs: ₹50,00,000, ₹50,000, 10%, flat, equity, 20 years. ₹50,000 is above B·i/(1+i) = ₹39,555.28, so the balance falls and the money runs out after 197 full withdrawals: the headline says "Your money lasts 16 years 5 months.", the run-out warning shows, and the Comparison card shows 0 at the horizon. (Changed 2026-12-23 from ₹30,000, which gave "more than 100 years", an odd first look; defaults are examples only, no formula changed. Same inputs as the Finnovate live run, which gives about 16 years 6 months.)
- S2: Withdrawal equals B·i/(1+i) where B is the investment and i the monthly rate (return above 0; the exact amount that leaves the balance unchanged with start-of-month timing; tested within the tolerance): the balance stays at B for every month.
- S3: Withdrawal is more than the balance can fund (₹10,00,000, ₹50,000, 6%): 20 full withdrawals, then a partial payment of about ₹49,267 in month 21; run-out month named, last month pays the remainder, later months pay 0, final balance 0, no exit cashflow, warning shown.
- S4: Withdrawal 0: no withdrawal cashflows, balance grows to investment × (1+r)^(H/12), headline "You are not withdrawing anything."
- S5: Investment 0: result all zero, note shown, no error, no NaN.
- S6: Return 0%: balance falls by exactly W each month; tax 0.
- S7: Negative return (−10%): balance falls faster; no tax; money runs out sooner than S6 with the same other inputs.
- S8: Return at the maximum (50%) and minimum (−50%): finite numbers, no NaN.
- S9: Yearly increase 10%: withdrawals 1 to 12 are W, 13 to 24 are 1.1W, 25 to 36 are 1.21W.
- S10: Yearly increase at the maximum (50%) over 40 years: finite, runs out early with the warning.
- S11: Yearly increase 0 or blank: same as the flat withdrawal of S1 (the money runs out after 197 full withdrawals, 16 years 5 months).
- S12: Equity, withdrawals 1 to 13: all gain taxed at 20% (withdrawal 1 has no gain; the 13th is still short-term).
- S13: Equity, withdrawals after month 12 with gain under ₹1.25 lakh in a financial year: no tax.
- S14: Equity, gain above ₹1.25 lakh in a financial year: only the excess taxed at 12.5%; the exemption resets on 1 April.
- S15: Equity, start date 1 April versus 1 October: the exemption is applied by financial year, so the split of tax across years differs, the total gain is the same.
- S16: Debt fund: every withdrawal's gain at the slab (withdrawal 1 has no gain, the first taxed gain is withdrawal 2); slab 0% gives no tax.
- S17: Balance redeemed at the horizon is taxed as in S12 to S16 (a horizon of 1 year makes the exit short-term for equity).
- S18: Horizon 1 year (12 months): 12 withdrawals, exit at month 12.
- S19: Horizon 40 years (maximum): finite, 481 timeline points, table by year.
- S20: Investment at the maximum (100 crore) and withdrawal at the maximum (10 crore): finite numbers, the money lasts exactly 10 months (10 full withdrawals), run-out warning shown.
- S21: Blank investment, blank withdrawal or blank return: each shows its message and no result is computed; no value is replaced by a default.
- S22: Two SWP cards in one Workspace with different inputs (add twice), both shown in Compare with distinct colours.
- S23: SWP (equity) next to an FD with monthly payout at the same rate, and then with 3 more cards (5 in all): the metric table fills, cashflow rows line up by month, winner-by-risk is the FD; with debt the risk is a tie.
- S24: Share link: save the Workspace with an SWP card and reopen it; inputs are restored.
- S25: Money runs out exactly at the last month of the horizon (balance equals the last withdrawal within the tolerance): no warning, balance 0, "lasts" equals the horizon.
- S26: Money lasts beyond the horizon (₹50,00,000, ₹50,000, 10%, horizon 10 years; lasts 16 yr 5 mo): headline gives the true length (past 10 years), the Comparison card shows the balance at year 10, no warning, because the maths runs past the horizon.
- S27: Return above 0, flat withdrawal (increase 0) at or below B·i/(1+i) (₹39,555.28 for ₹50,00,000 at 10%; the unrounded figure is the limit): the balance never falls, headline "more than 100 years".
- S28: A value outside Min or Max (investment 101 crore, return 60%, increase 51%, negative investment): inline message, no result computed, no NaN shown.
- S29: Non-number text in a number field: ignored by the number input; the field is blank, so S21.
- S30: Decimal inputs (return 7.25%, withdrawal 25,000.50): accepted and used as typed.
- S31: Numbering: the warning counts withdrawals from 1 ("withdrawal N"); the chart, table and cashflow list use calendar dates only.
- S32: Withdrawal just above B·i/(1+i) = ₹39,555.28 (₹39,600 on ₹50,00,000 at 10%, flat): the balance falls slowly and runs out after 854 withdrawals; the headline says "Your money lasts 71 years 2 months."
- S33: Withdrawal more than the investment at the start by more than the tolerance: headline "Your money does not cover the first withdrawal.", month 0 pays the whole balance, no exit cashflow.
- S34: Withdrawal exactly equals the balance in a middle month: paid in full, next month is the run-out month.
- S35: Debt fund with return 0 or below: no gain, no tax.
- S36: Equity gain in a financial year exactly ₹1,25,000: tax 0; one rupee more taxes only that rupee at 12.5%.
- S37: The exit redemption and withdrawals fall in the same financial year: they share one ₹1.25 lakh exemption.
- S38: Start date on the 29th, 30th or 31st, and 29 February: month dates clamp to the month's length; the financial-year split uses those dates.
- S39: Workspace "Show tax impact" on, with a run-out: after-tax withdrawals are never negative and after-tax money received is at most the pre-tax amount.
- S40: Mobile: the page and the result at 360px and 390px show no sideways scroll, 16px inputs, and the headline above the detail.
- S41: Money lasts exactly 1,200 months: headline says "Your money lasts 100 years."; one month more reads "more than 100 years".
- S42: Equity short-term gains and long-term gains in the same financial year: the short-term gain is taxed at 20% and does not use the ₹1.25 lakh.
- S43: Start date 1 April: the exit at the horizon falls on 1 April, the first day of a new financial year, and starts that year's exemption.
- S44: Yearly increase above 0 with the run-out after the horizon: the length shown uses the rising withdrawals.
- S45: Partly paid run-out month: the table and cashflows show the partial payment in that month and 0 after; the unpaid sum counts the shortfall only.
- S46: Return field help reads "10 means 10% a year" (effective annual) and the Monthly withdrawal help says the first withdrawal is on the start date; both texts are on the page.
- S47: Withdrawal exceeds the balance by no more than the tolerance (₹0.005 or 1 part in 10^9 of the balance, whichever is larger): the cashflow is the balance (the tiny difference is dropped), counted as paid in full, no run-out.
- S48: Run-out inside the first year: headline in months only ("Your money lasts 7 months."), warning shown.
- S49: 1,200 full withdrawals paid and the 1,201st short: headline "Your money lasts 100 years."; 1,201st paid: "more than 100 years".
- S50: Blank yearly increase while Advanced is collapsed: treated as 0, no hidden error.
- S51: Workspace "Show tax impact" on: whenever the tax in the breakdown is above 0, XIRR and gain in the after-tax layer are below the pre-tax ones; headline unchanged (pre-tax).
- S52: Start date in the past or the future: accepted; months and financial years follow those dates, and the 2026-27 rates and rules are applied to every date (said in the tax note).
- S53: Horizon out of range (0 or 41) or blank: rejected by the shared assumptions' own validation; not owned by this calculator.
- S54: Compare "Money lasts" cell text for each state: normal ("16 years 5 months"), "1 year 1 month", 5 months, withdrawal 0, more than 100 years, exactly 100 years, first withdrawal not covered, investment 0.
