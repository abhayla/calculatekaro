# Spec: 8th Pay Commission (salary and arrears estimate)
Step 2. Answers one question: "If the 8th Pay Commission gives this fitment factor, how much more will I get every month, and how much arrears?" It is an estimate, always labelled so; nothing is invested.

## Fields
The form is generated from the input schema. The horizon, start date and tax slab are the Workspace's shared assumptions (this page opens at a 10-year horizon; adding the card to an existing Workspace never changes that Workspace's horizon). The headline never depends on the horizon, the start date or the slab. All money is per month, in rupees.

| Field | Unit | Default | Min | Max | Blank or zero | Shown when | Effect | Interactions |
|---|---|---|---|---|---|---|---|---|
| Current basic pay | ₹ a month | 35,400 | 0 | 10,00,000 | Blank: message. 0: nothing to revise, all results 0 and the headline says "Enter your basic pay" | always | The base for both the pay now and the new pay | With 0 every other field has no effect |
| Fitment factor | × (times) | 1.83 | 1 | 5 | Blank: message. Cannot be 0 (Min 1) | always | New basic pay = current basic pay × fitment factor | Compared with 1 + DA now; below that the new pay would be lower, see Formula |
| DA you get now | % of basic | 63 | 0 | 200 | Blank: message. 0: no DA today | always | Pay now = basic × (1 + DA/100); the new basic is taken to start with DA at 0% (the old DA is merged into the factor) | Sets the break-even factor 1 + DA/100 |
| New pay starts being paid from | date | 2028-01-01 | none | none | Blank or not a date: message | always | Month in which the new pay first reaches the bank; arrears are paid in that month | Only its year and month count, the day is ignored |
| Revised pay applies from | date | 2026-01-01 | none | none | Blank or not a date: message | under Advanced | The month from which the new pay is owed; the expected date for the 8th Pay, not yet notified | Arrears run from this month to the month before the payment month |

