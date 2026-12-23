# Research: XIRR (yearly return on money put in and taken out on different dates)
Step 1 of docs/roadmap/LOOP.md. Wave 2, rank 7.

## Sources
| Site | URL | Opened on |
|---|---|---|
| 1. sum.money (dated rows) | https://sum.money/in/xirr-calculator/ | 2026-12-23 |
| 2. Kotak Neo (recurring amount) | https://www.kotakneo.com/calculator/xirr-calculator/ | 2026-12-23 |
| 3. Dhan (recurring amount) | https://dhan.co/calculators/xirr-calculator | 2026-12-23 |
| also read: 5paisa (recurring amount) | https://www.5paisa.com/calculators/xirr-calculator | 2026-12-23 |
| reference: Microsoft Excel XIRR function | https://support.microsoft.com/en-us/office/xirr-function-de1242ec-6477-445b-b11b-a303ad9adc9d | 2026-12-23 |
| not read: Google Sheets XIRR help | https://support.google.com/docs/answer/3093345 | 2026-12-23: the fetch failed, so nothing from it is used |

How the runs were made: all four calculators were opened in a real Chrome browser (through the browser tool, in a fresh tab of my own). The default inputs of Kotak Neo, Dhan and 5paisa and the default rows of sum.money were read from the page fields, and the displayed result was read from the page. Rows on sum.money were then set by a script that uses the page's own input events, and the fields were read back before each result was read. These are **live runs**, not printed examples. Our own numbers come from an independent reference script (Actual/365, bisection) written before any calculator code; see "Sample inputs".

