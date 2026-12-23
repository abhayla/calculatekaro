# Research: Emergency fund
Step 1 of docs/roadmap/LOOP.md. Wave 2, rank 8. The visitor wants to know three things: how much to keep aside, how far along they are, and when they will get there at a given monthly saving.

## Sources
| Site | URL | Opened on | Live run or printed example |
|---|---|---|---|
| 1. Fi Money | https://fi.money/calculators/emergency-funds-calculator | 2026-12-23 | live run |
| 2. Finnovate | https://www.finnovate.in/emergency-fund-calculator | 2026-12-23 | live run |
| 3. PGIM India (Money and Me) | https://www.pgimindia.com/moneyandme/calculator/emergency-fund-calculator | 2026-12-23 | live run |
| not usable. Acko | https://acko.com/calculators/emergency-fund-calculator | 2026-12-23: the page answers "404 - Sorry, the page doesn't exist", dropped |

How the sample inputs were run: all three were opened in a real Chrome browser (the user's own Chrome, through the browser tool, in a tab of my own). On Fi Money and PGIM India the field values were set by a script that fires the page's own input events, then the result text was read from the page. Finnovate formats its rupee boxes as you type and keeps what was typed earlier in the browser, so it was typed with real key presses; one attempt appended to the saved number and showed a nonsense amount (₹40000441000000 crore), which is a bug on their side, so after clearing the site's saved data only clean runs are recorded (samples A and D). Nothing was submitted and no contact form was touched.

## Fields
| Field | Fi Money | Finnovate | PGIM India | We | Why |
|---|---|---|---|---|---|
| Monthly expenses (₹) | yes, "Monthly essential expenses (Rent, EMIs, groceries, etc.)", ₹5,000 to ₹5,00,000, default 40,000 | yes, three boxes: essential monthly expenses, monthly EMIs, essential annual expenses (optional) | yes, one box, "Living expenses per month (including utility bill payment, insurance premium, EMI, & investments)", ₹500 to ₹10 lakh, default 10,000 | **keep, one box** | One amount the visitor already knows. Finnovate splits one concept into three boxes, which the simplicity rules forbid |
| Months of cover | no, the site decides (10 months for a self-employed person with one dependant, 9 with two earners) | no, shows 3, 6, 9 and 12 months side by side | yes, 3 to 12 months, default 6 | **keep, typed by the visitor** | The visitor's own choice, no warning that second-guesses it |
| Income source (salaried / self-employed) | yes, changes the months | no | no | **drop** | It silently changes the answer; the visitor can type the months they want instead |
| People who depend on you; earners in the household | yes, two sliders that change the months | no | no | **drop** | Same reason: they only move the number of months, which the visitor can type |
| What you already have saved (₹) | no | yes, "Emergency-ready money", shows months already covered | no | **keep** | The question "how far along am I" needs it |
| Monthly saving (₹) | no | yes, "Monthly amount you could add", then "time to reach" | no (it solves for the saving instead) | **keep** | The question "when will I get there" needs it |
| Return on savings (% a year) | no | no | yes, 1% to 12%, default 12 | **keep as an advanced field** | Savings sit in a liquid fund, FD or savings account and earn something; 0 is allowed |
| In how many months to build it | no | no | yes, 1 to 12 months | **drop as an input** | We answer the other way round: from the saving to the months. Fewer fields, same relation |
Outputs seen: Fi Money one line, "Your ideal emergency fund is ₹4.00L". Finnovate the cover in months, the 3, 6, 9 and 12 month amounts and a tick for each one the current buffer covers, plus a time estimate. PGIM India the monthly saving needed and the amount needed, with a chart. None shows a year-by-year table.
Not built: insurance or loan checks, an income-source adjustment, a split of expenses by type, a "recommended number of months" (the visitor chooses the months and nothing second-guesses it).

## Sample inputs and outputs
Live runs on 2026-12-23. The sites answer slightly different questions, so each sample is run where the site accepts it.
| # | Inputs | Fi Money | Finnovate | PGIM India | Hand check |
|---|---|---|---|---|---|
| A | Expenses ₹40,000, 6 months of cover | 10 months by its own rule: ₹4.00L (no months input) | 6-month amount ₹2.4 L | needed ₹2,40,000 | 40,000 × 6 = ₹2,40,000 |
| B | Expenses ₹10,000, 6 months, build in 3 months at 12% a year | n/a | n/a | monthly saving ₹19,625, fund ₹60,000 | ₹60,000 ÷ (((1.12^(3/12) − 1) ÷ (1.12^(1/12) − 1)) × 1.12^(1/12)) = ₹19,625.20 |
| C | Expenses ₹40,000, 6 months, build in 12 months at 12% | n/a | n/a | ₹18,799, fund ₹2,40,000 | ₹18,799.20 by the same formula |
| D | Expenses ₹40,000, 6 months, already saved ₹50,000, saving ₹10,000 a month, no return | n/a | 6-month amount ₹2.4 L, available ₹50,000 (21%), still to reach ₹1.9 L, "about 19 months" | n/a | (2,40,000 − 50,000) ÷ 10,000 = 19 months. Finnovate pays no interest, so ours matches only with the return set to 0 (scenario S6); at our default 6% the same plan takes 18 months |
Other live runs. Fi Money: ₹60,000 gives ₹6.00L, ₹1,00,000 gives ₹10.00L, ₹40,000 with 3 dependants ₹4.40L, ₹40,000 with 2 earners ₹3.60L. PGIM India: ₹40,000, 6 months, build in 6 months at 6% needs ₹39,325 (hand ₹39,324.59); ₹25,000, 3 months, 1 month at 1% needs ₹74,938 (hand ₹74,937.84); ₹1,00,000, 12 months, 12 months at 12% needs ₹93,996 (hand ₹93,996.02); ₹40,000, 6 months, 3 months at 12% needs ₹78,501 (hand ₹78,500.80).
How PGIM India's maths works (found by checking all six runs against the hand formula, all six match to the rupee): the yearly rate is an effective yearly rate turned into a monthly rate, (1 + rate)^(1/12) − 1, and each deposit is made at the start of the month. This is the same monthly-rate rule as the rest of this site (`monthlyRateFromAnnualPct`). We use the same rule, so our monthly saving and months-to-reach agree with PGIM's.

## Rules and rates
None. An emergency fund is a rule of thumb, not a law: the number of months is the visitor's choice (3 to 12 months is the range all three sites use; we allow 1 to 36). The savings return is typed by the visitor. Tax on the interest is the Workspace tax slab, as for the FD; no rate is kept in this calculator, so no `checkedOn` constant is needed.

## Search titles
Pages that rank (web search 2026-12-23, query "emergency fund calculator India"): "emergency calculator" (Standard Chartered), "Emergency Fund Calculator India" (Finnovate), "Emergency Funds Calculator" (Fi Money), "Emergency Fund Calculator" (Acko, gone), "HOW MUCH WE MIGHT NEED IN EMERGENCY" (PGIM India), "Emergency Fund Calculator: Check How Much Emergency Savings You Need" (LoansJagat). Ours: "Emergency Fund Calculator India — How Much to Save and By When", with the compare-with-FD angle (the same plan can be put beside an FD or a liquid-fund SIP).

## Differences
Step 6, 2026-12-23. Ours (`monthsToReach`, the timeline) against the sites:
| Sample | Ours | Site | Who is right |
|---|---|---|---|
| A (₹40,000 × 6) | needed ₹2,40,000 | Finnovate ₹2.4 L, PGIM ₹2,40,000 | All agree |
| B (PGIM: ₹19,625 for ₹60,000 in 3 months at 12%) | ₹19,626 gets there in 3 months, ₹19,625 takes 4 | PGIM shows ₹19,625 | PGIM rounds ₹19,625.20 down to the rupee, so ₹19,625 is ₹0.20 short; same maths |
| C (PGIM: ₹18,799 for ₹2,40,000 in 12 months at 12%) | ₹18,800 gets there in 12 months, ₹18,799 takes 13 | PGIM ₹18,799 | Same rounding, same maths |
| D (Finnovate: about 19 months) | 19 months at return 0; 18 months at our default 6% | Finnovate pays no interest | Both right for what they assume; we show the return as a field |
Other PGIM runs (₹39,325, ₹74,938, ₹93,996, ₹78,501): our months match when ₹1 is added, ₹2 less takes longer. Differences on purpose: the visitor types the months of cover (Fi Money decides them from income source and dependants); the answer is the time to reach the fund at a given saving (PGIM asks for the time and solves the saving); an already-enough fund and a saving of 0 get their own plain sentence.
