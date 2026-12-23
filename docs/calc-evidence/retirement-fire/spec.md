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
- **Money lasts:** run the payments from "what you will have". The first payment the balance cannot pay in full (shortfall bigger than the tolerance below) ends it; the months paid before that give the "lasts until" age (retirement) or the number of fully paid years (education).
- **Tolerance:** two amounts are equal when they differ by at most `max(0.005, 1e-9 × the larger amount)` rupees (one function `closeEnough` for "can pay a payment", "have ≥ need" and "enough already"). Whether the plan is on track is decided by the same payments run that gives the age or years money lasts: short means a payment was not paid in full. The closed form (need, saving needed) only supplies amounts.
- **Convention, said plainly:** this site turns a yearly return into a monthly rate by compounding (as SIP, SWP and FD do) and money goes in at the start of the month. Motilal Oswal MF and Finnovate divide the yearly rate by 12 and deposit at the end of the month, so for the same inputs their monthly saving needed is 5 to 10 percent lower and their corpus higher (research.md, reference cases R1 to R5). Neither is wrong; we keep the site's own rule so this page agrees with the SIP and FD pages it is compared with.

## Fields
Ages and years may be decimals ("as typed"); months are `round(years × 12)`. The **retiring age used** is `max(retireAge, age)`. `T = round((retiring age used − age) × 12)`. Every headline, tile, caption and table label prints the retiring age used. Fields of the other goal are hidden (`showWhen`) and never block the result.

