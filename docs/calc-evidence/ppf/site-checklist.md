# Site checklist: PPF
Step 9. Rows from docs/roadmap/SITE-CHECKLIST.md. Checked on 2026-12-23.
| N | Requirement | Result | Evidence |
|---|---|---|---|
| 1 | Mobile first: no sideways scroll at 360 and 390px, 16px inputs, 44px taps | PASS | `npm run test:mobile` passes for /ppf-calculator/ at 360 and 390px (scrollWidth 360 and 390); screens/S1-page.png, S22-page.png |
| 2 | Own folder, self-registering, no import from another calculator | PASS | src/calculators/ppf/ (index.ts, view.tsx, format.ts, seo.json, README.md, test) plus core/small-savings-constants.ts; imports only core/, lib/, components/ |
| 3 | Schema form, Indian defaults, lakh/crore, works with zero edits | PASS | 4 fields from the schema, defaults ₹1,50,000, once a year, 15 years, rate from the rates file; opens on a believable payout (screens/S1-page.png) |
| 4 | Pure compute, validates inputs, clear errors | PASS | Tests S11, S12, S30, S44 (messages name the field); compute has no UI or network |
| 5 | Standard result: dated monthly cashflows, timeline, summary, breakdown | PASS | Test S21 (H+1 timeline points, sorted cashflows, one exit, breakdown keys); registry contract test passes |
| 6 | Workspace: add twice, overrides, share link round-trip | PASS | Tests S23, S26 |
| 7 | Compare with FD and 2 to 5 mixed calculators | PASS | comparison.md: tests S24, S25; screens/S1-compare.png, S25-compare.png |
| 8 | Reference tests with sources, README | PASS | 48 tests, 9 "source:" tags incl. hand-derived (live Groww runs, Calxo and CalculatorLib printed examples, independent hand model); README lists inputs, model, horizon, rates |
| 9 | No pair logic, no single-number result, no maths in UI | PASS | view.tsx formats only; maths in index.ts; no shared file changed |
| 10 | Simplicity rules | PASS | 4 fields (competitors: Groww 3, Calxo 3, CalculatorLib 3; the extras are the monthly/yearly choice and the term, both change the answer); no advanced field; payout shown once in the headline; warning drawn once by the shared card |
| 11 | Own page: slug, title, H1, intro, FAQ, related, sitemap, nav | PASS | seo.json slug ppf-calculator; prerender wrote ppf-calculator/index.html and the sitemap entry; appears in the picker (screens) |
| 12 | Tax year note, rates as of date, referral flag for securities | PASS | "Rates as of 23 Dec 2026" with quarter and source on the page; rate in core/small-savings-constants.ts with source, quote, checkedOn (daily rules check reads it); tax row says tax-free and no deposit saving under the new regime; securitiesExposure not set (no securities) |
| 13 | Year table grouped by year, opens into months, shared component | PASS | view.tsx uses YearMonthTable (Deposited, Interest added, Balance at year end); test S17 opens years into at most 12 months |
