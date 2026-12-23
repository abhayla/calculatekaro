# Spec: CAGR (compound annual growth rate)
Step 2. Answers one question: "My money went from this to that in this long. What yearly growth rate is that?" Three fields, like the three competitors. Nothing is added.

## Fields
The form is generated from the input schema. Start date, horizon, inflation and tax slab are the Workspace's shared assumptions. This page opens with a 5-year horizon, equal to the default period, so a first visit shows no horizon notes.

| Field | Unit | Default | Min | Max | Blank or zero | Shown when | Effect | Interactions |
|---|---|---|---|---|---|---|---|---|
| Start value (help: "What your money was worth at the start.") | ₹ | 1,00,000 | 1 | 100 crore | Blank, 0 or below 1: inline message, no result | always | What the money was worth at the start | At least 1, since a growth rate from nothing is undefined |
| End value (help: "What it is worth now, or at the end.") | ₹ | 2,00,000 | 0 | 1,000 crore | Blank: message. 0 is valid: a total loss, CAGR −100% | always | What the money is worth at the end | Below the start value gives a negative CAGR (a loss) |
| Period (help: "How many years it took. Use decimals: 0.5 is 6 months.") | years | 5 | 0.25 | 50 | Blank or below 0.25: message | always | How long it took. Decimals as typed (1.5 = 18 months, 0.5 = 6 months) | Independent of the Workspace horizon (see Formula, "Period and horizon") |

Labels are exactly "Start value", "End value" and "Period" (unit shown as ₹ and years). The messages are the shared validation texts ("must be a finite number", "must be at least 1", "must be at most 1000000000", the limit printed as the shared validator prints it); tests match them by pattern. Typed values: a field that is blank, not a number, or outside its Min or Max shows the shared inline message and no result is shown until all three are valid (the result area never shows an old result). Nothing is clamped silently; a blank is never replaced by its default. Min and Max are sanity limits that stop overflow; they are not a limit on the number of fields. There are no advanced fields, no selects and no toggles, so there is no hidden default.

## Formula
CAGR = (end ÷ start)^(1 ÷ period in years) − 1, shown as a percent a year to 2 decimals (14.87%). It uses the typed period exactly (5.5 years is 5.5, never rounded). Total growth = end ÷ start − 1 (in percent). Gain = end − start (₹, negative for a loss). No rounding inside the maths.
- End 0: CAGR = −100%. Equal start and end: 0%. End above start: positive. End below start: negative.
- Under a year: the CAGR is the annualised figure, which assumes the same growth rate carried on for a full year. A line under the headline says so (see Cashflows and timeline, Headline).
- Very large rates (start 1 and end 1,000 crore in 3 months is a rate in the trillions of percent): a rate strictly above 10,00,000% a year is shown as "more than 10,00,000%" (exactly 10,00,000% shows as 10,00,000.00%), never as exponent notation; the exact number is `cagrPct(inputs)`. The Total growth and Gain tiles are never capped: lakh/crore grouping, two percent decimals (the largest possible total growth is 9,99,99,99,99,900.00%).
- Display rounding: percent values are rounded half up to 2 decimals (Math.round(rate × 100) ÷ 100 on the exact rate); a rate that rounds to 0.00% is described as no growth. The tests do not probe the floating-point edge at exactly 99.995.
- **Period and horizon.** The period is this calculator's own question ("how long did it take"); the horizon is how far the Workspace looks ahead for comparison. They are separate; with one card the page opens with both at 5 years. The period in months M = round(period × 12), half rounding up (the cashflow is placed on the nearest whole month; the minimum period 0.25 gives 3).
  - M equal to the horizon H: the start value goes out at month 0 and the end value comes in at month H.
  - M less than H (period shorter than horizon): the end value comes in at month M and is then held as cash, not reinvested; the timeline stays at the end value to H. A warning says so.
  - M more than H (period longer than horizon): the money is valued on the same smooth growth line at month H (value = start × (end ÷ start)^(H ÷ M)) and that value is the exit cashflow at H; a warning says so. In every case the exit cashflow equals the timeline value at month H (for end 0 that is the straight line, see Timeline). The headline CAGR and the total-growth tile are unchanged (they describe the typed numbers, not the horizon).