| Field (key) | Label (unit) | Default | Min | Max | Shown when | Help text |
|---|---|---|---|---|---|---|
| `goal` | What are you planning for? (select: Retirement, Child's education) | Retirement | | | always | "Pick one. Each has its own few questions." |
| `age` | Your age now (years) | 30 | 18 | 80 | goal = retirement | "Your age today." |
| `retireAge` | Retire at age (years) | 60 | 18 | 90 | goal = retirement | "Type the age you want to stop working. The same as your age means retiring now." |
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

## Plan length
The **plan months** `P` is the number of months the page covers: retirement `P = T + N`; education `P = T + 12 × C` (the saving phase plus the whole course, so the last year's fee month is followed by 11 months of balance). The year table has one row for each month 0 to `P − 1`; the horizon caption compares `P` with the Workspace horizon; "no table" means `P = 0`.

## Retirement model
- `T` as above. `N = round(max(0, endAge − retiring age used) × 12)` months of spending. Payment `m` (m = 0..N−1) is `spend × (1 + inflation/100)^((T + m)/12)` at offset `m`, so spending inflates every month from today.
- `rb = returnBefore`, `ra = returnAfter`. Step-up: the saving in month `t` is `saving × (1 + stepUpPct/100)^floor(t/12)`.
- **Retiring now:** `retireAge ≤ age` gives `T = 0`: no saving phase, "what you will have" is `saved`, the monthly saving needed is n/a, and nothing is said about the monthly saving. A `retireAge` below `age` is treated as retiring now, with no error: the retiring age used is `age`, and `N`, `lastsAge` and the printed age all use it.
- **Nothing to fund:** `endAge ≤ retireAge` gives `N = 0`, need 0.

## Education model
- `T = round(eduStartsIn × 12)`. `C = max(1, ceil(eduYears − 1e-9))` yearly fees. Fee `k` (k = 0..C−1) is `eduCost ÷ C × (1 + eduFeeRise/100)^((T + 12k)/12)` at offset `12k` (the start of course year `k + 1`). The return `eduReturn` applies before the goal date and between fees.
- **Course starts now:** `eduStartsIn = 0` gives `T = 0`; the first fee is due on the start date out of `eduSaved`.

## Headline (one sentence above the detail, also what the phone bottom bar shows)
Amounts are written "₹7.68 crore", "₹45.5 lakh", "₹62,000": round to 2 decimals in the unit first; crore from ₹1,00,00,000, lakh from ₹1,00,000 (a figure that rounds up to 100 lakh prints as 1 crore); crore figures above 1,000 are grouped the Indian way ("₹1,23,456 crore"); trailing zeros dropped. "Today's money" is future ÷ (1 + inflation/100)^(T/12). `<age>` is a whole number: the retiring age used, rounded to the nearest whole year (`Math.round`); `lastsAge` = `max(<retiring age>, floor(retiring age used + months paid ÷ 12))`. The headline always starts with the verdict. Retirement cases, tested in this order:
1. `N = 0` (endAge ≤ retiring age used): "Nothing to fund: your plan ends at age <endAge>, which is not after the age you retire at (<retiring age>)." `<endAge>` prints as typed (decimals kept).
2. `T > 0` and enough without saving more (`saved × G` pays every payment): "You already have enough: what you have saved grows to ₹<saved at goal> by age <retiring age>, and you need ₹<need> (₹<need today> in today's money)."
3. `T = 0` and the savings pay every payment: "You can retire now: you have ₹<saved> and need ₹<need> to last until age <endAge>."
4. `T = 0` and short: "You cannot retire now: you need ₹<need> and have ₹<saved>; that is not enough to last until age <endAge>."
5. On track: "You are on track: you will have ₹<have> at age <retiring age> and need ₹<need> (₹<need today> in today's money)."
6. Short: "You will fall short: you will have ₹<have> at age <retiring age> but need ₹<need> (₹<need today> in today's money), so your money will not last until age <endAge>."
Education cases (same tolerance, verdict first):
1. `T = 0` and the savings pay every fee: "You already have enough: you have ₹<saved> and the course needs ₹<need>."
2. `T = 0` and short: "You do not have enough yet: the course needs ₹<need> and you have ₹<saved>, so not every year is covered."
3. `T > 0` and `eduSaved × G` pays every fee: "You already have enough: what you have saved grows to ₹<saved at goal> by the time the course starts, and you need ₹<need>."
4. On track: "You are on track: you will have ₹<have> when the course starts and need ₹<need> for the fees."
5. Short: "You will fall short: you will have ₹<have> when the course starts but need ₹<need> for the fees, so not every year is covered."
`n` (shown only in the "Years paid" tile) = fees paid in full before the first unpaid fee; the headline never contains the age money lasts until or the count of years paid, which only the tile shows. There is no second sentence line: the action ("how much to save") is a tile, so no figure appears twice.

## What the page shows
- The headline, then one caption. Retirement: "Prices rise <inflation>% a year (change it under Shared assumptions). Rupee amounts are for the year they happen in; today's money removes that price rise. Returns are used as you typed them; no tax is taken out." Education: "Rupee amounts are for the year they happen in. Fees rise <eduFeeRise>% a year (the Inflation box under Shared assumptions is not used here). Returns are used as you typed them; no tax is taken out." When the Workspace horizon is shorter than the plan (`P` months; always at the default 40 years for the default retirement plan) a second caption says: "The answer above covers your whole plan. The comparison below looks <H> years ahead." It is not a warning and not shown otherwise.
- **Three tiles**, each a figure that is not in the headline. Retirement: "Saving needed a month" (value ₹<saving needed>, rounded up to the next rupee; sub-line "the first year's saving, raised <step>% every year" only when `stepUpPct` is above 0; "₹0" when enough without saving more; "n/a" when `T = 0`; for `N = 0`: "₹0"), "Spending in your first month" (value ₹<first payment> a month, sub-line "₹<spend> in today's money"; for `N = 0` value "none" and no sub-line), "Money lasts until" (value "age <endAge>" when every payment is paid, "about age <lastsAge>" when short, "no spending" when `N = 0`). Education: "Saving needed a month" (as above; "n/a" when `T = 0`), "First year's fee" (value ₹<fee 1>, sub-line "₹<eduCost ÷ C> in today's money"), "Years paid" (value "all <C> years" or "<n> of <C> years"). Tile rupee values are written in full with Indian digit grouping (₹2,87,175, ₹1,82,957, ₹10,79,462), never in lakh or crore; only the headline uses the short format. The saving tile is the rounded-up whole rupee. Order of rules for the saving tile: `T = 0` gives "n/a" (checked first); then enough without saving more, or `N = 0`, gives "₹0". When `T = 0` the sub-line of the first-month and first-year's-fee tile is left out (the two figures are equal). In education, for `C = 1` the tile reads "0 of 1 year" or "all 1 year".
- **Year table** (shared `YearMonthTable`): columns "Saved in the year" (flow, the monthly savings of that year only, not the amount already saved), "Taken out in the year" (flow) and "Money at year end" (balance). One row per month from month 0 to `P − 1`; month `m`'s balance is the plan balance after that month's saving or payment and growth (equal to the standard timeline at month `m + 1` inside the horizon, so the last row equals the plan's final balance). Rows group by calendar year from the start date and each year opens into its months. The table covers the whole plan, not just the Workspace horizon. When `P = 0` there are no rows and the table is not drawn.
- Hooks: the captions must not use the class `rv-headline`, and the manifest must not set `barWords`, so the phone bottom bar repeats the headline only. `securitiesExposure: true` also shows the broker referral under the education goal (it is per calculator, not per goal); accepted.
- Compare and the bottom answer bar: below.

## Cashflows and timeline (standard result)
Cut at the Workspace horizon `H` months (default 40 years; the Workspace allows 1 to 40; the plan itself can be up to 92 years).
- Cashflows: month 0: "Already saved" (−saved, if > 0). Months `t < min(T, H)`: "Monthly saving" (−deposit). Payment months `T + offset < H`: "Retirement spending" / "Course fee" (+amount actually paid; less than planned in the month money runs out, none after). Last: the balance at the horizon as an exit lump, kind exit, label "Money left", added when the balance is above the tolerance, or when there is no other cashflow at all (so the list is never empty).
- Timeline: month `t` = balance after `t` months (t = 0..H); month 0 is `saved`. In the payment phase it is the balance before that month's payment, as in SWP.
- Summary: derived by the shared builder. Risk medium, liquidity 3 days. After-tax layer equals pre-tax (no tax is modelled).
- Breakdown (non-empty, in this order, same for every case): "Needed at the goal date" (inr; 0 when `N = 0`), "Needed, in today's money" (inr; retirement only; equals the amount when `T = 0`), "You will have at the goal date" (inr), "Gap" (inr, 0 when on track), "Monthly saving needed" (inr, or text "n/a" when `T = 0`), "Money lasts" (text: retirement "to age <endAge>", "until about age <lastsAge>" or "nothing to fund"; education "all <C> years" or "<n> of <C> years"). Warnings: none; the headline carries the message and the horizon note is a caption.
- **Funding links:** the card follows the shared rule (it has no series field and is not standalone). When its monthly saving outweighs its payments inside the horizon (for example a 10-year horizon), an FD or SIP added later links as "Funded from <name>" and the user can switch to its own inputs; at the default horizon (payments outweigh) it does not. This is accepted: the monthly saving really is money going into an investment. Scenarios S32a and S32b cover both.

## Standard behaviours
- **Invalid or out-of-range input:** the shared form shows the validator message under the field ("must be at least 18", "must be at most 80"); the result area shows no result and keeps nothing from the earlier value (shared Workspace behaviour). A hidden field of the other goal never shows an error.
- **Blank field:** a blank required number is an error ("must be a finite number"), never the default; blank `stepUpPct` is allowed and means none.
- **Advanced collapsed:** the Advanced fields use their defaults (returns 10 and 7, end age 85, education return 10 and fee rise 8, no increase); a message about an Advanced field is only visible after opening it, as everywhere on the site. The headline with Advanced collapsed equals the headline with it open at the same values.
- **Month labels:** calendar month and year from the start date in the table (e.g. Jan 2027); ages are not shown in the table.
- **Boundaries:** exactly the minimum or maximum is accepted; one step outside is rejected (S29, S30); a step outside is 1 for amounts and years and 0.1 for percents. Money is shown to the whole rupee, rounded half up by `Math.round`; the tolerance is `closeEnough`, the larger of ₹0.005 and 1e-9 of the amount (tests use ₹1 for amounts and 1e-6 for ratios); needed monthly saving is rounded **up** to the next rupee for display (so saving that amount is on track), with `ceil(x − 1e-9)`.
- **Run-out or early end:** when money runs out the last payment is only what is left, later payments are 0, the balance stays 0 (never negative), the headline says until about which age (or how many years) and the table shows zero "Taken out" and a zero balance for the rest of the plan.
- **Inflation outside what the page can use:** the inflation used is the shared (or card) inflation. If it is not a finite number or is at or below −50, the plan uses 0% and the retirement caption reads "Inflation of <typed>% is outside what this page can use; 0% is used." Above 30 it is used as typed (the shared box limits itself to 0 to 30, a card override does not). The standard result is built with the inflation actually used (the `globals` handed to the shared builder carry it), so `summary.realValue` and `afterTax.summary.realValue` stay finite.
- **n/a numbers:** monthly saving needed is "n/a" when `T = 0`; Compare shows return and XIRR as n/a when nothing was invested or nothing came back (shared rule). Never 0 or NaN.

## Year-by-month table
See "What the page shows": three columns (Saved in the year, Taken out in the year, Money at year end), each year opening into up to 12 months.

## Out of scope
Tax on returns or withdrawals, pension, rent or other income, healthcare extras, a reserve, a legacy amount, a "lifestyle" picker, a child's age, course presets, a cost-of-delay panel, a readiness percentage, an annuity from NPS, saving for two goals at once (the visitor runs the page twice or adds it twice in Compare), the old tax regime.

## Reference cases (engine level, each with a source; not page scenarios)
These pin the maths where the sites can be compared. Ours differ from the sites by the stated convention (see "Convention, said plainly").
- R1 to R4: the Motilal Oswal MF samples A to D (research.md), read as "need = target at the goal date", `monthlySavingNeeded(target, saved, T, returnBefore, step)` gives our ₹18,333 (18,332.52), ₹30,773 (30,772.53), ₹28,172 (28,172.24), ₹31,514 (31,513.92) against the site's 16,687, 29,124, 26,211, 30,404. Hand-derived by the closed form `(target − saved × G) ÷ F`.
- R5: Finnovate neutral run (age 30, retire 55, end 80, spending ₹1,00,000, saved 0, saving ₹25,000, returns 11 and 8, inflation 6): ours need ₹10,29,38,272 against the site's ₹9.61 Cr, will have ₹3,63,36,529 against ₹3.94 Cr, lasts until about age 62 (90 months of spending), where the site says about 64; the gap comes from the convention and from Finnovate stepping spending once a year.
- R6: HDFC MF education default read as one fee of ₹44,00,000 inflated 7% for 1 year (= ₹47,08,000, the site's figure) is `feeAt(cost, rise, months)`; Finnovate printed ₹20,00,000 at 10% for 10 years is ₹51,87,485 (site: about ₹52 lakh).
- R7: hand derivation, both returns 0 and inflation 0: need = spending × months, saving needed = (need − saved) ÷ T.

## Scenarios
Defaults: retirement (age 30, retire 60, spending ₹50,000, saved ₹10,00,000, saving ₹20,000, returns 10 and 7, end age 85, shared inflation 6, start 2027-01-01, horizon 40 years); education (₹20,00,000, starts in 10 years, 4 years, saved ₹2,00,000, saving ₹15,000, return 10, fee rise 8). Reference numbers come from an independent script that follows the formulas above; the finished tests re-derive them.
**Retirement**
- S1: defaults. T = 360, N = 300; need ₹7,68,17,453 (₹1,33,74,697 in today's money); will have ₹5,90,35,257; first month spending ₹2,87,175; saving needed ₹28,553; money lasts 224 months, until about age 78. Headline case 6 (it does not contain the age 78, only the tile does); tiles ₹28,553 / ₹2,87,175 a month (sub ₹50,000) / about age 78. Caption about the horizon shows (plan 55 years, horizon 40).
- S2: on track: saving ₹30,000: will have ₹7,98,28,184; headline case 5; saving needed ₹28,553 (tile).
- S3: enough without saving more: saved ₹5,00,00,000, saving 0: will have ₹87,24,70,113; headline case 2; tile ₹0.
- S4: retire now, enough: age 60, retire 60, saved ₹2,00,00,000: need ₹1,33,74,697; headline case 3; tile n/a.
- S5: retire now, short: age 60, retire 60, saved ₹10,00,000: lasts 20 months, until about age 61; headline case 4; tile "n/a".
- S6: retire age below age: age 50, retire 45 gives exactly the result of age 50, retire 50 (retiring age used 50), and every printed age is 50.
- S7: end age at or below retiring age: retire 60, end 60 (and end 30, the minimum): headline case 1, need 0, breakdown "nothing to fund", tiles ₹0 / none / no spending, no year-table rows for the payment phase, cashflows are "Already saved" (month 0), the monthly savings and the "Money left" exit (no spending).
- S8: return after below inflation: returnAfter 3: need ₹12,58,60,133; saving needed ₹52,139; lasts 167 months.
- S9: both returns 0 and inflation 0: need ₹1,50,00,000, will have ₹82,00,000, saving needed ₹38,889, lasts 164 months.
- S10: yearly increase 10%: will have ₹13,77,60,207; headline case 5; tile ₹9,870 with the sub-line "the first year's saving, raised 10% every year".
- S11: monthly saving 0 (T > 0): will have ₹1,74,49,402, lasts 62 months, saving needed ₹28,553.
- S12: shared inflation 0: need ₹72,54,529; the saved money alone grows to ₹1,74,49,402, so headline case 2.
- S13: horizon 10 years (shorter than T = 360): no spending in the result, the exit is the balance at month 120, headline unchanged from S1; also horizon 1 year and 40 years, for retirement and for the education default (education at 10 years is the S32b link case).
- S14: horizon longer than the plan: age 70, retire 70, end 80, saved ₹2,00,00,000, horizon 40: payments end at month 120, the exit lump is the leftover only if above ₹0.005, the timeline is flat afterwards, no horizon caption.
- S15: decimal ages: age 30.5, retire 60.5, end 85: T = 360, N = 294; need ₹7,54,51,175; saving needed ₹27,895; the headline prints age 61 (60.5 rounds to 61).
- S16: retire early: age 30, retire 40, saving ₹60,000: T = 120, N = 540; need ₹3,94,51,658; will have ₹1,46,81,198; saving needed ₹1,82,957; lasts 175 months, until about age 54; headline case 6.
- S17: nothing saved and nothing added, retire now (age 60, retire 60, saved 0): lasts 0 months, until about age 60; headline case 4; cashflows only the zero exit.
- S18: ₹1,00,00,000 a month spending and 30% shared inflation: finite numbers, crore grouping, no NaN, the table stays inside its card.
- S19: negative return: both returns −20 and the maximum 40, each alone with defaults: finite, no NaN.
**Education**
- S20: defaults. T = 120, C = 4; fees ₹10,79,462, ₹11,65,819, ₹12,59,085, ₹13,59,812; need ₹42,01,511; will have ₹35,40,612; saving needed ₹18,281; pays 3 of 4 years; headline case 5 (it does not contain "3 of 4", only the tile does); tiles ₹18,281 / ₹10,79,462 (sub ₹5,00,000) / "3 of 4 years". The Inflation caption names the fee rise, not shared inflation.
- S21: on track: eduSaving ₹20,000: will have ₹45,47,900; headline case 4; "all 4 years".
- S22: enough already: eduSaved ₹50,00,000, saving 0: will have ₹1,29,68,712; headline case 3.
- S23: course starts now (eduStartsIn 0): fees ₹5,00,000, ₹5,40,000, ₹5,83,200, ₹6,29,856 are those of course years 1 to 4 at 0 months; need ₹19,46,113, have ₹2,00,000, pays 0 of 4; headline case 2; tile n/a.
- S24: one-year course: one fee ₹43,17,850; need ₹43,17,850; saving needed ₹18,858; pays 0 of 1.
- S25: part year: eduYears 2.5 gives 3 fees of ₹cost ÷ 3: ₹14,39,283, ₹15,54,426, ₹16,78,780; need ₹42,39,819; saving needed ₹18,471; pays 2 of 3.
- S26: fee rise 0 and return 0: 4 fees of ₹5,00,000, need ₹20,00,000, will have ₹20,00,000 exactly: on track (tolerance), "all 4 years".
- S27: education with a yearly increase of 10%: will have ₹49,89,607; saving needed ₹12,356 with the sub-line; on track.
- S28: shared inflation 0 and 30 both give the same education headline (inflation is not used).
**Both goals**
- S29: (each case: accepted, finite, no NaN, headline matches the case order, tiles per the rules; run by the matrix script) every field at its minimum, and every field at its maximum (per goal): accepted, finite; and each field alone at its minimum and at its maximum with the others at defaults, including saved 0 with T > 0, saving 0, `eduSaved` 0 with `eduSaving` 0, `endAge` 30 with retire 60, education 30 years until it starts with a 1-year course, `stepUpPct` blank, 0 and 50 (blank and 0 give the same numbers).
- S30: each field one step outside its range and blank: rejected with the validator message; a hidden field of the other goal never blocks.
- S31: goal switch: typed values of the other goal are kept and shown again when switching back.
- S32a: Compare, horizon 40 years: with FD, with four others, and a second card; an FD added after the card keeps its own typed inputs; metrics, winner highlight, overlaid chart and cashflow table fill; return and XIRR are n/a when nothing was invested or nothing came back.
- S32b: Compare, horizon 10 years: an FD or SIP added after the card links as "Funded from <name>" and can be switched to its own inputs; a per-card inflation override changes the retirement need but not the education headline.
- S33: shared link round trip: the calculator twice (retirement and education) reopens with the same inputs and results.
- S34: year table: the first year opens into its months (at most 12), the last row's balance equals the plan's final balance, and the table runs to the end of the whole plan even when the horizon is shorter; no table when T + N = 0.
- S35: Advanced collapsed and open give the same headline (both goals).
- S36: long plan: age 18, retire 90, end 110 (92 years, T = 864, N = 240): headline case 2; the horizon caption shows (plan 92 years, horizon 40); the year table has 1,104 rows to the plan end; no NaN.
- S37: phone view at 360 and 390 px: no sideways scroll, 16px inputs, 44px taps, the headline visible without scrolling past the form twice.
- S38: month-end start date (2027-01-31) keeps month labels correct.
- S39: retiring now with nothing to fund: age 60, retire 60, end 60 (and end 30): headline case 1, tiles n/a / none / no spending, no year table, cashflows "Already saved" at month 0 and the same amount back as "Money left" at the horizon (with saved 0 only the zero exit), Compare shows return and XIRR as n/a only when saved is 0, no NaN.
- S40: inflation outside the range: card override −150, −100, −50, 0, 100, 500 and a non-number: finite numbers, no NaN, no negative balance, and both `realValue` fields finite; the "outside what this page can use" caption shows for −150, −100, −50 and the non-number only.
- S41: education headline case 1: eduStartsIn 0, eduSaved ₹1,00,00,000, saving 0: headline "You already have enough: you have ₹1 crore and the course needs ₹19.46 lakh."; tiles n/a / ₹5,00,000 (no sub-line) / "all 4 years"; the table has P = 48 rows.
