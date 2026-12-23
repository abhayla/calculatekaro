# Site checklist: Stock average price
Step 9. Rows from docs/roadmap/SITE-CHECKLIST.md. Checked on 2026-12-23.
| N | Requirement | Result | Evidence |
|---|---|---|---|
| 1 | Mobile first: no sideways scroll at 360 and 390px, 16px inputs, 44px taps | PASS | `npm run test:mobile` passes for /stock-average-price-calculator/ at 360 and 390px (scrollWidth 360 and 390); screens/S1-page.png, S3-page.png (20 rows), S30-page.png (huge numbers) |
| 2 | Own folder, self-registering, no import from another calculator | PASS | src/calculators/stock-average/ only (index.ts, view.tsx, format.ts, seo.json, README.md, test); imports only core/, lib/ and components/ |
| 3 | Schema form, Indian defaults, lakh/crore, works with zero edits | PASS | Fields from the schema; opens on "Your average price is ₹266.67 a share." (screens/S1-page.png) |
| 4 | Pure compute, validates inputs, clear errors | PASS | Tests S6, S18, S22, S39, S48 (errors name the field and the row) |
| 5 | Standard result: dated monthly cashflows, timeline, summary, breakdown | PASS | Tests S1 (two cashflows, 13 timeline points), S24; the registry contract test passes |
| 6 | Workspace: add twice, overrides, share link round-trip | PASS | Tests S26, S27, S44, S49 |
| 7 | Compare with FD and 2 to 5 mixed calculators | PASS | comparison.md: tests S25, S26 |
| 8 | Reference tests with sources, README | PASS | 51 tests, 6 "source:" tags (live runs of Groww, Fermor, Fincover; hand-derived formulas); README lists inputs, formula, Compare reading, assumptions |
| 9 | No pair logic, no single-number result, no maths in UI | PASS | view.tsx only formats `analyse` results; maths in index.ts. Shared change (rows columns, quantity field) is generic and in its own PR |
| 10 | Simplicity rules | PASS | Numbers as typed (no benchmarks, no charges split out); no duplicate field; the average is stated once (headline); warnings drawn once by the shared card |
| 11 | Own page: slug, title, H1, intro, FAQ, related, sitemap, nav | PASS | seo.json; prerender wrote stock-average-price-calculator/index.html and the sitemap entry; it appears in the picker |
| 12 | Tax year note, rates as of date, referral flag for securities | PASS | Tax rate from core/tax-constants.ts (source and date there); the page shows "Not tax advice." when tax is shown; securitiesExposure is true so the shared Zerodha button and disclosure show, wording untouched |
| 13 | Year table grouped by year, opens into months, shared component | PASS | view.tsx uses the shared ResultByYear; test S28 opens a year into 12 months |
