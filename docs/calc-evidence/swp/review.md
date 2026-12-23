# Independent review: SWP (systematic withdrawal plan)
Step 11. A different fresh reviewer, who has not seen the author's reasoning.
reviewer: fresh
open-findings: 0
result: PASS
verdict: PASS

## Side by side
The reviewer re-ran the three sample inputs on the real sites. Limit, stated plainly: the sites were reached only through a page-text fetch (Groww a stored copy dated 2026-12-18, the other two live text). Their calculators are JavaScript and could not be driven with new inputs; the in-page browser tooling was not tried. So "their output" is each page's own printed worked example, not a fresh live run. Our output was computed by bundling `src/calculators/swp/index.ts` and running `runSwp` and `moneyLasts` in node (start date 1 Apr 2026, equity, slab 30%).
| Site | Inputs | Their output | Our output |
|---|---|---|---|
| https://groww.in/calculators/swp-calculator | ₹50,000, ₹1,000 a month, 10%, 12 months | Page table gives interest about ₹4,563 (page text says ₹4,565), ending value about ₹42,563. Their convention, read from the table: interest = (balance after withdrawal) × 10% / 12, withdrawal at the start of the month (month 1: 49,000 × 0.1 / 12 = 408). | Ending value ₹42,359, total withdrawn ₹12,000. Gap ₹204 (0.5%). Cause: nominal 10%/12 on their side against effective (1.10)^(1/12) − 1 on ours (month 1 interest ₹391 against ₹408). Withdrawal timing is the same. The gap is explained on our page by "10 means 10% a year". |
| https://www.finnovate.in/swp-calculator | ₹50 lakh, ₹50,000 a month flat, 10%; and ₹40,000 with 6% yearly increase | Page cards: "about 17 years" and "about 14 years". Page text says monthly rate (1+r)^(1/12) − 1, withdrawal at the start of the month. No live result was available in the fetched copy (output fields "Loading results..."). | Flat ₹50,000: runs out after 197 full withdrawals, "16 years 5 months" (first short withdrawal is number 198). With ₹40,000 and 6% increase: 163 withdrawals, "13 years 7 months". Our maths is exactly the formula printed on their page, so the cards ("about 17", "about 14") do not agree with their own stated formula; a nominal 10%/12 rate gives about 17y7m and 14y0m. Not verifiable live; recorded as an information note, not a defect of ours. |
| https://www.motilaloswalmf.com/calculators/swp-calculator | ₹50 lakh, 13% before and during, SWP starts after 1 year, ₹50,000 a month rising 10% a year | ₹56,50,000 before SWP (annual compounding on the page), ₹1,30,18,443 withdrawn over 12 years 1 month. Printed formula is incomplete; no way to reproduce the total. | Not comparable: we do not model a delay phase or annual compounding of the pre-SWP year (declared out of scope in the spec). Running ₹56.5 lakh, ₹50,000, +10% a year, 13% in our model for the same horizon is the closest proxy; order of magnitude only, not a reference value. Loose fit stated in research.md. |

Explanation of gaps: (1) nominal against effective annual rate (Groww; Finnovate cards); (2) delay phase and annual pre-SWP compounding (Motilal Oswal). Start-of-month withdrawal matches Groww and Finnovate. ClearTax (the extra site) was not re-fetched.

## Checked again
- Site checklist, 13 rows: read `view.tsx`, `index.ts`, `seo.json`, `README.md`, and the S3 390px screenshot. Rows 2, 3, 4, 5, 8, 9, 10, 11, 12, 13 agree with the code (own folder, imports only `core/` and `lib/`; schema-driven; maths only in `index.ts`; `YearMonthTable` used; tax note with "Rates as of 23 Dec 2026"; `securitiesExposure: true`; Zerodha block visible in the screenshot). Rows 1, 6, 7 rest on the author's screenshots and tests; the 390px screenshot shows no sideways overflow, headline directly under the form, table inside its card. `npm test -- swp`: 54 passed.
- U1 to U9: U1 default (then ₹30,000, now ₹50,000 since 2026-12-23) gives a believable result. U4/U5/U6/U8/U9 agree with the code and screenshot. U7 holds. U2/U3 are consistent with the schema help texts.
- Five scenarios recomputed independently in Python from the spec recurrence (B_next = (B − paid)(1+i), i = (1+r)^(1/12) − 1, start-of-month withdrawal, tax rules written again from the spec) and compared with the code's `runSwp`. Final balance, total withdrawn, total tax, first short withdrawal and unpaid sum agree to floating-point precision in all seven cases run:
  | Case | Final balance | Total withdrawn | Tax | First short withdrawal |
  |---|---|---|---|---|
  | S1 default, 20 y | ₹1,19,17,897.90 | ₹72,00,000 | ₹14,73,025.23 | none |
  | S3-type run-out, ₹10 lakh, ₹50,000, 6%, 5 y | 0 | ₹10,49,266.97 | ₹3,711.99 | 21 (unpaid ₹19,50,733) |
  | S9 +10% yearly increase, ₹10 lakh, ₹20,000, 5 y | 0 | ₹12,33,435.41 | ₹2,434.41 | 53 |
  | S16 debt, ₹60,000, 5 y, slab 30% | ₹34,22,245.60 | ₹36,00,000 | ₹6,06,673.68 | none |
  | S7 return −10%, ₹10 lakh, ₹20,000, 3 y | ₹1,14,397 | ₹7,20,000 | 0 | none |
  Also the extra cases: ₹2 crore / ₹2 lakh gives the same 197-month length as ₹50 lakh / ₹50,000 (scale invariance), and "money lasts" for example A is 63 months.
- Tax rules read in the code: equity short-term 20% for withdrawals with 12 months or fewer held (13th withdrawal still short-term); long-term 12.5% only on the part of the financial year's long-term gain above ₹1.25 lakh, exemption used in date order, short-term never uses it, financial year April to March; debt at slab; negative or zero gain taxed 0; exit redemption at the horizon taxed the same and sharing that year's exemption. All agree with the spec and with the sources in research.md.

## Findings
No High or Medium findings. Not blessing: the following are Low, none changes a number a user sees.
1. Low. `src/calculators/swp/view.tsx` labels the table columns "Withdrawn" and "Balance left"; the spec says "Withdrawn in the year" and "Balance in the year's last month". The month row also shows the balance after that month's growth (timeline point m+1), so a December row shows the January start-of-month point, not "the timeline's last point in that calendar year" as the spec wording says. The label "Balance left" is understandable; the spec and the page differ in wording only.
2. Low. `src/calculators/core/tax-constants.ts` comment on `EQUITY_LTCG_PCT` still says "applied once at exit"; SWP applies it per withdrawal. Stale comment, no effect.
3. Low. Tax is shown without the 4% cess and surcharge, so equity and debt tax are understated by about 4% of the tax (more with surcharge). It is disclosed in the tax note, README and spec; worth keeping the note visible.
4. Information. Finnovate's printed cards ("about 17" and "about 14 years") disagree with their own printed formula and with our result (16y5m, 13y7m). Could not be run live from this sandbox; if a human re-runs it and Finnovate really uses nominal 10%/12, the 0.5% to 6% length gap to us remains a convention difference, already stated in research.md.
5. Information. The side-by-side is against printed worked examples, not live runs (see the limit above). A human with a normal browser can still re-run the three samples if wanted.
