# Spec: Emergency fund (`emergency-fund`)
Step 2. Answers three questions in one page: how much to keep aside, how far along the visitor is, and when they get there at a given monthly saving. Five fields (one of them advanced), against four to five on the competitors. The visitor types the total they spend in a month; the page never asks for a list of expense types.

## Fields
The form is generated from the input schema. Start date, horizon, inflation and the tax slab are the Workspace's shared assumptions. The manifest sets `defaultHorizonYears: 2` so the page opens with a 24-month horizon, long enough for the default plan to finish (a first visit shows no horizon note).

| Field (key) | Unit | Default | Min | Max | Blank or zero | Shown when | Effect | Interactions |
|---|---|---|---|---|---|---|---|---|
| Monthly spending (`monthlySpend`; help: "Everything you spend in a month, including rent and EMIs.") | ₹ | 40,000 | 1 | 1,00,00,000 | Blank, 0 or below 1: inline message, no result | always | One amount; the fund is this times the months of cover | Times "Months of cover" gives the amount needed |
| Months of cover (`coverMonths`; help: "How many months of spending you want to keep aside, for example 6.") | months | 6 | 1 | 36 | Blank or outside 1 to 36: message, no result. Decimals as typed (4.5 is allowed) | always | The visitor's own choice, no warning that second-guesses it | Times "Monthly spending" gives the amount needed |
| Already saved (`alreadySaved`; help: "Money you have kept aside for this already. Type 0 if none.") | ₹ | 50,000 | 0 | 100 crore | Blank: message, never replaced by the default. 0 is valid: nothing saved yet | always | Where the fund starts; it also earns the return | At or above the amount needed: "already enough" (S3) |
| Monthly saving (`monthlySaving`; help: "What you can put in every month. Type 0 if nothing yet.") | ₹ | 10,000 | 0 | 1 crore | Blank: message. 0 is valid: no saving | always | Added at the start of every month until the fund is complete | 0 with a fund that grows on its own reaches the amount late or never (S4, S5) |
| Return on savings (`returnPct`; advanced; help: "What your savings earn a year, for example in a liquid fund or FD. 0 is allowed.") | % a year | 6 | 0 | 20 | Blank: message. 0 is valid | advanced section only | Interest earned each month on the whole fund | Works with the saving to decide the months |

Labels are exactly "Monthly spending", "Months of cover", "Already saved", "Monthly saving" and "Return on savings". Messages are the shared validation texts ("must be a finite number", "must be at least 1", "must be at most 100000000", limits printed as the shared validator prints them); tests match by pattern. Nothing is clamped silently; a blank is never replaced by its default. The result area shows no figures until every field is valid, never an old result. Min and Max are sanity limits that stop overflow, not a cap on the number of fields.

