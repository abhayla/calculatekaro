# Spec: Retirement / FIRE, with child's education as a second goal
Step 2. id `retirement-fire`, name "Retirement and FIRE", own page `/retirement-calculator/`, category Investing, `securitiesExposure: true`, `defaultHorizonYears: 40` (the largest horizon the Workspace allows), icon 🏖️. Comparable in Compare (it returns the standard result). One calculator with a goal picker: the visitor chooses **Retirement** (default) or **Child's education**, and sees only the fields of that goal.

The page answers two questions, each in one sentence: "How much do I need, and am I on track?" (retirement) and "How much will the course cost, and am I on track?" (education).

## One engine for both goals
Both goals are the same shape, so one pure engine (`planFrom(inputs, globals)` in `src/calculators/retirement-fire/plan.ts`) serves both and a goal only builds its list of payments:
1. **Saving phase:** `T` months from the start date. Money already saved grows; a monthly saving goes in at the start of each month; the balance then earns the monthly rate.
2. **Goal date:** month `T`. The balance on that date is "what you will have".
3. **Payment phase:** a list of payments (month offset after the goal date, amount in the rupees of that date). Each payment is taken at the start of its month; what is left earns the monthly rate.
- **Monthly rate** from a yearly return in %: `(1 + r/100)^(1/12) − 1` (the site's `monthlyRateFromAnnualPct`). The same rule turns inflation into monthly price growth: a price today `P` is `P × (1 + i/100)^(months/12)` after `months`.
- **What you need** at the goal date = Σ payment ÷ (1 + monthlyRateAfter)^offset, that is the money which, earning the after-goal return, pays every payment and ends at zero.
- **Monthly saving needed** (the monthly saving, under the same yearly increase, that makes "what you will have" equal "what you need"): `(need − saved × G) ÷ F`, never below 0, where `G = (1 + rb)^T` and `F = Σ_{t=0}^{T−1} (1 + step)^floor(t/12) × (1 + rb)^(T−t)`. n/a when `T = 0`.
- **Money lasts:** run the payments from "what you will have". The first payment the balance cannot pay in full (shortfall bigger than ₹0.005) ends it; the months paid before that give the "lasts until" age (retirement) or the number of fully paid years (education).
- **Tolerance:** two amounts are equal when they differ by at most ₹0.005 (one constant `TOLERANCE_RUPEES` for "have ≥ need", "enough already" and "can pay a payment").

## Fields
Ages and years may be decimals ("as typed"); months are `round(years × 12)`. `T = round(max(0, retireAge − age) × 12)`. Fields of the other goal are hidden (`showWhen`) and never block the result.

| Field (key) | Label (unit) | Default | Min | Max | Shown when | Help text |
|---|---|---|---|---|---|---|
| `goal` | What are you planning for? (select: Retirement, Child's education) | Retirement | | | always | "Pick one. Each has its own few questions." |
| `age` | Your age now (years) | 30 | 18 | 80 | goal = retirement | "Your age today." |
| `retireAge` | Retire at age (years) | 60 | 18 | 90 | goal = retirement | "Type your own age; 40 gives early retirement. The same as your age means retiring now." |
| `spend` | Monthly spending (₹) | 50,000 | 1 | 1,00,00,000 | goal = retirement | "What you spend in a month today, in today's rupees. We grow it with inflation to the year you retire." |
| `saved` | Already saved for retirement (₹) | 10,00,000 | 0 | 1,000 crore (10,000,000,000) | goal = retirement | "EPF, PPF, NPS, mutual funds and the like. Type 0 if none." |
| `saving` | Monthly saving (₹) | 20,000 | 0 | 1,00,00,000 | goal = retirement | "What you put away every month. Type 0 if nothing yet." |
| `returnBefore` | Return until you retire (% p.a.) | 10 | −20 | 40 | goal = retirement, Advanced | "What your money earns a year while you save." |
| `returnAfter` | Return after you retire (% p.a.) | 7 | −20 | 40 | goal = retirement, Advanced | "What your money earns a year while you spend it, usually safer, so lower." |
| `endAge` | Money must last until age (years) | 85 | 30 | 110 | goal = retirement, Advanced | "The age you want your money to last till." |
| `eduCost` | Cost of the whole course today (₹) | 20,00,000 | 1 | 100 crore (1,000,000,000) | goal = education | "Fees for the whole course in today's rupees. We split it equally over the years of the course." |
| `eduStartsIn` | Years until the course starts (years) | 10 | 0 | 30 | goal = education | "Type 0 if it starts now." |
| `eduYears` | The course lasts (years) | 4 | 1 | 10 | goal = education | "A part year counts as a full year of fees." |
| `eduSaved` | Already saved for it (₹) | 2,00,000 | 0 | 100 crore | goal = education | "Type 0 if none." |
| `eduSaving` | Monthly saving (₹) | 15,000 | 0 | 1,00,00,000 | goal = education | "Type 0 if nothing yet." |
| `eduReturn` | Return on savings (% p.a.) | 10 | −20 | 40 | goal = education, Advanced | "What your money earns a year, before and during the course." |
| `eduFeeRise` | Fees rise by (% p.a.) | 8 | 0 | 30 | goal = education, Advanced | "How much the course fee goes up each year." |
| `stepUpPct` | Increase the saving every year by (%) | blank (none) | 0 | 50 | always, Advanced, optional | "Raises the monthly saving by this % after every 12 months. Leave blank for none." |

- Fields behave as the shared schema validator does: a blank number gives "must be a finite number", below the minimum "must be at least N", above the maximum "must be at most N"; nothing is clamped and a blank is never replaced by its default. `stepUpPct` is optional: blank means `null` and means 0%.
- Inflation is **not** a field: the model uses the shared Inflation of the Workspace (the page's "Shared assumptions", default 6%, and a card's own override in Compare). One inflation for the page, one place to change it. The page says so in one line under the answer ("Prices rise 6% a year (set under Shared assumptions)"). Education fees have their own rise (`eduFeeRise`) because a course fee is a different price from everyday spending.
- Advanced fields are collapsed by default and use their defaults; the headline is the same collapsed or open.
- Tax: none is taken out. Returns are the visitor's own numbers; the after-tax layer equals the pre-tax layer, and the page says "Returns are used as you typed them; no tax is taken out."

## Retirement model
- `T` as above. `N = round(max(0, endAge − retireAge) × 12)` months of spending. Payment `m` (m = 0..N−1) is `spend × (1 + inflation/100)^((T + m)/12)` at offset `m`, so spending inflates every month from today.
- `rb = returnBefore`, `ra = returnAfter`. Step-up: the saving in month `t` is `saving × (1 + stepUpPct/100)^floor(t/12)`.
- **Retiring now:** `retireAge ≤ age` gives `T = 0`: no saving phase, "what you will have" is `saved`, the monthly saving needed is n/a, and nothing is said about the monthly saving. A `retireAge` below `age` is treated as retiring now, with no error (the shown inputs are exactly what was typed).
- **Nothing to fund:** `endAge ≤ retireAge` gives `N = 0`, need 0.

## Education model
- `T = round(eduStartsIn × 12)`. `C = max(1, ceil(eduYears − 1e-9))` yearly fees. Fee `k` (k = 0..C−1) is `eduCost ÷ C × (1 + eduFeeRise/100)^((T + 12k)/12)` at offset `12k` (the start of course year `k + 1`). The return `eduReturn` applies before the goal date and between fees.
- **Course starts now:** `eduStartsIn = 0` gives `T = 0`; the first fee is due on the start date out of `eduSaved`.

## Headline (one sentence above the detail, also what the phone bottom bar shows)
Amounts are written "₹7.68 crore", "₹45.5 lakh", "₹62,000" (crore from ₹1,00,00,000, lakh from ₹1,00,000, else grouped rupees; at most 2 decimals, trailing zeros dropped). "Today's money" is future ÷ (1 + inflation/100)^(T/12). `<age>` is a whole number: the age as typed, rounded to the nearest whole year (`Math.round`). Retirement cases, tested in this order:
1. `N = 0` (endAge ≤ retireAge): "Your plan ends at age <endAge>, before you retire at <retireAge>, so there is nothing to fund."
2. Enough without saving more (`saved × G ≥ need − tolerance`) and `T > 0`: "You already have enough: what you have saved grows to ₹<saved at goal> by age <retireAge>, and you need ₹<need> (₹<need today> in today's money)."
3. `T = 0` and `saved ≥ need − tolerance`: "You can retire now: you have ₹<saved> and need ₹<need> to last until age <endAge>."
4. `T = 0` and short: "You need ₹<need> to retire now and have ₹<saved>; the money lasts until about age <lastsAge>, not <endAge>."
5. On track (`have ≥ need − tolerance`): "You are on track: you will have ₹<have> at age <retireAge> and need ₹<need> (₹<need today> in today's money)."
6. Short: "You will have ₹<have> at age <retireAge> but need ₹<need> (₹<need today> in today's money); your money lasts until about age <lastsAge>, not <endAge>." `lastsAge` = `retireAge + months paid ÷ 12`, rounded down to a whole age.
A second caption line under the headline (not part of the bar text): short with `T > 0`: "Save ₹<saving needed> a month to be on track." (saving needed rounded up to the next rupee; if the typed saving is 0 the sentence is the same); on track and not "enough without saving": "You could save as little as ₹<saving needed> a month and still be on track." (rounded up); enough: no second line.
Education cases: 
1. `T = 0` and `eduSaved ≥ need`: "You already have enough: you have ₹<saved> and the course needs ₹<need>."
2. `T = 0` and short: "The course needs ₹<need> and you have ₹<saved>; it covers <n> of the <C> years."
3. `T > 0` and `eduSaved × G ≥ need`: "You already have enough: what you have saved grows to ₹<saved at goal> by the time the course starts, and you need ₹<need>."
4. On track: "You are on track: you will have ₹<have> when the course starts and need ₹<need> for the fees."
5. Short: "You will have ₹<have> when the course starts but need ₹<need> for the fees; it pays <n> of the <C> years." Second line when `T > 0`: "Save ₹<saving needed> a month to be on track."
`n` = fees paid in full before the first unpaid fee. "Short" and "on track" use the same tolerance.

## What the page shows
- Headline, second line (above), then one caption: "Rupee amounts are for the year they happen in. Today's money removes <inflation>% a year of price rise. Returns are used as you typed them; no tax is taken out." and for retirement the inflation line described above.
- **Three tiles.** Retirement: "You need at <retireAge>" (value ₹<need>, sub "₹<need today> in today's money"), "You will have at <retireAge>" (value ₹<have>), "Spending in your first month" (value ₹<first payment> a month, sub "₹<spend> in today's money"). Education: "You need when it starts" (₹<need>), "You will have" (₹<have>), "First year's fee" (₹<fee 1>, sub "₹<eduCost ÷ C> in today's money"). Tile values use the same short format as the headline. In the `T = 0` retirement case "You need at <retireAge>" becomes "You need now" and no "in today's money" sub-line is shown (it equals the amount).
- **Year table** (shared `YearMonthTable`): columns "Saved in the year" (flow), "Taken out in the year" (flow) and "Corpus at year end" (balance); one row per calendar year of the **whole plan** from the start date (saving phase plus payment phase), each year opening into its months. The table is built from the plan's own month-by-month balances (`plan.ts`), not cut at the Workspace horizon, so the answer and the table always agree; the standard result below is cut at the horizon.
- Compare and the bottom answer bar: see below.

## Cashflows and timeline (standard result)
Cut at the Workspace horizon `H` months (default 40 years; the Workspace allows 1 to 40).
- Cashflows: month 0: "Already saved" (−saved, if > 0). Months `t < min(T, H)`: "Monthly saving" (−deposit). Payment months `T + offset < H`: "Retirement spending" / "Course fee" (+amount actually paid; less than planned in the month the money runs out, 0 after). Last: the balance at the horizon as an exit lump, kind exit, label "Money left" (always present, may be 0).
- Timeline: month `t` = balance after `t` months (t = 0..H); month 0 is `saved`. Money in the payment phase is the balance before that month's payment, matching the cashflow rule in SWP.
- Summary: derived by the shared builder. Risk medium, liquidity 3 days. After-tax layer equals pre-tax.
- Breakdown (non-empty, in this order): "Needed at the goal date" (inr), "Needed, in today's money" (inr, retirement only), "You will have at the goal date" (inr), "Gap" (inr, 0 when on track), "Monthly saving needed" (inr, text "n/a" when `T = 0`), "Money lasts" (text: "until about age 78" / "all <C> years" / "to age 85" / "course starts now"...). Warnings: none (the headline carries the message).

## Standard behaviours
- **Invalid or out-of-range input:** the shared form shows the validator message under the field ("must be at least 18", "must be at most 80"); the result area shows no result and keeps nothing from the earlier value (shared Workspace behaviour). A hidden field of the other goal never shows an error.
- **Blank field:** a blank required number is an error ("must be a finite number"), never the default; blank `stepUpPct` is allowed and means none.
- **Advanced collapsed:** the Advanced fields use their defaults (returns 10 and 7, end age 85, education return 10 and fee rise 8, no increase); a message about an Advanced field is only visible after opening it, as everywhere on the site. The headline with Advanced collapsed equals the headline with it open at the same values.
- **Month labels:** calendar month and year from the start date in the table (e.g. Jan 2027); ages are not shown in the table.
- **Boundaries:** exactly the minimum or maximum is accepted; one step outside is rejected (S27, S28). Money is shown to the whole rupee, rounded half up by `Math.round`; the tolerance is ₹0.005 (tests use ₹1 for amounts and 1e-6 for ratios); needed monthly saving is rounded **up** to the next rupee for display (so saving that amount is on track), with `ceil(x − 1e-9)`.
- **Run-out or early end:** when money runs out the last payment is only what is left, later payments are 0, the balance stays 0 (never negative), the headline says until about which age (or how many years) and the table shows zero "Taken out" and a zero balance for the rest of the plan.
- **n/a numbers:** monthly saving needed is "n/a" when `T = 0`; Compare shows return and XIRR as n/a when nothing was invested or nothing came back (shared rule). Never 0 or NaN.

## Year-by-month table
Columns: "Saved in the year" (flow, sum of the monthly saving and the month-0 amount already saved is **not** counted: only monthly savings), "Taken out in the year" (flow), "Corpus at year end" (balance, the balance after the year's last month). A year opens into its (up to 12) months using the same three columns.

## Out of scope
Tax on returns or withdrawals, pension, rent or other income, healthcare extras, a reserve, a legacy amount, a "lifestyle" picker, a child's age, course presets, a cost-of-delay panel, a readiness percentage, an annuity from NPS, saving for two goals at once (the visitor runs the page twice or adds it twice in Compare), the old tax regime.

## Scenarios
Defaults: retirement (age 30, retire 60, spending ₹50,000, saved ₹10,00,000, saving ₹20,000, returns 10 and 7, end age 85, shared inflation 6, start 2027-01-01, horizon 40 years); education (₹20,00,000, starts in 10 years, 4 years, saved ₹2,00,000, saving ₹15,000, return 10, fee rise 8). Reference numbers come from an independent script (`ref.js`, `refedu.js`) that follows the formulas above; the finished tests re-derive them.
- S1: defaults, retirement. T = 360, N = 300; need ₹7,68,17,453 (₹1,33,74,697 in today's money); will have ₹5,90,35,257; first month spending ₹2,87,175; saving needed ₹28,553 (28,552.04 rounded up); money lasts 224 months, until about age 78 (60 + 224/12 = 78.67, rounded down to 78). Headline case 6 with the second line "Save ₹28,553 a month to be on track."
- S2: on track (saving ₹30,000, rest default).
- S3: already enough without saving more: saved ₹5,00,00,000, saving 0 (will have ₹87,24,70,113 at 60); headline case 2.
- S4: retiring now, enough: age 60, retire 60, saved ₹2,00,00,000; need ₹1,33,74,697 (spending ₹50,000 today, end 85); headline case 3.
- S5: retiring now, short: age 60, retire 60, saved ₹10,00,000; need ₹1,33,74,697, lasts 20 months, until about age 61; headline case 4; monthly saving needed n/a.
- S6: retire age below age (age 50, retire at 45) behaves as retiring now (same result as age 50, retire 50).
- S7: endAge ≤ retireAge (retire 60, end 60): headline case 1, need 0, cashflows only saving and the exit.
- S8: return after below inflation (returnAfter 3, inflation 6): need ₹12,58,60,133, saving needed ₹52,139; money lasts 167 months.
- S9: both returns 0 and inflation 0: need = 50,000 × 300 = ₹1,50,00,000; will have 10,00,000 + 20,000 × 360 = ₹82,00,000; money lasts 164 months.
- S10: yearly increase 10%: will have ₹13,77,60,207; headline case 5 (on track); the second line "You could save as little as ₹9,870 a month and still be on track."
- S11: monthly saving 0: will have ₹1,74,49,402, lasts 62 months, saving needed ₹28,553.
- S12: shared inflation 0 in the Workspace: need = 50,000 × annuity at 7% only (smaller than S1).
- S13: horizon shorter than the saving phase (horizon 10 years, T = 360): no spending in the result, exit = balance at month 120, headline unchanged from S1.
- S14: horizon longer than the plan (age 70, retire 70, end 80 = 10 years, horizon 40): payments end at month 120, the exit lump is the leftover (possibly 0), the timeline is flat afterwards.
- S15: decimal ages (age 30.5, retire 60.5): T = 360 same as S1.
- S16: retire early (FIRE): age 30, retire 40, saving ₹60,000, end 85: headline case 5 or 6 per the numbers.
- S17: money runs out in the first month (saved 0, saving 0, retire now age 60 = retire 60): will have 0, lasts 0 months, headline case 4 "until about age 60".
- S18: a very large spending (₹1,00,00,000 a month) and max inflation 30%: finite numbers, no NaN, table stays inside the card.
- S19: defaults, education. T = 120, C = 4; fees ₹10,79,462, ₹11,65,819, ₹12,59,085, ₹13,59,812; need ₹42,01,511; will have ₹35,40,612; saving needed ₹18,281; pays 3 of 4 years; headline case 5 with the second line.
- S20: education on track (eduSaving 20,000 and eduSaved 2,00,000: have ≥ need).
- S21: education enough already: eduSaved ₹50,00,000, saving 0.
- S22: course starts now (eduStartsIn 0): need ₹19,46,113, have ₹2,00,000, pays 0 of 4; headline case 2; saving needed n/a.
- S23: course lasts 1 year (one fee of the whole cost, inflated).
- S24: part year, eduYears 2.5: 3 fees of ₹cost/3.
- S25: fee rise 0 and return 0: fees ₹5,00,000 × 4, need ₹20,00,000, have ₹20,00,000 exactly: on track (tolerance).
- S26: education with a yearly increase of 10%.
- S27: every field at its minimum and every field at its maximum (both goals): accepted, finite results.
- S28: every field one step below the minimum / above the maximum: rejected with the validator message; blank of every required number: "must be a finite number".
- S29: goal switch: leftover invalid value in a hidden goal's field never blocks; switching back shows the typed values again.
- S30: Advanced collapsed vs open gives the same headline (both goals).
- S31: shared link round trip: a Workspace with this calculator twice (retirement and education) reopens with the same inputs and results.
- S32: Compare: with FD, with four others, and a second card; FD auto-link: the FD keeps its own typed inputs; metrics, winner highlight, overlaid chart and cashflow table fill; return and XIRR n/a when nothing was invested.
- S33: year table opens into months: the first year row opens to its (≤ 12) months, and the last balance of the plan equals the plan's final balance; the table runs to the end of the whole plan even when the horizon is shorter.
- S34: phone view at 360 and 390 px: no sideways scroll, 16px inputs, 44px taps, the headline visible without scrolling past the form twice.
- S35: month-end start date (2027-01-31) keeps month labels correct.
