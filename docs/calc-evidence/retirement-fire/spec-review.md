# Spec review: Retirement and FIRE (with child's education)
Step 3, round 3. Written by a fresh reviewer who has read research.md and spec.md (plus LOOP.md section 4 steps 1-3, SIMPLICITY.md, the spec-review template, the round-2 review, and the shared code: core types, schema-validation, scenario-matrix, cashflow-math, workspace.ts, WorkspaceView.tsx). No test and no code before this says PASS.
reviewer: fresh
open-findings: 4
verdict: FAIL
spec-sha256: e96e18ca37cf1a76b032c83dea60edceda21d7fffbd70a95131d94adc6f696e0

## Checked
### Round-2 findings: is each really fixed?
- Medium 1 (tiles repeat headline): FIXED. Line 70: "the headline never contains the age money lasts until or the count of years paid, which only the tile shows"; retirement case 4 and 6 and education case 2 and 5 no longer carry the age or count; S1 "it does not contain the age 78", S20 "it does not contain '3 of 4'".
- Medium 2 (tile format): FIXED. Line 74: "Tile rupee values are written in full with Indian digit grouping (₹2,87,175, ₹1,82,957, ₹10,79,462), never in lakh or crore; only the headline uses the short format. The saving tile is the rounded-up whole rupee."
- Medium 3 (T = 0 and N = 0): FIXED in the rules: "Order of rules for the saving tile: T = 0 gives 'n/a' (checked first); then enough without saving more, or N = 0, gives '₹0'" and "When T = 0 the sub-line ... is left out"; S39 added. S39's expected cashflows are wrong, see open Medium 4.
- Medium 4 (inflation out of range): PARTLY FIXED. Line 94 states the 0% rule and the caption, and S40 exists. But the shared builder still sees the raw inflation, see open Medium 1.
- Low 1 (tolerance three ways): FIXED. Line 14 "bigger than the tolerance below", line 15 the formula, line 92 "the tolerance is closeEnough, the larger of ₹0.005 and 1e-9 of the amount".
- Low 2 (references, S13, S29): FIXED. Line 92 "(S29, S30)"; S13 "for retirement and for the education default"; S29 "each case: accepted, finite, no NaN, headline matches the case order, tiles per the rules".
- Low 3 (S36): FIXED. "headline case 2; ... the year table has 1,104 rows". My script: T 864, N 240, saved alone grows to 95.56 crore against need 72.65 crore, so case 2; 864 + 240 = 1,104.
- Low 4 ("0 of 1 year"): FIXED. Line 74 "for C = 1 the tile reads '0 of 1 year' or 'all 1 year'".
- Low 5 (hooks): FIXED. Line 76 "the captions must not use the class rv-headline, and the manifest must not set barWords".
- Low 6 (referral under education): FIXED. Line 76 "accepted".
- Low 7 ("inside the horizon"): FIXED. Line 75.
- Low 8 (case 1 wording): FIXED. Line 58 "which is not after the age you retire at", endAge "as typed".