## Formula
- Needed amount T = Monthly spending × Months of cover.
- Monthly rate r = (1 + return ÷ 100)^(1/12) − 1 (the site's shared rule `monthlyRateFromAnnualPct`, an effective yearly rate turned into a monthly one). With a return of 0, r = 0.
- B(0) = Already saved. Each month m = 0, 1, 2, …: if B(m) is below T (by more than ₹0.005) the saving s goes in at the start of the month, B(m+1) = (B(m) + s) × (1 + r). Once B(m) is T or more, nothing more is added and B(m+1) = B(m) × (1 + r).
- **Months to reach** k = the smallest m with B(m) ≥ T − ₹0.005. k = 0 means the visitor already has enough. The search looks up to 600 months (50 years) ahead whatever the Workspace horizon; beyond that the answer is "not within 50 years". The last deposit is a full deposit, so B(k) may be a little above T.
- This is the same maths PGIM India uses (found by checking six of its live runs to the rupee, research.md): effective monthly rate, deposit at the start of the month.
- Months of cover now = Already saved ÷ Monthly spending, shown to one decimal (half up, ".0" dropped).
- Still to save = max(0, T − Already saved).
- Display: rupees in whole rupees with lakh grouping ("₹2,40,000"); months of cover to one decimal; durations as years and months ("1 year 6 months", "27 years", "11 months", "1 month"). No rounding inside the maths.

## Cashflows and timeline
- **Cashflows** (dated monthly, pre-tax): "Already saved" −Already saved at month 0 (only when above 0); "Monthly saving" −s at each month m from 0 to min(k, H) − 1 (only when s is above 0); "Fund balance" +B(H) at month H (kind "exit", always present, even when 0), where H is the Workspace horizon in months. After the fund is complete nothing more is saved and the balance keeps earning until H. Deposits never fall on month H or later.
- **Timeline:** B(m) for m = 0 to H, exactly H + 1 points; point 0 is Already saved.
- **Summary:** total invested = Already saved + deposits to month H; final value = B(H) (the exit); gain = B(H) − invested; XIRR and real value from the standard result (the shared solver is fine here, the rates are small). When Already saved and Monthly saving are both 0 the total invested is 0, the exit is 0, gain and real value read ₹0, and the shared comparison shows the XIRR rows as "n/a" (it does this itself when nothing goes out and comes back), never 0.00% (see Numbers that are n/a). Risk: low. Liquidity: 1 day (savings account, sweep FD or liquid fund).
- **After tax:** the interest (B(H) minus everything put in) is taxed at the Workspace slab at the horizon, like the FD's maturity: exit amount = B(H) − tax, tax = max(0, interest) × slab ÷ 100. The page states no tax figure of its own; the Compare card shows the after-tax view as for every calculator.
- **Breakdown** (non-empty; the page view does not list it; the tiles read from it, so on the page each figure appears once). Keys and labels: `needed` "Fund needed" (inr, T); `coveredNow` "Months covered now" (text, one decimal); `stillToSave` "Still to save" (inr); `reachIn` "Time to reach the fund" (text: "1 year 6 months", "already there", "not within 50 years"); `interest` "Interest earned by the horizon" (inr).
- **Warnings** (the result's `warnings` list, drawn by the shared card; the view never repeats them), only this one, with figures as plain rupees and months: "The fund is not complete within the H months you are looking at: at month H you have ₹X." It appears when k is above H or not found (and the fund is not already enough).
- **Headline** (one sentence above the detail, the only place the answer is stated). Cases checked in this order, M = "6 months" ("1 month" when exactly 1, "4.5 months" otherwise):
  1. Already enough: "You already have enough for 6 months of cover." (the months you already cover are in the "Covered now" tile, so the figure is not stated twice)
  2. Reached, saving above 0: "You will have 6 months of cover in 1 year 6 months."
  3. Reached, saving 0 (the money grows on its own): "Without saving more, you will have 6 months of cover in 27 years."
  4. Not reached, saving 0: "You are not saving anything, so you do not reach 6 months of cover."
  5. Not reached, saving above 0: "You will not reach 6 months of cover within 50 years at this saving."
  Under it, always one smaller line: "Each month's saving goes in at the start of the month and earns the return you typed."
- **Tiles** under the headline, read from the breakdown: "You need" (₹), "Covered now" (months, one decimal), "Still to save" (₹, "₹0" when enough).

## Year by month table
From the shared year-by-month component. Columns: "Saved in the year" (flow: deposits summed) and "Fund at year end" (balance: the last timeline point inside the calendar year). One row per month 0 to H − 1 (H rows), built as the SWP view builds its rows: the row for month m is labelled with the date of month m, "Saved in the year" for it is the deposit made at the start of month m and "Fund at year end" for it is timeline[m + 1]. Year rows are calendar years from the start date, so the first and last may hold fewer than 12 months. After the fund is complete, the months show 0 saved and the growing balance. Each year row opens into its months.

## Standard behaviours
- Invalid or out-of-range input: the shared inline message under the field (for example "must be at least 1"); the result area shows no figures; headline and tiles are replaced by the messages. Never an old result.
- Blank field: shown as an error with the same message, never replaced by its default. Nothing here is optional; "type 0 if none" is in the help of the two fields that may be 0.
- Advanced fields collapsed: only "Return on savings" is advanced; it uses its default 6 and the headline is the same with it collapsed (S1 is on defaults).
- Month labels: calendar month and year from the start date in the year-by-month table and the chart (a start on the 29th to 31st uses the last day of shorter months, as the shared date helper does).
- Boundaries: exactly the minimum, exactly the maximum and one step outside each are accepted or rejected as the schema says (spending 1 accepted and 0.99 rejected; 1,00,00,000 accepted and 1,00,00,001 rejected; months 1 accepted, 0.99 rejected, 36 accepted, 36.01 rejected; already saved 0 accepted, −1 rejected; saving 0 accepted, −1 rejected; saving above 1 crore rejected; return 0 and 20 accepted, −0.01 and 20.01 rejected). Rounding: rupees to the rupee, months to one decimal for display; test tolerance ₹1 on money and ₹0.005 on the reached test.
- Run-out or early end: n/a for a run-out. Early end: the fund completes before the horizon (saving stops, balance keeps earning, S1). Late end: the fund is not complete by the horizon (the exit is the balance at the horizon, a warning shows, S7).
- Numbers that are n/a: when Already saved and Monthly saving are both 0, nothing is put in, so the XIRR rows (before and after tax) read "n/a" in Compare, never 0 or NaN, and are not highlighted; gain and real value are ₹0. This is done by the shared comparison already (`isNotApplicable`); no contract change is needed. The page itself shows no return figure.

## Out of scope
Splitting spending by type; a "recommended months" or any warning on the months chosen; insurance or loan checks; adjusting months for income source or dependants; solving for the saving needed in N months (the competitor's direction; the visitor can adjust the saving and watch the answer); inflation of the target over time (the Workspace real value covers it); a lump sum added later; withdrawals.

## Scenarios
All scenarios run on a horizon of 24 months and the start date 2026-04-01 unless the line says otherwise. Defaults are: spending 40,000, months 6, already saved 50,000, saving 10,000, return 6.
- S1: Defaults: needed ₹2,40,000; reached after 18 months; headline "You will have 6 months of cover in 1 year 6 months."; tiles You need ₹2,40,000, Covered now 1.3 months, Still to save ₹1,90,000; balance at month 24 ₹2,50,312; cashflows −50,000 at month 0, 18 deposits of −10,000 at months 0 to 17, an exit of about +2,50,312 at month 24; 25 timeline points; no warning.
- S2: Already saved 0: reached after 23 months, headline "You will have 6 months of cover in 1 year 11 months."; Covered now 0 months; no "Already saved" cashflow row; 23 deposits.
- S3: Already saved 3,00,000: headline "You already have enough for 6 months of cover."; Covered now 7.5 months; Still to save ₹0; no deposits; balance at month 24 ₹3,37,080; breakdown `reachIn` "already there".
- S4: Monthly saving 0 (already saved 50,000), horizon 24: the money grows alone and reaches the amount after 324 months: headline "Without saving more, you will have 6 months of cover in 27 years."; the not-complete warning shows (balance at month 24 ₹56,180); no deposits.
- S5: Already saved 0 and saving 0: headline "You are not saving anything, so you do not reach 6 months of cover."; the not-complete warning shows (at month 24 you have ₹0); invested 0; the exit row is kept at 0; Compare shows "n/a" for the XIRR rows; no NaN.
- S6: Return 0 (advanced): reached after 19 months (50,000 + 19 × 10,000 = 2,40,000 exactly), headline "...in 1 year 7 months."; balance at month 24 ₹2,40,000; no interest.
- S7: Saving 1,000: reached after 115 months, headline "You will have 6 months of cover in 9 years 7 months."; at horizon 24 the warning "The fund is not complete within the 24 months you are looking at: at month 24 you have ₹81,696."; 24 deposits of 1,000.
- S8: Not reached in 50 years: spending 10,00,000, months 36, already saved 0, saving 1,000: headline "You will not reach 36 months of cover within 50 years at this saving."; the not-complete warning shows; finite numbers, no NaN; `reachIn` "not within 50 years".
- S9: Months of cover 1 (minimum, spending 40,000, saved 0, saving 10,000): needed ₹40,000, reached after 4 months, headline "You will have 1 month of cover in 4 months."
- S10: Months of cover 36 (maximum): accepted; months 36.01 rejected; months 0.99 rejected.
- S11: Months 4.5 (decimal): needed ₹1,80,000; headline "You will have 4.5 months of cover in 1 year 1 month." (reached after 13 months, the other fields at their defaults).
- S12: Spending boundaries: 1 accepted, 0.99 rejected, 1,00,00,000 accepted, 1,00,00,001 rejected.
- S13: Already saved −1 rejected, 0 accepted, 100 crore accepted, above rejected. Saving −1 rejected, 1 crore accepted, above rejected. Return −0.01 and 20.01 rejected, 0 and 20 accepted.
- S14: Already saved exactly equal to the amount needed (2,40,000): "already enough" (k = 0). Already saved 1 rupee below (2,39,999) with saving 10,000: reached after 1 month.
- S15: Blank in each of the five fields: message, no result, never the default; out-of-range values (spending 0, months 0, return 21): messages, no result, no NaN.
- S16: Decimals: spending 40,000.50, months 6, already saved 49,999.50, saving 9,999.75 accepted and used as typed: needed ₹2,40,003, reached after 18 months.
- S17: Reference B (PGIM India sample B): spending 10,000, months 6, saved 0, saving 19,626, return 12, horizon 12: reached after 3 months (60,000 needed); with saving 19,625 it takes 4 months (19,625 is ₹0.20 short of ₹19,625.20).
- S18: Reference C (PGIM India sample C): spending 40,000, months 6, saved 0, saving 18,800, return 12: reached after 12 months; with 18,799 it takes 13.
- S19: Fund complete exactly at the horizon (saved 0, saving 10,000 at 0%, spending 40,000, months 6, horizon 24 months): 24 deposits of 10,000, exit 2,40,000 at month 24, no warning. In compute with a horizon of 23 months (the page's horizon box takes whole years, so this is checked in compute only) the warning shows.
- S20: Horizon longer than the plan (horizon 60): deposits stop at month 18 (S1 inputs), the balance keeps earning to month 60, 61 timeline points, exit at month 60, no warning.
- S21: After tax (tax slab 30): interest = B(H) minus all money put in; the after-tax exit equals B(H) minus 30% of that interest; with return 0 the tax is 0.
- S22: Compare with an FD on the same horizon: every metric row filled; the FD and the emergency fund line up on month 0; no NaN; both are low risk, so the risk row has no highlight, and the FD's longer tenure or higher rate wins the value rows as the numbers say.
- S23: Compare with four others (FD, SIP, SWP, CAGR) and a second emergency fund card with different inputs: 6 values in every row, no n/a where a number belongs, a card with nothing invested (S5) shows n/a for the XIRR rows and is not highlighted there.
- S24: Share link: a Workspace with an emergency fund card (spending 55,000, months 9, saved 1,20,000, saving 15,000, return 7) serialises and parses back to the same five inputs.
- S25: Year-by-month table: the default result has H = 24 months, 3 calendar years (April 2026 start: 2026, 2027, 2028); each year row opens into at most 12 month rows; the first year opens into 9 months (April to December) with the deposits and balances of those months; the start date is fixed by the test.
- S26: Mobile: the page at 360 and 390px has no sideways scroll, 16px fields, 44px taps, the answer visible without scrolling past the form twice.
- S27: Extreme values (spending 1,00,00,000, months 36, already saved 100 crore, saving 1 crore, return 20): finite numbers, no overflow of the layout, headline is case 1 or 2.
- S28: Real value: at inflation 6 the real value of the exit is the exit amount discounted by 6% for H months.
- S29: Warning wording and figures: S7's warning names ₹81,696 and 24 months, and is not repeated in the view (the view prints it zero times).
- S30: Believable-range check on the headline: for the defaults and for the PGIM samples the months to reach are between 1 and 600 and the balance at that month is at least T − ₹0.005 and, when k is above 0, at most (T + saving) × (1 + r).
- S31: Tax slab 0 at the Workspace: after-tax exit equals the pre-tax exit. Tax slab 30 with return 20 beside an FD: the after-tax view fills every row.
- S32: Start date 2026-01-31: month labels use the last day of shorter months (28 February 2026), the table rows and cashflow dates agree.
- S33: The fund is reached at exactly month 600: spending 1,00,000, months 6, already saved 0, saving 1,000, return 0 (T = 6,00,000 = 600 × 1,000): headline "You will have 6 months of cover in 50 years."; with saving 999 it is not reached and the headline is case 5.
