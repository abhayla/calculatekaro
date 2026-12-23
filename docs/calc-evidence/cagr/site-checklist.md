# Site checklist: CAGR
Step 9. Rows from docs/roadmap/SITE-CHECKLIST.md. Checked on 2026-12-23.
| N | Requirement | Result | Evidence |
|---|---|---|---|
| 1 | Mobile first: no sideways scroll at 360 and 390px, 16px inputs, 44px taps | PASS | `npm run test:mobile` (extended audit: overflow, 16px fields, 44px taps, extreme values) passes for /cagr-calculator/ at 360 and 390px (scrollWidth 390); screens/S1-page.png, S17-page.png (huge numbers wrap inside the tile instead of being cut) |
| 2 | Own folder, self-registering, no import from another calculator | PASS | src/calculators/cagr/ only (index.ts, view.tsx, format.ts, seo.json, README.md, test); imports only core/, lib/ and components/; the registry picked it up with no other edit |
| 3 | Schema form, Indian defaults, lakh/crore, works with zero edits | PASS | 3 fields from the schema, ₹1,00,000 shown as the ₹1.00L hint, opens on "Your money grew 14.87% a year." (screens/S1-page.png) |
| 4 | Pure compute, validates inputs, clear errors | PASS | Tests S9, S15, S19, S20, S21 (the error names the field: "must be at least 1", "must be a finite number"); compute has no UI or network |
| 5 | Standard result: dated monthly cashflows, timeline, summary, breakdown | PASS | Test S1 (two dated cashflows, 61 timeline points), S4 (contract fields, breakdown keys cagr, totalGrowth, gain); contract test in the registry suite passes |
| 6 | Workspace: add twice, overrides, share link round-trip | PASS | Tests S26 (two cards 14.87% and 8.45%) and S29 (share link) |
| 7 | Compare with FD and 2 to 5 mixed calculators | PASS | comparison.md: tests S27, S28; screens/S27-compare.png |
| 8 | Reference tests with sources, README | PASS | 40 tests, 5 "source:" tags including hand-derived ones (live runs of Groww, 5paisa and Aditya Birla Capital); README lists inputs, formula, period vs horizon, assumptions |
| 9 | No pair logic, no single-number result, no maths in UI | PASS | view.tsx only formats and reads the breakdown; all maths in index.ts; no change to workspace, comparison or any shared file |
| 10 | Simplicity rules | PASS | 3 fields, the same as the three competitors; no advanced field; no duplicate field; blank rejected, not defaulted; the CAGR is stated once on the page (headline); the period-versus-horizon warning is drawn once (by the shared card; the view does not repeat it); the shared Comparison card repeats the summary metrics as for every calculator |
| 11 | Own page: slug, title, H1, intro, FAQ, related, sitemap, nav | PASS | seo.json; prerender wrote cagr-calculator/index.html and the sitemap entry; it appears in the picker (screens) |
| 12 | Tax year note, rates as of date, referral flag for securities | PASS | No tax rule and no rate applies (research.md "Rules and rates: None"); the page says "before tax" and the shared "Planning-grade estimates, not tax advice" note shows; securitiesExposure is not set (the asset is unknown), so no broker referral for this card |
| 13 | Year table grouped by year, opens into months, shared component | PASS | view.tsx uses YearMonthTable (columns Growth in the year, Value at year end); year-month-coverage test passes; test S24 and S25 open a year into at most 12 months |
