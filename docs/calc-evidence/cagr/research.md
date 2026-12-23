# Research: CAGR (compound annual growth rate)
Step 1 of docs/roadmap/LOOP.md. Wave 1, rank 3.

## Sources
| Site | URL | Opened on |
|---|---|---|
| 1. Groww | https://groww.in/calculators/cagr-calculator | 2026-12-23 |
| 2. 5paisa | https://www.5paisa.com/calculators/cagr-calculator | 2026-12-23 |
| 3. Aditya Birla Capital | https://www.adityabirlacapital.com/abc-of-calculators/cagr-calculator | 2026-12-23 |
| not usable. ClearTax | https://cleartax.in/s/cagr-calculator | 2026-12-23: the page now answers "410 Gone", so it was dropped |

How the sample inputs were run: all three calculators were opened in a real Chrome browser (the user's own Chrome, through the browser tool, in a fresh tab of my own) and the three fields were set by a script that fires the page's own input events; the result text was then read from the page. These are live runs, not printed examples. Limits, stated plainly: on 5paisa the typed values are pushed through sliders, so every run was checked by reading the three fields back and only runs where the fields held exactly the typed numbers are recorded; on Groww and Aditya Birla Capital an invalid entry leaves the previous result on screen, so each run waited and was read after the fields held the typed value. No contact form or cookie preference beyond "only necessary" was touched.

## Fields
All three sites have the same three fields and nothing else (no date mode, no "solve for the end value" mode, no tax, no inflation).
| Field | Groww | 5paisa | Aditya Birla Capital | We | Why |
|---|---|---|---|---|---|
| Start value / initial investment (₹) | yes, slider and box, default 5,000 | yes, 1,000 to 1 crore, default 1,000 | yes, 1 to 100 crore, default 1,000 | **keep** | The question needs it |
| End value / final value (₹) | yes, default 25,000 | yes, 1,000 to 1 crore (a value below 1,000 is changed to the minimum) | yes, 1 to 1,000 crore, default 10,000 | **keep** | The question needs it |
| Duration (years) | yes, "Yr", default 5, decimals accepted (1.5 worked); 0 or blank shows an error mark and keeps the old result | yes, 1 to 50, decimals accepted (1.5 worked), changed to the nearest allowed value | yes, 1 to 100, shown as whole years: 1.5 was read as 1 year | **keep, one field in years** | The question needs it; decimals let "6 months" be typed as 0.5 |
Outputs seen: one line, "CAGR is x%" (Groww 2 decimals, 5paisa 2 decimals, Aditya Birla Capital 1 decimal). 5paisa also draws a donut of invested vs final value. Aditya Birla Capital shows only the percent and a lead form. None shows the gain in rupees, the total growth in percent or a year-by-year table.
Dropped on purpose: nothing extra is added. Not offered by any site and not built: solving for the end value or the period, a monthly/quarterly compounding choice, inflation and tax (tax depends on the asset, which this page does not know).

## Sample inputs and outputs
Live runs on 2026-12-23. "Ours" is in the Differences section after step 6.
| # | Inputs (start, end, years) | Groww | 5paisa | Aditya Birla Capital | Hand check (end/start)^(1/years) − 1 |
|---|---|---|---|---|---|
| A | ₹1,00,000, ₹2,00,000, 5 | 14.87% | 14.87% | 14.9% | 2^(0.2) − 1 = 14.870% |
| B | ₹50,000, ₹40,000, 3 (a loss) | −7.17% | −7.17% | −7.2% | 0.8^(1/3) − 1 = −7.168% |
| C | ₹10,00,000, ₹15,00,000, 1.5 | 31.04% | 31.04% | 50.0% (it read 1.5 years as 1 year, so wrong for 1.5) | 1.5^(1/1.5) − 1 = 31.037% |
Other live runs: Groww ₹1,00,000 to ₹2,00,000 in 2 years 41.42%; 5paisa ₹10,00,000 to ₹15,00,000 in 2 years 22.47%; ₹10,00,000 to ₹15,00,000 in 3 years 14.47%. Equal start and end: Groww 0.00%, 5paisa 0.00%, Aditya Birla Capital 0%.

## Edge behaviour seen (so ours is deliberately better)
- End value 0 (a total loss): Groww showed 0.00% (wrong, should be −100%); 5paisa raised the value to its minimum of ₹1,000 and showed −60.19%; Aditya Birla Capital kept the old result. No site shows −100%. Ours: −100%.
- Start value 0: Groww showed 0.00% with no message; the others kept the old result or refused. Ours: an inline message, no result.
- Period under a year: 5paisa and Aditya Birla Capital refuse it (minimum 1 year); Groww shows a red mark on 0 but its handling of 0.5 was not readable (the old result stayed). Ours: accepted from 3 months, shown as an annualised rate with a plain note.
- Invalid or blank input: the old result stays on screen on Groww and Aditya Birla Capital, which can mislead. Ours shows the message and no result.

## Rules and rates
None. CAGR is arithmetic, not a tax or regulatory rule: CAGR = (end value ÷ start value)^(1 ÷ years) − 1. The same formula is printed on Groww's page (read 2026-12-23: "CAGR = (FV / PV) 1 / n – 1") and on the other two sites' pages. No rate, limit or date to keep current, so no `checkedOn` constant is needed.

## Search titles
Pages that rank (web search 2026-12-23, query "CAGR calculator India"): "CAGR Calculator (Compound Annual Growth Rate)" (5paisa), "CAGR Calculator" (Groww, Aditya Birla Capital, PolicyBazaar), "cagr calculator" (FundsIndia, IIFL, Dhan). Ours: "CAGR Calculator India — Yearly Growth Rate of Your Investment" with the compare-with-FD angle (the same result can be put beside an FD or SIP).

## Differences
Step 6, 2026-12-23. Ours against the three sites on samples A, B and C (our numbers from `cagrPct` and the headline):
| Sample | Ours | Groww | 5paisa | Aditya Birla Capital | Who is right |
|---|---|---|---|---|---|
| A | 14.87% | 14.87% | 14.87% | 14.9% | All agree; ABC rounds to 1 decimal |
| B | −7.17% | −7.17% | −7.17% | −7.2% | All agree |
| C | 31.04% | 31.04% | 31.04% | 50.0% | We, Groww and 5paisa are right; 1.5 years is 18 months. ABC read the 1.5 as 1 year |
The independent reviewer (step 11) re-ran A, B and C on all three sites in a real Chrome and got the same numbers; see review.md.
Other differences, all on purpose: a total loss (end 0) reads −100% on ours (Groww showed 0.00%, 5paisa and ABC would not take it); a start of 0 and a blank give a message and no result (Groww and ABC kept the old result); a period from 3 months is accepted (5paisa and ABC refuse under 1 year). The XIRR in Compare (14.86% for sample A) differs from the headline by under 0.01 points because XIRR counts actual days over 365; the headline is the exact formula.