## What kind of calculators these are
Two kinds exist and they answer different questions:
1. **Recurring-amount** (Kotak Neo, Dhan, 5paisa): the visitor gives a start date, a maturity date, an equal amount put in every period (monthly, quarterly, half-yearly, yearly; Kotak also every 14 days) and the total maturity amount. This only fits a plain SIP. It cannot take a lump sum, a top-up, a withdrawal or a skipped month.
2. **Dated rows** (sum.money, Excel, Google Sheets): the visitor types each dated amount. Money put in is typed with a minus sign and money received with a plus, with the final value as the last row. This handles any pattern, but the minus sign is a common mistake, and every row is typed by hand.
Our calculator is the second kind (the visitor's question in the brief is irregular dated amounts), made easier: no minus signs, quick row adding, an example already filled.

## Fields
| Field | sum.money | Kotak Neo | Dhan | 5paisa | We | Why |
|---|---|---|---|---|---|---|
| Date of each amount | yes, a date box per row | no (start and maturity only) | no | no | **keep, per row** | The question is about irregular dates |
| Amount of each row | yes, signed (negative = invested) | one recurring amount | one recurring amount | one recurring amount | **keep, per row, typed as a plain positive number** | A minus sign is the most common XIRR mistake (5paisa lists it among common mistakes) |
| Put in or took out | by the sign | n/a | n/a | n/a | **keep, as a two-way choice on each row** | Obvious without a sign |
| Value now (the last row) | a normal row, positive | "Total maturity amount" | "Total maturity amount" | "Total maturity amount" | **keep, separate fields "Worth now" and "As on"** | The visitor knows this as one thing, and it is the row people forget |
| Frequency (monthly, quarterly...) | no | yes | yes | yes | **drop** | Rows cover any pattern; add-row copies the previous row one month later so a SIP is quick |
| Number of rows | unlimited ("+ Add cash flow") | n/a | n/a | n/a | **up to 200** | A 10-year monthly SIP is 120 rows |
Outputs seen: sum.money shows XIRR, number of cash flows, total invested, total received, net gain/loss, investment period in days and years, absolute return, plus Share and Copy result. Kotak Neo shows total investment, estimated returns, maturity value, final XIRR and a chart. Dhan shows investment amount, returns and a donut with XIRR. 5paisa shows XIRR and a wealth chart. None shows a year-by-year table.
Offered by none and not built: pasting rows from a spreadsheet or statement (recorded as a later idea in spec.md), tax, inflation.

## Sample inputs and outputs
All four are live runs on 2026-12-23. "Reference" is the independent script: first date is day 0, each amount is discounted by (1+r)^(days÷365), the rate is found by bisection to 1e-10. "Ours" is in the Differences section after step 6.
| # | Inputs | Site | Site's answer | Reference |
|---|---|---|---|---|
| A | Kotak Neo default: monthly ₹5,000 from 1 Jan 2023 to 31 Dec 2027, maturity ₹5,00,000 (60 instalments, total ₹3,00,000) | Kotak Neo | 20.53% | 20.5348% (60 rows on the 1st of each month 2023-01-01..2027-12-01, ₹5,00,000 in on 2027-12-31) |
| B | Dhan default: monthly ₹10,000 from 1 Jan 2021 to 1 Jan 2024, maturity ₹4,50,000 (36 instalments) | Dhan | 15.0% | 15.0046% |
| C | 5paisa default: monthly ₹20,000 from 1 Jan 2022 to 1 Jan 2025, maturity ₹8,50,000 | 5paisa | 11.04% | 11.0395% |
| D | sum.money default: ₹1,00,000 out on 15 Jan 2023, 15 Jul 2023, 15 Jan 2024, 15 Jul 2024, 15 Jan 2025, then ₹6,80,000 in on 22 Mar 2026 | sum.money | 14.86% (1162 days, 3.2 years) | 14.8641% |
| E | Irregular, from 5paisa's own printed worked example: put in ₹50,000 on 10 Jan 2023, ₹20,000 on 18 Jun 2023, took out ₹15,000 on 5 Sep 2023, worth ₹78,000 on 1 Mar 2025 | sum.money (typed by script) | 17.60% | 17.5959% |
| F | Same rows as E in the reverse date order | sum.money | 17.60% | 17.5959% (order must not matter) |
| G | ₹1,00,000 out and ₹50,000 out on 1 Jan 2023, ₹2,00,000 in on 1 Jan 2024 (two amounts on one date) | sum.money | 33.33% | 33.3333% |
| H | ₹1,00,000 out on 1 Jan 2023, ₹50,000 in on 1 Jan 2024 (a loss) | sum.money | −50.00% | −50.0000% |
Example E is printed on 5paisa's page (read 2026-12-23) as a use case but 5paisa gives no number for it, so only sum.money's live figure is a site figure.

## Edge behaviour seen (so ours is deliberately better)
- **Total loss** (₹1,00,000 out, ₹0 in a year later): sum.money shows "—" and the line "Need at l…" (at least one positive and one negative is needed) while its own box shows −100% absolute return. No yearly rate is given. Ours: −100.00% a year and "You lost all the money you put in."
- **Only money out** (₹1,00,000 and ₹5,000 out, nothing in): sum.money shows "—". Ours: with worth 0 this is a total loss, −100% a year; with worth above 0 it is an ordinary rate. A history with only "Took out" rows and no "Put in" row gets a message that says what to fix.
- **All rows on one date** (₹1,00,000 out and ₹1,20,000 in the same day): sum.money shows **1000.00%**, which is its search limit, not an answer. Ours: a message, because a yearly rate needs at least one day between the dates.
- **Two amounts on one date** and **rows in any order**: sum.money handles both and agrees with the reference. Excel: dates may be in any order but if any date is before the first date in the list it returns #NUM! (Microsoft page). Ours: order never matters; the earliest date is the start.
- **More than one valid answer** (for example ₹1,00,000 out, ₹2,30,000 in a year later, ₹1,32,000 out a year after that has both 10% and 20% as solutions, the classic example): sum.money's own notes say it falls back to a bisection search when Newton-Raphson does not converge, and it showed no sign that two answers exist. Ours: scans the whole rate range, shows the one closest to zero and says in plain words that there are others.
- **No valid answer at all** (₹1,00,000 out, ₹3,00,000 in, ₹3,00,000 out): not run on a site. Excel returns #NUM! after 100 failed tries (Microsoft page). Ours: a message.
- Excel's rules read from the Microsoft page on 2026-12-23: at least one positive and one negative value; days counted over a 365-day year; guess defaults to 10%; stops when accurate to 0.000001 percent.

## Rules and rates
None. XIRR is arithmetic: the rate r for which the sum of amount ÷ (1 + r)^(days from the first date ÷ 365) is 0. The same formula is printed on 5paisa's and sum.money's pages and used by Excel (read 2026-12-23: Actual/365). No rate, limit or date to keep current, so no `checkedOn` constant is needed.

## Search titles
Pages that rank (search 2026-12-23, "XIRR calculator India"): "XIRR Calculator" (Kotak Neo, Kotak Securities, 5paisa, Dhan, mysiponline, Ventura), "XIRR Returns Calculator" (freefincal). Ours: "XIRR Calculator India — Yearly Return on Money Put In and Taken Out" with the angle that rows are typed without minus signs and the result sits beside an FD or SIP.

## Differences
Step 6, run 2026-12-23 against the finished page. "Ours" is the yearly return our calculator gives for the same dated amounts (tests S50, S2, S3, S4, S5, S6).
| # | Case | Site's answer | Ours | Same? |
|---|---|---|---|---|
| A | Kotak Neo default, 60 rows built by pressing Add a row 59 times | 20.53% | 20.53% | yes |
| B | Dhan default, 36 rows | 15.0% | 15.00% | yes |
| C | 5paisa default, 36 rows | 11.04% | 11.04% | yes |
| D | sum.money default, 5 rows plus worth now | 14.86% | 14.86% | yes |
| E, F | Three rows, worth 78,000, typed forward and in reverse | 17.60% | 17.60% both | yes |
| G | Two amounts on one date | 33.33% | 33.33% | yes |
| H | A loss to half in a year | −50.00% | −50.00% | yes |

Where we differ on purpose:
- The three broker pages only take one repeating amount; ours takes any dated rows, in any order, and a row can be money taken out.
- Total loss: sum.money shows "—"; we show −100.00% and "You lost all the money you put in."
- Everything on one day: sum.money shows 1000.00%; we say a yearly return cannot be worked out and ask for a later As on date.
- Only money out: sum.money shows "—"; we say to add a row where money was put in.
- No minus signs to type: a Put in / Took out choice per row.
- Our Amount cell is the shared rows editor's number box: no commas while typing (spec said Indian grouping while typing; every figure is unchanged).
