# Research: Retirement / FIRE (with child's education as a second goal)
Step 1 of docs/roadmap/LOOP.md. Wave 2, rank 9. The visitor asks "how much do I need, and am I on track?". The edge over the big sites is a clear answer from few inputs, with the rest under Advanced.

## Sources
| Site | URL | Opened on | Live run or printed example |
|---|---|---|---|
| 1. Groww retirement calculator | https://groww.in/calculators/retirement-calculator | 2026-12-23 | live run (fields and four sample runs); its printed worked example is on the page |
| 2. Finnovate retirement calculator | https://www.finnovate.in/retirement-calculator | 2026-12-23 | live run (seven-step wizard, one neutral run and the default run) |
| 3. Motilal Oswal MF retirement planning calculator | https://www.motilaloswalmf.com/calculators/goal-calculator/retirement-planning-calculator | 2026-12-23 | live run (four samples) |
| Education 1. HDFC Mutual Fund cost of child education | https://www.hdfcfund.com/calculators/cost-of-child-education-calculator | 2026-12-23 | live run (default only) |
| Education 2. Finnovate child education plan | https://www.finnovate.in/child-education-plan-calculator | 2026-12-23 | printed example (page text read, wizard not run) |
| Education 3. Nippon India MF education planning | https://mf.nipponindiaim.com/knowledge-center/tools/education-planning-calculator | 2026-12-23 | printed (field list only, no numbers on the page) |
| not usable. ClearTax retirement planning calculator | https://cleartax.in/s/retirement-planning-calculator | 2026-12-23: "410 Gone", dropped |
| not usable. NISM retirement calculator | https://nism.ac.in/NISM%20Financial%20Calculators/Retirement%20Calc/index.html | 2026-12-23: "Page not found", dropped |

