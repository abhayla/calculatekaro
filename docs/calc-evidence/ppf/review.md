# Independent review: PPF
Step 11. A different fresh reviewer, who has not seen the author's reasoning.
reviewer: fresh
open-findings: 0
result: PASS
verdict: PASS

## Side by side with the competitor sites
Figures are the ones recorded in research.md (Groww run live by the author on 2026-12-23; Calxo and CalculatorLib are printed examples, not run live). The reviewer compared them with our output, not with a fresh run of the sites.
| Site | Inputs | Their output | Our output |
|---|---|---|---|
| https://groww.in/calculators/ppf-calculator | ₹1,50,000 a year, 15 years, 7.1% (live) | ₹40,68,209 | ₹40,68,209.22 at month 180 (their 16-year figure ₹45,17,702 equals our payout) |
| https://www.calxo.in/investment/ppf-calculator/ | ₹1,50,000 a year, 20 years, 7.1% (printed) | ₹66,58,288 | ₹66,58,288.17 at month 240 |
| https://calculatorlib.com/ppf-maturity-calculator | ₹1,50,000 a year, 16 deposits (printed) | ₹45,17,702.09 | ₹45,17,702.07 |

## Side by side with the reviewer's own script
The reviewer wrote their own PPF Scheme 2019 script and compared it with our code (rate 7.1%, ₹1,50,000 a year unless noted; tolerance ₹1). All agree to the paisa.
| Case | Live site (research.md) | Our output | Reviewer's script |
|---|---|---|---|
| April 2026, 15 years: payout 1 April 2042 (month 192) | Groww 16-year figure ₹45,17,702 | ₹45,17,702.07 | ₹45,17,702.07 |
| April 2026, month 180 | Groww 15-year figure ₹40,68,209 | ₹40,68,209.22 | ₹40,68,209.22 |
| April 2026, horizon cut at 120 months | none | ₹22,30,123.98 | ₹22,30,123.98 |
| December 2026, payout (month 184) | none | ₹44,97,836.53 | ₹44,97,836.53 |
| January 2027, payout (month 183) | none | ₹44,95,353.34 | ₹44,95,353.34 |
| April 2026, 20-year term, payout (month 252) | Calxo's ₹66,58,288 is month 240 | ₹72,91,676.63 | ₹72,91,676.63 |
| April 2026, monthly deposits, payout | none | ₹43,80,434.52 | ₹43,80,434.52 |
| April 2026, rate 7.5 | none | ₹46,88,705.28 | ₹46,88,705.28 |
| December 2026, monthly, payout | none | ₹40,86,566.73 | ₹40,86,566.73 |
The Groww column is quoted from the live runs the author recorded in research.md; the reviewer did not re-run the site (the browser asks for a click per new site). Calxo and CalculatorLib were never run live (printed examples only) and monthly mode has no outside reference; a spot run in a normal browser is still worth doing.

## Findings and what was done
- Medium: usability.md U1 quoted the 23 December default (₹44,97,837) while the screenshots use a 1 January 2027 start (₹44,95,353). Fixed: U1 now names both start dates.
- Medium: the rate comes from a copy of the Ministry of Finance memo on a third-party site; the official PDF was not opened, and the January to March 2027 rate is due about 31 December 2026. Accepted and recorded: the rule is in the rates file with its check date, the daily rules check opens an issue when it is stale, and the visitor can type any rate. Reconfirm from the official notice once the new quarter is announced.
- Low: the FAQ said deposits are in multiples of ₹50 but the form does not enforce it. Fixed: wording removed.
- Low: the "Balance at year end" column of the shared year table is clipped at first view on a phone (scrolls inside the table, like every table in the shared component). Accepted; shared component not changed here.
- Low: the help text names ₹1.5 lakh next to the maximum constant. Accepted (test S47 ties them).
- Low: any term of 20 years or more warns on the default 16-year horizon. Accepted, recorded in usability.md U9.
- Low: a horizon cut mid-year shows value including interest not yet credited. Accepted; the warning says "worth then".

## Checked again
Rates entry matches research.md; page text and warnings read plainly; 48 tests pass; diff touches only src/calculators/ppf/, core/small-savings-constants.ts (new), docs/calc-evidence/ppf/, _golden/ppf.json, the ledger and docs/roadmap/progress/ppf.json (no shared code changed); eight site-checklist rows and U5, U9 confirmed against code.