Typed values: a required field left blank, not a number, or outside its Min/Max shows an inline message that says what to enter (existing schema validation) and no result is shown until all are valid (the result area shows the messages, never an old result). Nothing is clamped silently and a blank is not replaced by a default (the user's numbers as typed). Decimals are allowed in every number field. The fitment factor help says: "Not announced yet. 1.83 is a widely quoted estimate, 2.57 was the 7th Pay factor. Type your own." Min and Max are sanity limits. The dates take any date the form validator accepts; no range is enforced (a calendar-impossible date such as 2028-02-30 is accepted or refused exactly as the shared form validator decides: refused gives its message and no result; accepted is read by its typed year and month).

## Formula
- Pay now = basic × (1 + DA/100). New pay = basic × fitment factor (DA restarts at 0%, so the new pay is just the new basic).
- Extra pay a month E: one piecewise rule on D = new pay − pay now, first rounded to paise (two decimals, half away from zero), so float error cannot matter; E, the arrears and everything else use that paise-rounded D. D ≥ 0.50 gives E = D. −0.50 < D < 0.50 gives E = 0, no warning (this includes a factor exactly equal to 1 + DA/100, and stops a headline reading "about ₹0 more"). D ≤ −0.50 gives E = 0 and the warning "This fitment factor gives less than your pay now (basic plus DA), so no rise is shown." This ₹0.50 is the calculator's one tolerance; the ₹0.01 used in tests is only the comparison precision of the test suite.
- Rise % = E ÷ pay now × 100 (0 when pay now is 0).
- Month index of a date = year × 12 + month (1 to 12); the day is ignored. Arrears months A = max(0, index(new pay starts) − index(applies from)). The payment month is the month of the "starts being paid" date, so arrears cover the months from the "applies from" month up to the month before it.
- Arrears R = E × A. Paid once, in the payment month. Section 89 tax relief on arrears is not modelled.
- Payment month on the timeline: p = max(0, index(new pay starts) − index(Workspace start date)). A payment date before the start date means the new pay already runs from month 0 and the arrears are paid at month 0. A is always counted by the two dates alone (not by the start date), so the arrears are the full amount owed from the applies-from month to the payment month; months of extra pay already received before the start date are not counted again in the cashflows. Example: start 2026-12, applies 2026-01, paid 2026-06: p = 0, A = 5, R = 5 × E, both rows at month 0.
- Extra pay is paid every month from p to H−1, whatever the "applies from" date (that date only sets the arrears) (H = horizon in months), one row a month. Nothing is paid before month p. If p is H or more, nothing is paid inside the horizon.
- Pay is assumed not to change otherwise: DA now stays at the typed rate for the pay-now side, later DA instalments, annual increments and promotions are not forecast on either side (said on the page).
- No other rounding inside the maths: the arrears are E × A with E the paise-rounded D. Amounts are displayed to the nearest rupee (half away from zero), so a displayed arrears can differ from displayed E × A by a few rupees when E has paise.

## Cashflows and timeline
- Rows in the same month are ordered Arrears first, then Extra monthly pay.
- Cashflows (all positive, nothing is invested): "Arrears" in month p (only when A and E are above 0 and p is inside the horizon, as its own row), and "Extra monthly pay" in each month p to H−1 when E > 0. When there would be no row at all (basic 0, E = 0, or p at or after H) the result carries one row of amount 0 in month 0 labelled "No extra pay" when the basic is 0 or E = 0 (this wins when both apply), or "No extra pay in this period" only when E > 0 and the new pay starts at or after the horizon, so the standard result is never empty. No exit row. After-tax layer: each amount × (1 − slab/100), the Workspace slab (salary is taxed at the slab; no surcharge or cess).
- Timeline: month 0 to H, the total extra pay received up to and including that month (before tax); at month p the point includes that month's arrears and extra pay together. It is 0 until month p and equals the total received at H (the value at the horizon).
- Summary: total invested 0; money received = the sum of the cashflows; final value = the timeline's last point (equal to money received); net gain = money received. XIRR is 0 in the standard result and shown as "n/a" in Compare, which also leaves it out of the winner highlight, because there are no outgoing cashflows (existing generic rule). Risk is medium (the amount depends on a decision not yet made). Liquidity 0 days (paid in salary).
- Breakdown: see the page rules below (seven items; Months of arrears is a number, Rise is a percent, stored unrounded and displayed to two decimals, or "less than 0.01%" when above 0 and under that). When the payment month is H or later the first six items still describe the typed inputs, and "Total extra pay in this period" equals money received (arrears plus the monthly extra paid inside the horizon), so it is 0.
- Warnings (shown as lines under the headline, in this order, each only when it applies; the first cannot occur together with the other two, the other two can occur together): (1) the fitment-below-break-even warning; (2) "The new pay starts after this period, so no extra pay is counted in it." when p is H or more and E > 0 (not when E is 0); (3) the more-than-10-years-of-arrears warning (only when E > 0).
- Headline, the one sentence above the detail: "You could get about ₹7,080 (12.3%) more every month, plus about ₹1,69,920 arrears." The percent is the rise over the pay now, to one decimal. When A is 0: "You could get about ₹7,080 (12.3%) more every month." When E is 0 and the basic is above 0: "At this fitment factor your pay would not rise." When the basic is 0 and every field is valid: "Enter your basic pay". If any field has a message, only the field messages show (they win over the headline). The headline and tiles always show the amounts before tax and describe the typed dates, whatever the horizon, start date, slab or "Show tax impact" (after-tax figures appear only in Compare, in its tax rows).
- On the page each figure appears once, except the year table, the chart and the cashflow list, which show the same money month by month by design. The headline carries the extra pay, the rise and the arrears. Two tiles carry the Pay now (basic + DA) and the New basic pay. The breakdown (used by Compare and the data layer, hidden on the 8th Pay page like SWP's) holds: Pay now; New basic pay; Extra pay every month; Rise in pay (%); Months of arrears; Arrears; Total extra pay in this period. No other figure is printed on the page.
- Caption under the headline: "Estimate only. The fitment factor, the start date and the payment date are not decided. Rates as of 23 Dec 2026; check again by 3 May 2027, when the Commission's report is due." The "Rates as of 23 Dec 2026" words stay in both versions. After 3 May 2027 (the day itself still shows the first version; the view reads the visitor's local date, mocked in tests) the last part is replaced and the whole caption reads "Estimate only. The fitment factor, the start date and the payment date are not decided. Rates as of 23 Dec 2026; this estimate may be out of date because the Commission's report was due on 3 May 2027." A second caption, shown once: "Not included: HRA and allowances, later DA instalments (arrears are worked at today's DA, so real arrears are likely a little lower), pension contribution and tax on these figures." The as-of date, the review-by date and the sources live in the folder's `constants.ts` (each with source and checkedOn).
- Dates are checked for sense, not bounded: if E is above 0 and the months of arrears are more than 120 (121 or more), a warning says "That is more than 10 years of arrears; check the two dates." and the result is still computed as typed.
- Messages for invalid fields are the shared form validator's text under the field (for example "must be a finite number"); this calculator does not change them.

## Year by month table
From the shared year-by-month component, no table of our own. Columns: Extra pay received in the year (flow, summed; the arrears sit in the month they are paid) and Total received so far (balance, from the timeline, the value in the year's last month). Year rows are calendar years from the start date and open into the months they hold; the first and last year may hold fewer than 12 months. Shown only when at least one amount above 0 is paid inside the horizon; hidden when the basic is 0, E is 0 or the new pay starts at or after the horizon (the single zero row is not a table). A final calendar-year row that holds only month H (no flow, a start in January) is still shown with a flow of 0 and the total so far.

## Standard behaviours
- Invalid or out-of-range input: the existing inline message under the field; the result area shows no old result and no number.
- Blank field: a message ("must be a finite number" or "must be an ISO date" from the schema). Nothing replaced by a default.
- Advanced collapsed: collapsing only hides the field; a value the user typed stays in force and in the result. Untouched, it is the default 2026-01-01, shown on opening Advanced. The headline is the same with it collapsed or open.
- Month labels: calendar month and year from the start date in the table and chart; never month numbers.
- Exempt text (not counted as repeated figures): field help texts, which print example factors, and the year table, chart and cashflow list. Compare shows the card's numbers and breakdown notes; the estimate caption and "Rates as of" text live on the 8th Pay page, and the breakdown note on "Extra pay every month" repeats "Estimate: fitment factor not announced; rates as of 23 Dec 2026".
- Display of a small rise: the headline shows the rise to one decimal; when that would read 0.0% it shows two decimals; when that too would read 0.00% it shows "less than 0.01%" (so a ₹1 rise on a large pay reads "about ₹1 (less than 0.01%) more"). The breakdown stores Rise unrounded.
- Boundaries: exactly the Min and Max are accepted (DA 0 and DA 200 each alone); one step outside gets a message (fitment 0.99 and 5.01, DA −0.01 and 200.01). Break-even tolerance ₹0.50 as above. Test tolerance for money: within ₹0.01.
- Early end: if the new pay starts at or after the horizon, nothing is received inside it (warning, single zero row).
- n/a: XIRR shown as "n/a" in Compare and excluded from the winner highlight; never 0 or NaN. Money received, value at horizon and real value stay comparable.

## Out of scope
HRA, transport and other allowances, pension or NPS deduction, income tax slabs on the extra pay beyond the Workspace slab, later DA instalments and increments, differences by pay level or service (railways, defence, state governments, pensioners' revised pension), DA merger scenarios other than the reset, a pay level matrix, forecasting the fitment factor.

## Scenarios
- S1: Default inputs (₹35,400, 1.83, DA 63%, applies 2026-01-01, paid from 2028-01-01, horizon 10 years, start 2026-12-01): pay now ₹57,702, new pay ₹64,782, extra ₹7,080 a month, 12.27% rise, arrears months 24, arrears ₹1,69,920; headline names ₹7,080 and ₹1,69,920.
- S2: Hand-derived: basic ₹50,000, factor 2.0, DA 50%, applies 2026-01-01, paid from 2027-01-01: pay now ₹75,000, new ₹1,00,000, extra ₹25,000, 12 months of arrears, arrears ₹3,00,000.
- S3: Testbook example: ₹35,400 at 1.83 gives a new basic of ₹64,782.
- S4: Ganak example: ₹35,400, DA 60%, factor 1.92 gives a new basic of ₹67,968 and an extra of ₹11,328 a month.
- S5: Desi Salary examples: ₹30,000 at 2.28 gives ₹68,400 and ₹56,100 at 2.28 gives ₹1,27,908.
- S6: Testbook example: ₹18,000 at 1.83 gives ₹32,940.
- S7: DA 0%: extra equals basic × (factor − 1).
- S8: Factor exactly 1 + DA/100 (1.63 with DA 63%): extra 0, headline "At this fitment factor your pay would not rise.", no warning, one zero row.
- S9: Factor below break-even (1.2 with DA 63%): extra 0, the warning line shown, no arrears, one zero row.
- S10: Factor at the minimum 1 with DA 0 gives extra 0; factor at the maximum 5 gives a finite extra.
- S11: Basic 0: every result 0, headline "Enter your basic pay", no NaN; the two tiles, the "not included" caption and the table are hidden (the estimate caption stays).
- S12: Basic at the maximum ₹10,00,000 with factor 5: finite numbers.
- S13: A blank basic, factor, DA or date: its message, no result computed, no value replaced by a default.
- S14: Out of range (basic −1 or 10,00,001, factor 0.99 or 5.01, DA −0.01 or 200.01): inline message, no result, no NaN.
- S15: Payment month equals the applies-from month: arrears 0, extra paid from month p, headline without arrears.
- S16: Payment date before the applies-from date: arrears 0; the extra pay still starts at the payment month (the applies-from date only sets arrears).
- S17: Payment date before the Workspace start date (start 2026-12-01, applies 2026-01-01, paid from 2026-06-01): extra pay from month 0, arrears at month 0, months of arrears 5, arrears 5 × extra.
- S18: Payment month equals the start month (p = 0): the arrears row and the first extra-pay row are separate rows on month 0.
- S19: Payment month after the horizon (defaults, but applies from 2035-01-01 and paid from 2040-01-01, 10 years, start 2026-12-01): arrears months 60, headline "You could get about ₹7,080 (12.3%) more every month, plus about ₹4,24,800 arrears.", one zero row labelled "No extra pay in this period", the "starts after this period" warning, money received 0.
- S20: Payment at month H−1 (defaults, applies from 2035-01-01, paid from 2036-11-01, start 2026-12-01, 10 years): arrears months 22, one extra-pay row plus the arrears row (22 × 7,080 = ₹1,55,760), no warning.
- S21: Payment month exactly H after the start (applies from 2035-01-01, paid from 2036-12-01, start 2026-12-01): arrears months 23, nothing inside the horizon, one zero row, the "starts after this period" warning.
- S22: Applies-from 2027-07-01 instead of 2026-01-01: arrears months shrink by 18.
- S23: Day of month ignored: paid from 2028-01-31 gives the same result as 2028-01-01.
- S24: Horizon 1 year and 40 years: finite, timeline has H+1 points.
- S25: Cashflow rows: arrears is its own row in month p, one extra-pay row per month p to H−1, every amount positive, no exit row.
- S26: Timeline: 0 until month p, rises with each payment, last point equals money received.
- S27: Summary: total invested 0, net gain equals money received, XIRR 0 in the standard result.
- S28: After-tax layer: amounts × (1 − slab); slab 0% equals pre-tax; never above pre-tax.
- S29: With extra above 0, a payment inside the horizon after month 0 and inflation above 0, real value is below money received.
- S30: Risk medium, liquidity 0 days.
- S31: Year table: calendar years, opens into months, flows summed, arrears in the month paid, last year 1 to 12 months.
- S32: With an FD in Compare: XIRR cell shows "n/a" for the 8th Pay card, the FD is not compared against it on XIRR, money received and value at horizon still compare.
- S33: Five cards in Compare (FD, SIP, SWP, 8th Pay, 8th Pay): every cell filled, one winner per row at most, no NaN.
- S34: Two 8th Pay cards with factors 1.83 and 2.57: both listed with distinct colours, the 2.57 card receives more.
- S35: Share link: a Workspace with an 8th Pay card saves and reopens with the same inputs, including decimals and dates.
- S36: Decimal inputs (factor 2.575, DA 62.5, basic 35,400.50) are used as typed.
- S37: Advanced collapsed: the applies-from date is the default and the headline is the same as with it open.
- S38: Headline wording in each state: normal, no arrears, no rise, enter basic pay.
- S39: Page text shows the word "estimate", "Rates as of 23 Dec 2026" and the review-by date 3 May 2027; the fitment help says "Not announced yet"; after the review-by date the caption says the estimate may be out of date.
- S40: Mobile: the page and the result at 360px and 390px show no sideways scroll, 16px inputs, the headline above the detail.
- S41: Rise % is extra ÷ pay now (12.27% in the breakdown, "12.3%" in the headline) and 0 when the pay now is 0.
- S42: DA at the maximum 200% with factor exactly 3: extra 0 with no warning (break-even at the upper end).
- S43: Start date 29 February: cashflow dates clamp to the month's length (existing date maths) and the month index is unaffected.
- S44: Payment in the month right after the applies-from month: arrears = one month of extra.
- S45: Factor 1 with DA 63% and the default basic: D is far below −0.50, so extra 0 and the warning shown.
- S46: Non-date text or a blank in a date field: inline message, no result.
- S47: Changing the Workspace start date shifts p (start 2026-12 gives p = 13 for payment 2028-01; start 2027-06 gives p = 7) but not the arrears months or the headline.
- S48: Slab 0% and 30% change only the after-tax layer, never the headline or tiles.
- S49: More than 120 months of arrears (applies 2010-01-01, paid 2028-01-01): the "more than 10 years" warning appears, the result is computed as typed.
- S50: Basic 0 together with a blank factor: only the field message shows, not "Enter your basic pay".
- S51: Page figures appear once: the headline holds the extra, rise and arrears; the tiles hold Pay now and New basic pay; no breakdown list is on the page.
- S52: Exactly 120 months of arrears gives no warning and 121 gives the warning; with extra 0 and 130 months there is no warning.
- S53: Tolerance: a new pay lower than the pay now by ₹0.40 gives extra 0 and no warning; by ₹0.60 gives extra 0 with the warning; higher by ₹0.40 gives extra 0 and the headline "your pay would not rise".
- S54: DA 0 alone and DA 200 alone are accepted; the arrears with A = 0 and the payment after the horizon together give a single zero row and, when E is above 0, the "starts after this period" warning.
- S55: Payment after the horizon: the breakdown's extra pay, months and arrears still describe the typed inputs while "Total extra pay in this period" and money received are 0; the headline shows the typed amounts.
- S56: The user types a new applies-from date, collapses Advanced: the typed date still drives the arrears.
- S57: Tolerance edges, all with start 2026-12-01, DA 0 unless stated, defaults for the dates (24 months of arrears): basic ₹500 and factor 1.001 (D = +0.50) gives E 0.50, rise 0.1%, arrears ₹12.00 and the headline "You could get about ₹1 (0.1%) more every month, plus about ₹12 arrears."; basic ₹500, factor 1 and DA 0.1 (D = −0.50) gives E 0 and the warning; basic ₹500 with factor 1.00098 (D = +0.49), or with factor 1 and DA 0.098 (D = −0.49), gives E 0 and no warning.
- S58: Payment after the horizon with more than 120 months of arrears and E above 0: both warnings show, the "starts after this period" one first.
- S59: "Show tax impact" (the Workspace switch above the comparison) on: the after-tax cashflows are amount × (1 − slab) and show only in Compare's tax rows; the headline and tiles stay pre-tax.
- S60: A calendar-impossible date (2028-02-30) follows the shared validator: the test asserts that the result is an error with the validator's message exactly when the validator reports one, and otherwise that the typed year and month are used.
- S61: Year table hidden for basic 0, for E = 0 and when the new pay starts at or after the horizon; shown otherwise, with a final row holding only month H when the start is in January.
- S62: E = 0 and the new pay also starts after the horizon: one zero row labelled "No extra pay", no "starts after this period" warning.
- S63: Default case totals (start 2026-12-01, 10 years): extra-pay rows in months 13 to 119 (107 rows of ₹7,080 = ₹7,57,560), the arrears row ₹1,69,920 in month 13, money received ₹9,27,480, value at the horizon ₹9,27,480, the 2028 year row ₹2,54,880.