How the runs were done: a real Chrome browser (the user's own Chrome through the browser tool, in a tab of my own). Groww and Motilal Oswal: field values set by a script that fires the page's own input events, the result text read from the page. Finnovate: typed with real clicks and key presses through its seven steps (Profile, Expenses, Investments, Assumptions, Income, Safety, Results). Nothing was submitted and no contact form was touched.

## Fields
| Field | Groww | Finnovate | Motilal Oswal MF | We | Why |
|---|---|---|---|---|---|
| Current age | yes, 18 to 65, default 25 | yes, 18 to 70, default 30 | no (asks "years to retire") | **keep** | Needed to turn "retire at 60" into years of saving |
| Retirement age | no (fixed by the site) | yes, 36 to 75, default 55 | no (years to retire, 1 to 50) | **keep** | The visitor's own choice; typing 40 gives the FIRE case |
| Plan until age (life expectancy) | no (fixed) | yes, 65 to 100, default 80 | no | **keep, under Advanced, default 85** | Decides how long the money must last. Money running out before it is the "am I on track" answer |
| Monthly spending today | yes, default 25,000 | yes, default 1,00,000, plus "% that continues after retirement" | no | **keep, one box, in today's money** | One number the visitor knows. Finnovate's "% continues" splits one fact in two; the visitor can type the spending they expect |
| "Lifestyle" (king, happy, monk) and "safe or aggressive" | yes, two pickers that silently set the numbers | no | no | **drop** | Hidden assumptions that change the answer, against "numbers as typed" |
| Already saved | no (Groww has none) | yes, one box, or a breakdown by EPF, PPF, NPS... | yes, "Savings I have", min ₹10 lakh | **keep, one box** | The question "am I on track" needs it. Zero allowed |
| Monthly saving | no (it solves for it) | yes, default 25,000, plus yearly increase | no (it solves for it) | **keep** | Needed to say on track or not; the page also solves the saving needed |
| Yearly increase in saving | no | yes, default 5% | no | **keep, Advanced, blank by default** | Savings rise with salary; blank means none, so nothing is assumed for the visitor |
| Return before retirement | no (hidden) | yes, default 11% | yes, "Expected rate of return" 2 to 13%, default 12 | **keep, Advanced, default 10** | The visitor's own number |
| Return after retirement | no | yes, default 8% | no | **keep, Advanced, default 7** | Money in retirement is usually in safer assets, so a second return is needed |
| Inflation | no (hidden, "3%" in its printed example) | yes, 6% before and 6% during retirement, healthcare 12% | no | **use the shared inflation on the page** | The Workspace already has one Inflation field; a second one would be the same fact twice |
| Healthcare extra, annual extras, pension, rental, other income, emergency reserve, legacy | no | yes, all of them (about 14 more fields) | no | **drop** | They move the answer by hidden amounts; the visitor can fold them into the spending they type. Ten or more questions is what makes the big sites hard |

Outputs seen: Groww, the amount required and the monthly saving. Finnovate, readiness percentage, required against projected corpus, shortfall, "money lasts until age 64 against plan to 80", first-year spending in future and today's rupees ("₹1,75,919/mo, about ₹40,989/mo in today's money"). Motilal Oswal MF, the monthly saving, invested amount and wealth created. Nobody shows a year-by-year table that opens into months.

### Child's education: fields on the three education sites
| Field | HDFC MF | Finnovate | Nippon India MF | We | Why |
|---|---|---|---|---|---|
| Cost of the course today | yes, preset by course (default ₹44,00,000 for Medical) | yes, "Education cost today" | yes, "Cost of education now" | **keep, whole course in today's money** | The one number the visitor knows |
| Years until the money is needed | yes, 1 year slider | child's current age and target education age | child's age and age when needed | **keep as "years until the course starts"** | One field instead of two ages |
| How long the course lasts | no (one lump) | no (one lump) | no (one lump) | **keep, new** | Fees are paid every year of the course, not once; all three sites ignore this |
| Fee inflation | fixed 7% shown as text | yes, default 10%, 0 to 15 | yes | **keep, Advanced** | The visitor's own number |
| Return | yes, 2% default | yes, 0 to 20% | yes | **keep, Advanced** | The visitor's own number |
| Already saved | no | yes, Advanced | yes | **keep** | "Am I on track" needs it |
| Planned monthly saving | no (it solves for the saving) | yes, Advanced | no | **keep** | Same |
| Child's name, course type preset | course type | no | child's name | **drop** | Not needed for a number; presets would be a hidden cost assumption |
| "Cost of delay" panel | no | yes | no | **drop** | Not asked; the visitor can change the years |

## Sample inputs and outputs
All live runs on 2026-12-23 unless stated.

**Motilal Oswal MF (accumulation only: target, years, savings, return gives the monthly saving):**
| # | Inputs | Site result | Hand check |
|---|---|---|---|
| A | target ₹2,00,00,000, 20 years, savings ₹10,00,000, return 10% | monthly ₹16,687, invested ₹50,04,987 | 10% a year divided by 12 each month and the deposit made at the end of each month: (2,00,00,000 − 10,00,000 × 1.008333^240) ÷ (((1.008333^240) − 1) ÷ 0.008333) = ₹16,687.5 |
| B | ₹1,00,00,000, 10 years, ₹10,00,000, 12% | ₹29,124, invested ₹44,94,862 | same formula |
| C | ₹5,00,00,000, 30 years, ₹10,00,000, 8% | ₹26,211, invested ₹1,04,36,071 | same formula |
| D | ₹3,00,00,000, 25 years, ₹20,00,000, 6% | ₹30,404, invested ₹1,11,21,318 | same formula |

**Finnovate (full plan).** Neutral run, everything extra set to zero: age 30, retire at 55, plan until 80, spending ₹1,00,000 and 100% continues, extra healthcare 0, annual extras 0, existing investments 0, monthly investment ₹25,000 with 0% yearly increase, return 11% before and 8% after retirement, inflation 6% and 6%, no pension or other income, reserve 0 months, no legacy. Site result: required ₹9.61 Cr, projected ₹3.94 Cr, funded 41%, shortfall ₹5.67 Cr, "money lasts until age 64 against plan to age 80", first retirement month ₹1,75,919 sustainable (₹40,989 in today's money), "about 19x first-year expense". Default run (healthcare ₹10,000, yearly increase 5%, reserve 12 months): required ₹10.6 Cr, projected ₹5.79 Cr, 55%, lasts until age 67. Printed example "Priya": age 35, ₹1,00,000 a month, retire 60, plan until 80, ₹25 lakh invested, ₹40,000 a month with step-up, 11% and 8%: needs ₹8.88 Cr, projected ₹11.1 Cr (125%), lasts to about 87.
Hand check of the neutral run (my script `fin3.js`): projected = 25,000 a month for 300 months at 11% ÷ 12 per month with end-of-month deposits = ₹3.940 Cr, equal to the site. Required = 12 × ₹1,00,000 × 1.06^25 paid at the end of each year, growing 6% a year, discounted at 8% a year over 25 years = ₹9.613 Cr, equal to the site. So Finnovate mixes a monthly nominal return on the saving side and yearly steps on the spending side.

**Groww (black box, four live runs; defaults age 25, spending ₹25,000):**
| Age | Monthly spending | Amount required | Monthly saving |
|---|---|---|---|
| 25 | ₹25,000 | ₹10,06,72,143 | ₹17,200 |
| 30 | ₹50,000 | ₹14,35,55,694 | ₹28,100 |
| 40 | ₹1,00,000 | ₹14,59,52,870 | ₹40,200 |
| 55 | ₹50,000 | ₹2,64,50,018 | ₹18,300 |
Groww's rates, retirement age and life expectancy are hidden (the page's printed example says 60, 70, 3% inflation, 7%), and the figures drift by a few rupees between reloads, so no hand check is possible. It is used for the field list and the "few questions" style only.

**HDFC Mutual Fund (education, one lump, default only):** duration 1 year, course Medical, cost ₹44,00,000, return 2%, inflation fixed 7%: total cost ₹47,08,000 (= 44,00,000 × 1.07), save ₹3,88,141 a month. **Finnovate education (printed):** ₹20 lakh at 10% inflation is about ₹52 lakh in 10 years and ₹84 lakh in 15 (hand: 20,00,000 × 1.1^10 = ₹51.9 lakh, × 1.1^15 = ₹83.5 lakh).

## Rules and rates
None. Retirement and education planning are projections, not rules of law. Returns, inflation, ages and costs are typed by the visitor. The shared Inflation on the page (default 6) is the Workspace assumption. No tax is taken out: the visitor's returns are used as typed and the page says so. No `checkedOn` constant is needed. EPF, NPS, PPF balances are simply part of "Already saved".

## Search titles
Pages that rank (web search 2026-12-23, "retirement calculator India"): Standard Chartered "inv scinvest retirement calculator", NISM "Retirement Planning Calculator" (now gone), ClearTax "retirement planning calculator" (gone), ICICI Prudential Life "Retirement Calculator - Retirement Planning Calculator in India", Finnovate "Retirement Calculator India: Are You On Track?", Groww "Retirement Calculator", Motilal Oswal MF "retirement planning calculator", Kotak, PNB MetLife. Ours: "Retirement and FIRE Calculator India — How Much Do I Need and Am I on Track?". For education: "Child education" is a goal inside the same page; its own phrase is covered in the page text and FAQ.

## Differences
Filled at step 6 (tests green, 47 of 47; the whole suite 1,906 of 1,906).
- **Convention:** ours turns the yearly return into a monthly rate by compounding and saves at the start of the month; Motilal Oswal MF and Finnovate divide the yearly rate by 12 and save at the end of the month. Same inputs, so ours asks for 5 to 10 percent more saving (R1 to R4: 18,333 / 30,773 / 28,172 / 31,514 against 16,687 / 29,124 / 26,211 / 30,404) and gets a lower corpus (R5: need 10.29 crore against 9.61 crore, will have 3.63 crore against 3.94 crore). Kept on purpose so this page agrees with the SIP, SWP and FD pages it is compared with; the page FAQ says so.
- **Spending steps:** Finnovate steps spending once a year; ours inflates it every month from today, so the first retirement month is a little higher on ours.
- **Fields we kept:** age, retire age, spending, saved, saving, returns before and after, end age, yearly increase of the saving. **Left out on purpose:** pension, rent or other income, a legacy amount, a lifestyle picker, a readiness percentage (all in the spec's out-of-scope list).
- **Education:** HDFC and Finnovate ask for the cost, the years until it starts and an inflation; ours adds the length of the course and spreads the cost over its years, because a course is paid year by year (R6 matches HDFC's one-fee figure ₹47,08,000 and Finnovate's ₹51,87,485 for ₹20 lakh at 10% for 10 years).
- **Spec note:** S24's saving needed is pinned as ₹18,858 in the spec; the exact value is ₹18,858.07 and the page rounds up to ₹18,859 (the test asserts 18,859).