### My own re-derivation (own script, the spec formulas exactly)
- S1: need 7,68,17,453.40; today's money 1,33,74,696.87; have 5,90,35,256.59; first month 2,87,174.56; saving needed 28,552.04 (28,553); 224 months, floor(60 + 224/12) = 78. All match.
- S16: T 120, N 540, need 3,94,51,658.06, have 1,46,81,198.41, saving 1,82,956.19 (1,82,957), 175 months, age 54. Match.
- S20: fees 10,79,462 / 11,65,819 / 12,59,085 / 13,59,812, need 42,01,511.35, have 35,40,612.48, saving 18,280.59 (18,281), pays 3. Match.
- S25: fees 14,39,283 / 15,54,426 / 16,78,780, need 42,39,819.43, saving 18,470.74 (18,471), pays 2. Match.
- S36: T 864, N 240, rows 1,104, headline case 2 (saved x G 95.56 crore, need 72.65 crore). Match.
- Real code: the schema validator skips errors of hidden fields (so "hidden never blocks" is true) and accepts null for optional numbers; scenario-matrix generates min, max, zero, blank (optional), one-outside (it uses plus or minus 1 for every field, a stricter-than-needed superset of the spec's 0.1 for percents) and "abc"; the breakdown list is drawn only when the calculator has no view (WorkspaceView), so the breakdown never repeats the headline on the page; the number-input shared inflation box is clamped only by HTML hints and the card override takes any Number.

## Findings
Four open (all Medium), a few Low. The spec needs a new hash and a new review after the changes.

### High
None.

### Medium
1. Medium. Out-of-range inflation still reaches the shared builder raw, so S40 cannot pass as written. Spec line 83: "Summary: derived by the shared builder", line 94: "the plan uses 0%". The shared `summarise` (src/calculators/core/cashflow-math.ts) computes `realValue` from `parts.globals.inflationPct` with `amount / Math.pow(1 + inflationPct / 100, month / 12)`: a card override of -150 gives a negative base and a fractional exponent (NaN), and -100 divides by zero (Infinity). That NaN or Infinity lands in `summary.realValue` and `afterTax.summary.realValue`, which Compare shows; S40 demands "finite numbers, no NaN". Fix: add to line 94 "The result is built with the inflation used (0% in these cases), not the typed one, so `summary.realValue` and the after-tax real value are finite; the typed value is only printed in the caption." Add to S40 an assertion on `summary.realValue` and `afterTax.summary.realValue` being finite for each value.
2. Medium. The length of the education plan is not defined. Line 75: "One row per month from month 0 to T + N − 1" and line 85/149 "T + N = 0", "the table runs to the end of the whole plan", S34 "last row's balance equals the plan's final balance", line 73 "plan (T + N months)": N is defined only for retirement (line 47). For education the fees sit at offsets 0, 12, ... 12(C-1); the plan could end at month T + 12(C-1) + 1 (the last fee month) or at T + 12 C (the end of the last course year). The two give different row counts, different last-row balance (growth in the last year or not), and a different moment for the horizon caption. A test written from the spec cannot pick one. Fix: define "plan months P": retirement P = T + N; education P = T + 12 C (rows run to the end of the last course year, balance earns the return while the last year runs). Use P in lines 73, 75, S34, S36 and S13 caption conditions.
3. Medium. Education headline case 1 has no scenario. Education cases: 1 (T = 0 and savings pay every fee), 2 (S23), 3 (S22), 4 (S21), 5 (S20). Nothing sets eduStartsIn 0 with enough saved, so the case-1 sentence, its tiles (saving "n/a", "First year's fee" without sub-line, "all <C> years") and its no-saving-phase cashflows have no expected result; S29 covers eduStartsIn 0 only with defaults (short, case 2). Retirement has a scenario for all six cases. Fix: add S41: eduStartsIn 0, eduSaved ₹1,00,00,000: headline case 1 ("You already have enough: you have ₹1,00,00,000 and the course needs ₹19,46,113."), tiles n/a / ₹5,00,000 (no sub-line) / "all 4 years", no saving cashflows, year table rows to the end of the course.
4. Medium. S39 (and S7) state cashflows that contradict line 81. S39: "cashflows only the zero 'Money left' exit"; with the defaults of S39 (saved ₹10,00,000, age 60, retire 60, end 60) line 81 gives month 0 "Already saved" -₹10,00,000 and an exit "Money left" +₹10,00,000 (the balance is flat after the plan ends, S14), so the cashflows are two lines, not one zero exit. S7 "cashflows are saving and the exit only" leaves out "Already saved". Only with saved 0 (S17) is the exit alone true. Fix: S39: "cashflows: Already saved -₹10,00,000 at month 0 and Money left +₹10,00,000 at the horizon (with saved 0: only the zero exit)", and S7 "Already saved, Monthly saving and the exit".

### Low
1. Low. `lastsAge` (line 57) says `max(<retiring age>, floor(retiring age used + months paid ÷ 12))` where "<retiring age>" is the rounded printed age. With retire 60.5 and 0 months paid this gives 61 while floor gives 60; say which one (rounded) and add one decimal-age short case to S15 (retire now at 60.5, saved 0: "about age 61").
2. Low. S40's "non-number" cannot be typed into the shared card box (it is a number input); it is reachable only through a share link or a direct compute call. Say "tested through compute and a share link". Also S40 says the caption shows for the listed values without saying "retirement goal"; add it (the education goal uses no inflation and shows no such caption).
3. Low. The matrix script rejects plus or minus 1 outside the range for every numeric field (percent fields included), while line 92 defines a percent step as 0.1. Say "S30 checks both 1 and 0.1 outside for percent fields" so the test and the spec agree.
4. Low. Line 25 help text for `retireAge` ("40 gives early retirement") reads as a typical value; SIMPLICITY rule 1 asks for no benchmarks. Harmless, but "Type your own age; the same as your age means retiring now." is cleaner.

verdict reasoning: no High, four Medium open, so FAIL.
