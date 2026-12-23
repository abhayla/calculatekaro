# Independent review: CAGR (compound annual growth rate)
Step 11. A different fresh reviewer, who has not seen the author's reasoning.
reviewer: fresh
open-findings: 0
result: PASS
verdict: PASS

## Side by side
The reviewer re-ran the three sample inputs on the real sites.
| Site | Inputs | Their output | Our output |
|---|---|---|---|
| https://groww.in/calculators/cagr-calculator | A: 1,00,000 / 2,00,000 / 5 | 14.87% | 14.87% ("Your money grew 14.87% a year.") |
| https://groww.in/calculators/cagr-calculator | B: 50,000 / 40,000 / 3 | -7.17% | -7.17% ("Your money shrank 7.17% a year.") |
| https://groww.in/calculators/cagr-calculator | C: 10,00,000 / 15,00,000 / 1.5 | 31.04% | 31.04% |
| https://www.5paisa.com/calculators/cagr-calculator | A | 14.87% | 14.87% |
| https://www.5paisa.com/calculators/cagr-calculator | B | -7.17% | -7.17% |
| https://www.5paisa.com/calculators/cagr-calculator | C | 31.04% (a first attempt left the year field at 1 and showed 50.00%; discarded, re-run with the field reading 1.5) | 31.04% |
| https://www.adityabirlacapital.com/abc-of-calculators/cagr-calculator | A | 14.9% | 14.87% (matches to its one decimal) |
| https://www.adityabirlacapital.com/abc-of-calculators/cagr-calculator | B | -7.2% | -7.17% (matches to one decimal) |
| https://www.adityabirlacapital.com/abc-of-calculators/cagr-calculator | C | 50.0% (field held 1.5 but the site reads it as 1 year; wrong) | 31.04% (hand: 1.5^(1/1.5) - 1 = 31.037%) |

How each was run: live, in the user's real Chrome through the browser tool, in a tab of my own (closed afterwards). The three fields were set with the native value setter plus input and change events, with waits between fields, and the fields were read back each time (Groww: the three `input[type=number]`; 5paisa: `js-amount-input`, `js-amount-final`, `js-amount-year`; Aditya Birla Capital: `beginval`, `endval`, `noyears`). Only runs where the fields held exactly the typed numbers are in the table. No form, contact, OTP or login was touched. Ours: `cagrPct` and `headlineFor` from `src/calculators/cagr/index.ts`, run with `npx tsx`: 14.8698, -7.1682, 31.0371.

## Checked again
Site checklist (13 rows), user-friendly items U1 to U9, five scenarios from scenarios.json re-run by the reviewer.
- Tests: `npx vitest run src/calculators/cagr` 40 passed; full `npm test` 1276 passed (46 files); `npm run build` and `npm run test:mobile` pass (/cagr-calculator/ scrollWidth 390). spec.md sha256 matches the hash in spec-review.md (df2760ba...). scenarios.json holds all 33 IDs, each with three places (compute, page, Compare), all pass.
- Diff scope: only src/calculators/cagr/, docs/calc-evidence/cagr/, _golden/cagr.json, golden-changes.md (one ledger line) and docs/roadmap/progress/cagr.json. No shared code, workspace, comparison or script changed (row 9 confirmed). Imports only core/, lib/, components/ (row 2).
- Rows 1-13: all re-confirmed against code and screenshots (S1, S14, S17 page PNGs viewed). Row 3: 3 schema fields, defaults 1,00,000 / 2,00,000 / 5. Row 5: two dated cashflows, 61 timeline points, breakdown keys cagr, totalGrowth, gain. Row 10: CAGR stated once in the page view (breakdown hidden). Row 11: seo.json slug cagr-calculator, prerender wrote cagr-calculator/index.html and the sitemap; related links /fd-calculator/, /sip-calculator/, /compare-investments/ all exist. Row 12: no tax or rate, "not tax advice" note shown, no securitiesExposure. Row 13: shared YearMonthTable, columns match the spec.
- U1-U9: re-confirmed (opens on a believable 14.87%; plain labels and help; lakh/crore; blank gives message and no result; one sentence headline; no Calculate button; year table opens into months; headline right after the form; 3 fields like the 3 competitors).
- Scenarios re-run by reading test and code, and by probing the code with extra inputs: S5 (end 0: -100, "fell to zero", exit row kept at 0, XIRR -100, straight line, 50,000 at month 60 for period 10), S11 (8.14%, exit 1,47,875.76 at month 60, warning text exact), S14 (7.18%, exit 1,41,421, Gain tile +₹1,00,000, summary gain 41,421, warning shown on screen), S17 (more than 10,00,000%, XIRR 1,000,000, finite, no exponent text), S25 (Nov 2026 to Oct 2031 labels). Extra probes: 1 to 10,001 in 1 year gives exactly "10,00,000.00%", 10,002 gives "more than 10,00,000%"; 1,00,000 to 1 in 1 year gives "shrank 99.99%" and tile "-99.99%"; ±0.01 rupee gives "did not grow", "0.00%", "₹0" with no minus zero.
- Spec vs code: headline wording and case order, signs (U+2212, plus only on tiles), caps, XIRR rule (module-set, not the shared solver), the two warning texts, breakdown labels, table columns and rows all match spec.md. Nothing is shown twice on the page.
- Reference ledger: golden-changes.md has one line for cagr (271598d6); _golden/cagr.json is covered by the passing suite.
- Not run: `scripts/loop-gate.mjs` (docs/roadmap/tracker.json is absent on this branch, so the gate cannot start here); the CI gate has to be the check for that.

## Findings
No High or Medium findings. Three Low notes, none blocks PASS.
1. Low. src/calculators/cagr/index.ts (periodWarnings), shared card. The two warnings talk about "comparing over 60 months" and show months for a period typed in years (S14 screenshot: "This period is 120 months, but you are comparing over 60 months"). A plain saver may not know what is being compared. Fix (needs a spec edit and a new spec review, so batch it with the next spec change): "This period is 10 years, but the time window you chose is 5 years..." Already noted as spec-review finding 8.
2. Low. Compare card (shared, not ours) shows XIRR 14.86% right below the headline 14.87% on the same page, and for a period longer than the horizon the Gain tile (+₹1,00,000) differs from the Net gain row (₹41,421). Both are stated in the spec and the breakdown note ("Equals the net gain unless the period is longer than the horizon"); no change needed, but worth a glance if users ask.
3. Low. src/calculators/cagr/cagr.test.ts S25 asserts the Nov 2026 and Oct 2031 labels and 12 month rows after opening the first and last year, but not the 2 and 10 split per year row directly. The split is implied (2 + 10 = 12, first and last rows opened), so no defect.
