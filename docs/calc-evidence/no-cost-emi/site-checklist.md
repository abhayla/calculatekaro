# Site checklist: No-cost EMI
Step 9. Rows from docs/roadmap/SITE-CHECKLIST.md. Checked on 2026-12-23.
| N | Requirement | Result | Evidence |
|---|---|---|---|
| 1 | Mobile first | PASS | `npm run test:mobile` passes for /no-cost-emi-calculator/ at 360 and 390px; screens/S1-page.png shows 16px fields and a table inside its scroll wrapper |
| 2 | Own folder, self-registering | PASS | src/calculators/no-cost-emi/ (index.ts, format.ts, view.tsx, seo.json, README.md, test) plus the rule file core/gst-constants.ts; no other calculator is imported and the registry picked it up with no other edit |
| 3 | Schema form, Indian defaults | PASS | Five-field schema, defaults open on the answer ₹1,616 / 11.29% (screens/S1-page.png); lakh grouping |
| 4 | Pure compute, clear errors | PASS | Tests S10, S13 to S19: each error names its field, including the two cross-field rules; compute has no UI or network |
| 5 | Standard result | PASS | Tests S1 and S12 (dated cashflows, 25 timeline points, breakdown keys extra, cashPrice, yearlyRate, emi and more); the registry contract test passes |
| 6 | Workspace, share link | PASS | Test S22 (share link round trip); the card uses the shared assumptions unchanged |
| 7 | Compare with FD and others | PASS | comparison.md: tests S20 and S21; screens/S1-compare.png |
| 8 | Reference tests with sources, README | PASS | 40 tests, more than 5 `source:` tags including hand-derived ones (S1, S8); README lists inputs, formula, result and assumptions |
| 9 | No pair logic, no maths in UI | PASS | view.tsx only formats and reads the breakdown; the maths is in index.ts; no change to shared code except the new rule file |
| 10 | Simplicity rules | PASS | Four plain fields plus one advanced; numbers as typed; a blank is rejected, never defaulted; the answer is stated once (headline) and the rate used is named under it |
| 11 | Own page | PASS | seo.json (slug no-cost-emi-calculator, title, H1, intro, 4 FAQ, related); prerender wrote no-cost-emi-calculator/index.html and the sitemap entry |
| 12 | Tax note, rates, referral flag | PASS | GST 18% in core/gst-constants.ts with sources, a quoted line and the day read (checked by the daily rules check); the page shows the rule, its date and "Not tax advice"; no sellers or banks are named; no referral flag since nothing is bought |
| 13 | Year table opens into months | PASS | view.tsx uses YearMonthTable (columns Paid in the year, Still to pay); the year-month-coverage test passes; test S23 opens the year into 7 months |