## Cashflows and timeline
- Cashflows (dated monthly, pre-tax; there is no tax): −start at month 0; +end at month M (kind "exit") when M ≤ H, else +value at month H (kind "exit"). Always exactly two rows, never netted.
- Timeline: month 0 to H. For m up to min(M, H): start × (end ÷ start)^(m ÷ M) (a smooth line that hits the typed end value exactly at month M); after M, the end value held. Exactly H+1 points. When the end value is 0 the line is straight from the start value at month 0 down to 0 at month M (the formula would drop to 0 in month 1, which is not growth over time), then 0.
- Summary: total invested = start; money received = the exit cashflow; final value = the last timeline point; gain, XIRR and real value from the standard result. XIRR can differ from the headline CAGR because XIRR counts actual days over 365 and because the cashflow sits on the nearest whole month. At ordinary rates (under 30% a year) and a whole number of years the difference is under 0.1 percentage points; at very high rates it is larger (900% over one 366-day year differs by several points) and that is not hidden. The headline is always the exact formula on the typed numbers. End 0: the exit row is kept (amount 0, label "End value") so the result stays two rows; the standard XIRR reads 0 for no inflow.
- XIRR in the summary (pre-tax and after-tax) is set by the module from the two flows exactly: (exit ÷ start)^(365 ÷ days between the two dates) − 1, in percent, with exit 0 giving −100 and the result capped at 10,00,000 (the same cap as the headline text). The shared solver only searches −99% to +1000% and returns 0 outside that, which would corrupt Compare's winner by return in the extreme cases (S16, S17, ₹1,00,000 to ₹500 in 1 year), so it is not used here; inside its range the two agree.
- Risk: medium and liquidity 3 days. The page does not know the asset, so these are neutral placeholders chosen by the author for Compare (Abhay can change them in one line); the breakdown note says the asset is not known. After-tax view: there is no tax in this calculator (tax depends on the asset); the after-tax layer equals the pre-tax one and the breakdown note says so.
- Breakdown (non-empty; the page view hides it, like SWP, and only Compare shows it, so on the page each figure appears once): "Growth a year (CAGR)" (a text item holding exactly the figure the headline shows, for example "14.87%", "−7.17%", "−100.00%" or "more than 10,00,000%"; the exact number comes from the exported pure function `cagrPct(inputs)`, which the tests use), "Total growth over the period" (percent, end ÷ start − 1) and "Gain over the full period" (₹, end − start as typed; it equals the summary gain except when the period is longer than the horizon, where the summary gain covers only the horizon). Note on the first: "Before tax. The asset is not known, so no tax is deducted. Assumes the same growth every year."
- Warnings (the result's `warnings` list, which the page shows as small status lines under the tiles; this is not the same as the sub-lines under the headline), only these two, with M and H as plain numbers of months: "This period is M months, but you are comparing over H months, so the figures stop at month H on the same growth line." and "This period ended at month M, before the H months you are comparing. The end value is kept as it is (not invested again) until month H."
- Headline, one sentence above the detail, the only place the CAGR is stated on the page:
  - rate above 0.00% after rounding: "Your money grew 14.87% a year."
  - rate rounds to 0.00%: "Your money did not grow."
  - rate below 0 and above −100%: "Your money shrank 7.17% a year." (the number without the minus sign)
  - end value 0: "Your money fell to zero."
  - huge rate: "Your money grew more than 10,00,000% a year."
  Under it, always one smaller line: "Same growth every year, before tax." and, only when the period is under 1 year: "For a period under a year this is the yearly rate if the same growth went on for a full year."
- Tiles under the headline, read from the breakdown: "Total growth" (percent, with sign) and "Gain" (₹, with sign). No figure inside the calculator's own result appears twice (the shared Comparison card below it is a separate card and repeats the summary metrics as it does for every calculator). Formats: percent with Indian grouping and exactly 2 decimals ("14.87%", "9,900.00%"); a negative uses the true minus sign U+2212 as the shared inrShort does ("−7.17%"); the tiles show a plus on a positive value ("+100.00%", "+₹1,00,000") and the headline number has no sign; the Gain tile uses full rupees with lakh grouping ("+₹1,00,000", "−₹10,000"), never the short "₹1.00L" form. A small local formatting file in the calculator folder holds these (no formatter for percent exists in the shared code). Signs: a value that rounds to zero is shown with no sign ("0.00%", "₹0"), never "−0.00%" or "−₹0". A rate between −99.995% and −100% (end above 0) is shown as "99.99%" in the headline, and the Total growth tile is held to "−99.99%" in the same way (the tile never reads −100.00% unless the end value is 0), so only an end value of 0 reads as a total loss. The headline cases are checked in this order: end value 0, rate above 10,00,000%, rate rounds to 0.00%, rate above 0, rate below 0.

## Year by month table
From the shared year-by-month component. Columns: "Growth in the year" (flow, the sum of the monthly changes in value inside the calendar year; the exit is not added since the value is already on the line) and "Value at year end" (balance, from the timeline: the last timeline point inside that calendar year). One row per month 0 to H−1 (H rows; 60 for a 5-year horizon), exactly as the SWP view builds it: the row for month m is labelled with the date of month m, "Growth in the year" for that row is timeline[m+1] − timeline[m] (so month 0 shows the first month's growth) and "Value at year end" for that row is timeline[m+1]. Year rows are calendar years from the start date, so the first and last year rows may hold fewer than 12 months. After the period ends (period shorter than horizon) the months show growth 0 and the end value. Each year row opens into its months.

## Standard behaviours
- Invalid or out-of-range input: the shared inline message under the field (for example "must be at least 1"), the result area shows no figures; the headline and tiles are replaced by the messages. Never an old result.
- Blank field: shown as an error with the same message, never replaced by the default. Nothing here is optional.
- Advanced fields collapsed: n/a: there are no advanced fields.
- Month labels: calendar month and year from the start date, in the year-by-month table and the chart (a start on the 29th to 31st uses the last day of shorter months, as the shared date helper does).
- Boundaries: exactly the minimum, exactly the maximum and one step outside each are accepted and rejected as the schema says (start 1 and 0.99; end 0 and −1; period 0.25 and 0.24; maximums 100 crore, 1,000 crore, 50). The rounding rule: percent to 2 decimals for display, rupees to the rupee; test tolerance 0.005 percentage points on the CAGR and ₹1 on money.
- Run-out or early end: n/a for a run-out. The early end is the period being shorter than the horizon (end value held as cash, line shown) and the late end is the period longer than the horizon (value on the line at the horizon, line shown).
- Numbers that are n/a: none. The start is at least ₹1 so total invested is never 0 and every metric has a number. A total loss shows −100%, never "n/a".

## Out of scope
Solving for the end value or the period; a compounding frequency; adding money during the period (that is XIRR or SIP); tax (depends on the asset); inflation inside the headline (the Workspace real value covers it); dates instead of years; showing several periods at once; an asset-specific risk or liquidity.

## Scenarios
- S1: Default inputs (₹1,00,000 to ₹2,00,000, 5 years): CAGR 14.87%, headline "Your money grew 14.87% a year.", total growth +100.00%, gain ₹1,00,000.
- S2: Loss (₹50,000 to ₹40,000, 3 years): −7.17%, headline "Your money shrank 7.17% a year.", gain −₹10,000.
- S3: Period 1.5 years (₹10,00,000 to ₹15,00,000): 31.04%.
- S4: Equal start and end: 0%, headline "Your money did not grow.", gain 0.
- S5: End value 0: −100%, headline "Your money fell to zero.", money received 0, XIRR −100%, timeline a straight line from the start value to 0 at month 60 and 0 after. With period 10 and horizon 5 the exit cashflow is the timeline value at month 60 (₹50,000 for a ₹1,00,000 start), equal to the final value.
- S6: End value just below the start by a tiny amount so the rate rounds to −0.00% (₹1,00,000 to ₹99,999.99 in 5 years): "Your money did not grow.", no "−0.00%" in the headline, the tiles or the year table (the shared Comparison card's own XIRR formatting is outside this claim).
- S7: Period under a year (0.5, ₹1,00,000 to ₹1,20,000): 44.00% annualised, the under-a-year line shown, the cashflow end on month 6.
- S8: Period at the minimum 0.25: accepted; the end on month 3.
- S9: Period 0.24: message, no result. Other boundaries: start 0.99 rejected and 1 accepted; end −1 rejected and 0 accepted; start 100 crore + 1 and end 1,000 crore + 1 rejected, 100 crore and 1,000 crore accepted; period 50.01 rejected.
- S10: Period 1 year exactly: CAGR equals the total growth.
- S11: Period at the maximum 50 years (₹1,00,000 to ₹50,00,000), horizon 5: CAGR 8.14%; the exit is at month 60 at ₹1,47,876 (1,00,000 × 50^(60÷600) = 1,47,875.76); the longer-period warning is shown; the headline is for the typed 50 years.
- S12: Period shorter than the horizon (₹1,00,000 to ₹2,00,000, period 3, horizon 5): CAGR 25.99%, end value ₹2,00,000 at month 36, held to month 60, warning shown, timeline flat after the period.
- S13: Period equal to the horizon (5 and 5): no warning, exit on month 60.
- S14: Period longer than the horizon (₹1,00,000 to ₹2,00,000, period 10, horizon 5): CAGR 7.18%; the exit value is 1,00,000 × 2^(60÷120) = ₹1,41,421; warning shown; the headline is for 10 years; the Gain tile reads ₹1,00,000 (the full period) while the summary gain in Compare reads ₹41,421.
- S15: Start value 0: message, no result.
- S16: Start value 1 (minimum) and end 1,000 crore, period 5: 9,900.00% shown with lakh/crore grouping and no exponent text, no overflow of the layout.
- S17: Start 1 and end 1,000 crore in 0.25 years: the huge case, XIRR capped at 10,00,000; headline "Your money grew more than 10,00,000% a year.", finite numbers in the result data, no NaN, no exponent text.
- S18: Start at the maximum 100 crore, end 1,000 crore, 1 year: 900% shown normally.
- S19: End value blank: message, no result; start blank or period blank likewise; none replaced by its default.
- S20: Out of range (start 101 crore, end 1,001 crore, period 51, negative end): inline messages, no result, no NaN.
- S21: Non-number text in a number field: ignored by the number input, so the field is blank, as S19.
- S22: Decimals (start 99,999.50, end 2,00,000.75, period 4.75): accepted and used as typed.
- S23: Period that is not a whole number of months (1.04 years, ₹1,00,000 to ₹1,10,000): the headline uses 1.04 exactly (9.60%); the cashflow sits on month 12, so the XIRR is about 10.0%; the test records both and asserts they are within 0.5 percentage points.
- S24: Year-by-month table: a 5-year default result has 60 months, which touch 6 calendar years (5 only when the start is in January), with the first and last year rows partial, each opens into at most 12 months; "Value at year end" ends at the end value on the last row.
- S25: Start on 15 November 2026, 5 years: the first year row holds 2 months (Nov, Dec 2026), the last holds 10 months (Jan to Oct 2031), and the month labels read Nov 2026 to Oct 2031.
- S26: Two CAGR cards in one Workspace, horizon 5 years: card 1 ₹1,00,000 to ₹2,00,000 in 5 years, card 2 ₹1,00,000 to ₹1,50,000 in 5 years; both shown in Compare with distinct colours and their own CAGR (14.87% and 8.45%).
- S27: CAGR next to an FD with the same start, same period and the rate the CAGR found: the FD's quarterly nominal rate is set to 4 × ((1 + CAGR)^(1/4) − 1) (about 14.106%), tenure 5 years, cumulative, horizon 5 years, and its maturity equals ₹2,00,000 within ₹1; the metric table fills and the cashflow rows line up by month.
- S28: Five cards, horizon 5 years: CAGR (₹1,00,000 to ₹2,00,000, 5 years), FD (defaults with 7.1% and tenure 5), SIP (defaults), SWP (defaults) and a second CAGR (₹1,00,000 to ₹1,50,000, 5 years): the metric table fills with no "n/a" for the CAGR cards; the winner by risk is the FD (low; SIP and SWP are high, CAGR medium); the winner-by-return card equals the card with the highest XIRR among the five computed results, and the CAGR card's XIRR is within 0.1 percentage points of 14.87%.
- S29: Share link: save a Workspace with a CAGR card and reopen it; inputs restored.
- S30: "Show tax impact" on: the CAGR after-tax figures equal the pre-tax ones, no error.
- S31: Real value: with inflation 6% the real value of the end value is below the nominal end value.
- S32: Mobile at 360px and 390px: no sideways scroll, 16px inputs, 44px taps, headline above the detail.
- S33: Reference agreement with the three sites: samples A, B, C of research.md (A 14.87%, B −7.17%, C 31.04%; Aditya Birla Capital's 14.9% and −7.2% match to its one decimal).
