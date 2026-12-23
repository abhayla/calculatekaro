# Site checklist: Sukanya Samriddhi
Step 9. Rows from docs/roadmap/SITE-CHECKLIST.md. Checked on 2026-12-23.
| N | Requirement | Result | Evidence |
|---|---|---|---|
| 1 | Mobile first: no sideways scroll at 360 and 390px, 16px inputs, 44px taps | PASS | `npm run test:mobile` passes for /sukanya-samriddhi-calculator/ at 360 and 390px (scrollWidth 360 and 390); screens/S1-page.png, S21-page.png |
| 2 | Own folder, self-registering, no import from another calculator | PASS | src/calculators/sukanya/ (index.ts, view.tsx, format.ts, seo.json, README.md, test) plus an entry in core/small-savings-constants.ts; imports only core/, lib/, components/; test S39 scans for a PPF import |
| 3 | Schema form, Indian defaults, lakh/crore, works with zero edits | PASS | 4 fields from the schema, defaults age 5, ₹1,50,000, once a year, rate from the rates file; opens on a believable payout (screens/S1-page.png) |
| 4 | Pure compute, validates inputs, clear errors | PASS | Tests S10, S11, S30 (messages name the field); compute has no UI or network |
| 5 | Standard result: dated monthly cashflows, timeline, summary, breakdown | PASS | Test S20 (H+1 timeline points, sorted cashflows, one exit, breakdown keys); registry contract test passes |
| 6 | Workspace: add twice, overrides, share link round-trip | PASS | Tests S22, S25 |
| 7 | Compare with FD and 2 to 5 mixed calculators | PASS | comparison.md: tests S23, S24; screens/S1-compare.png, S24-compare.png |
| 8 | Reference tests with sources, README | PASS | 39 tests, 5 "source:" tags incl. hand-derived (live Kotak Neo, BankBazaar, closed form); README.md in the folder lists inputs, model and horizon |
| 9 | No pair-specific logic, no single-number result, no maths in UI components, no calculator-specific change to Workspace | PASS | Diff touches only the new folder, the rates file (one added entry), evidence and the saved reference; view.tsx only formats figures from ssyRun and the result |
| 10 | Simplicity: user's numbers as typed, no duplicate fields, no figure twice, no cap, keep simple | PASS | 4 fields against 3 on Groww and Kotak; no start-year field (the Workspace start date is the opening date); the payout is stated once (test S37); the 15% rate limit is the same sanity cap PPF carries |
| 11 | Own page: slug, title, H1, intro, FAQ, related links, sitemap, in nav and home | PASS | seo.json (7 FAQs, related links); prerender wrote /sukanya-samriddhi-calculator/ and the sitemap entry; catalogue test passes; the nav and home screenshot lists Sukanya Samriddhi |
| 12 | Tax note and "Rates as of" where a rate applies; securities flag only for securities | PASS | "Rates as of 23 Dec 2026: 8.2% for October to December 2026 (Ministry of Finance memo of 30 Sep 2026)" from the same constants entry (test S17, S26); Tax row says tax-free, new regime, not tax advice; securitiesExposure not set |
| 13 | Year table by year, opens into months, shared component | PASS | view.tsx uses the shared YearMonthTable; test S16 (22 year rows for a December start, 1-month first year, 11-month last year, each opens into at most 12 months); the year-month-coverage test passes |
