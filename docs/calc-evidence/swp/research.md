# Research: SWP (systematic withdrawal plan)
Step 1 of docs/roadmap/LOOP.md. Pilot calculator.

## Sources
| Site | URL | Opened on |
|---|---|---|
| 1. Groww | https://groww.in/calculators/swp-calculator | 2026-12-23 (page copy of 2026-12-18) |
| 2. Finnovate | https://www.finnovate.in/swp-calculator | 2026-12-23 |
| 3. Motilal Oswal Mutual Fund | https://www.motilaloswalmf.com/calculators/swp-calculator | 2026-12-23 |
| extra. ClearTax | https://cleartax.in/s/swp-calculator | 2026-12-23 |

Limit, stated plainly: this cloud session cannot open the sites in a browser (the network blocks them), so the sites were read as page text. Their calculators are JavaScript and could not be run on new inputs. Sample outputs below are the worked examples printed on each page. The final reviewer (step 11) must re-run the sample inputs on the live sites from a normal browser.

## Fields
| Field | Groww | Finnovate | Motilal Oswal MF | ClearTax | We | Why |
|---|---|---|---|---|---|---|
| Total investment (₹) | yes | yes ("starting investment") | yes (₹10,000 to ₹5 crore) | yes | **keep** | The one thing every user has |
| Withdrawal per month (₹) | yes | yes | yes (min ₹50,000) | yes | **keep** | The question itself |
| Expected return (% p.a.) | yes | yes | two fields (before and during SWP) | yes | **keep, one field** | Two return fields would split one fact; user's number as typed |
| Time period (years) | yes | yes | "SWP start time" 1 to 30 years | yes (years or months) | **shared horizon**, our page opens at 20 years | Same fact as the Workspace horizon; one field per fact. Needs to be obvious on the page (see usability) |
| Yearly increase in withdrawal (%) | no | yes ("inflation / step-up") | yes (2% to 13%) | no (text only) | **keep, advanced** | 2 of 4 have it; retirees need withdrawals to keep up with prices |
| Fund type (equity / debt) | no | no (tax described only) | no | no (tax described only) | **keep** | Tax is the biggest hidden cost; only we show the tax in the result |
| Withdrawal frequency | no | no | no | monthly, quarterly, half-yearly, yearly | **drop** | Monthly is the question being searched; 3 of 4 sites have monthly only |
| Start delay before SWP | no | no | yes | no | **drop** | A second phase; out of scope, noted so it can be added if users ask |
| Annual expenses today / in final year | no | output | no | no | **drop** | Second figure for the same idea; the increase field already shows it |

Outputs seen: invested, total withdrawn, final value / ending corpus, total returns (Groww, ClearTax); depletion message "Corpus will deplete in X years Y months", year-by-year table (opening, growth, withdrawal, closing), withdrawal rate (Finnovate); "withdrawn for 12 years & 1 month" (Motilal Oswal); amortization schedule (ClearTax). None applies tax inside the number.

## Sample inputs and outputs
Printed worked examples. Our results are in scenarios and the "Differences" section.
| # | Site | Inputs | Site result | How they compute |
|---|---|---|---|---|
| A | Groww | ₹50,000, ₹1,000 a month, 10%, 1 year | total return ₹4,565, so ending value ₹42,565 | Reproduces exactly with nominal 10%/12 a month and withdrawal at the start of the month (₹42,565.37). |
| B | Finnovate | ₹50 lakh, ₹50,000 a month flat, 10% | lasts about 17 years | Page says withdrawals are at the start of the month, monthly rate (1+r)^(1/12)−1. Our start-of-month effective model gives 16 years 5 months (reproduced by hand). The cards say "about 17" and "about 14" (C); a nominal 10%/12 rate gives 17 years 7 months and 14 years 0 months, which fits those cards better, so the cards may have been made with a nominal rate and the page text about (1+r)^(1/12)−1 may not describe them. Unresolved: they are static cards, not live runs. The step-11 reviewer must run B and C on the live site. |
| C | Finnovate | ₹50 lakh, ₹40,000 a month, 6% yearly increase, 10% | lasts about 14 years | Ours: 13 years 7 months. |
| D | Finnovate | ₹1 crore, ₹80,000 a month, 10% | "bad start" runs out in year 11; "good start" leaves ₹57.8 lakh (sequence-of-returns, not reproducible with a constant return) | Not used as a number; shows the constant-return limit (see out of scope). |
| E | Motilal Oswal | ₹50 lakh, 13%, 1 year before SWP, ₹50,000 a month, 10% yearly increase, 13% during | ₹56,50,000 before SWP, ₹1,30,18,443 withdrawn over 12 years 1 month | Page formula is garbled; we do not model the delay phase. Order of magnitude only: our model gives about 11 to 12 years against the site's 12 years 1 month; the page's formula is garbled, so this is a loose fit and is not a reference value. |
| F | ClearTax | not stated (default shown: invested ₹10,00,000, withdrawals ₹6,60,000, returns ₹8,29,362, final ₹11,69,362) | inputs unknown | Inputs not stated, so not used as a reference value. Its table sample (₹25,00,000 at 7% giving ₹14,135 in month 1) matches an effective monthly rate: 25,00,000 × (1.07^(1/12) − 1) = ₹14,135. So ClearTax uses the same convention as ours. |

## Rules and rates
- Equity mutual fund gains: 20% short term (units held 12 months or less) under section 196, 12.5% long term under section 198 with the first ₹1.25 lakh of long-term gain a year exempt. Income-tax Act 2025, tax year 2026-27. Source: Income Tax Department, https://www.incometaxindia.gov.in/w/determination-of-tax-in-certain-special-cases, read 2026-12-23. Quote: "12.5% on long-term capital gains referred to in section 198"; "The tax shall be calculated on capital gains exceeding Rs. 1.25 lakh". The page is a summary and its table was garbled, so the section 196 and 198 columns were read as written but the holding-period wording is not on it.
- Holding period 12 months and gain-only, oldest-units-first (FIFO) treatment of each withdrawal: https://www.dspim.com/knowledge-hub/personal-finance-guide/capital-gains-filing-in-india-what-to-report-where-and-how/how-swp-is-taxed-in-mutual-funds (DSP Investment Managers), read 2026-12-23. Quote: "Only the gain is taxable. The principal represents a return of your own investment and is not taxed again." Same rule on ClearTax's page (read 2026-12-23).
- Debt funds bought after 1 April 2023: gain taxed at the investor's slab whatever the holding period (same DSP page). No TDS for resident investors (same page).
- Not modelled and said on the page: surcharge and 4% cess, exit load, expense ratio beyond the return typed.

## Search titles
Pages that rank (web search 2026-12-23): "SWP Calculator - Systematic Withdrawal Plan Calculator" (ClearTax), "SWP Calculator with Inflation" (Finnovate), "SWP Calculator" (FundsIndia, Motilal Oswal MF, Anand Rathi). Ours: "SWP Calculator India — How Long Will My Money Last" with the monthly-income angle and the FD comparison.

## Differences
- Withdrawal timing. Groww and Finnovate take the money at the start of the month; we adopt the same.
- Return convention. Groww uses 10%/12 a month (nominal); ClearTax's table sample fits an effective rate, and Finnovate's page text says effective (its static cards fit a nominal rate better; unresolved, see row B). For example A we show ₹42,359 against Groww's ₹42,565, a 0.5% difference that comes only from the convention. We keep effective so 10% means 10% a year, as on our SIP and FD pages. This is chosen for that reason alone, not to match any site; the return field says "10 means 10% a year" so the 0.5% gap to Groww is understood.
