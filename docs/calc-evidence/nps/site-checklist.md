# Site checklist: NPS
Step 9. Rows from docs/roadmap/SITE-CHECKLIST.md. Checked on 2026-12-23.
| N | Requirement | Result | Evidence |
|---|---|---|---|
| 1 | Mobile first: no sideways scroll at 360 and 390px, 16px inputs, 44px taps | PASS | `npm run test:mobile` (extended audit) passes for /nps-calculator/ at 360 and 390px (scrollWidth 360 and 390); screens/S1-page.png, S17-page.png |
| 2 | Own folder, self-registering, no import from another calculator | PASS | src/calculators/nps/ only (index.ts, view.tsx, seo.json, README.md, nps.test.ts); imports only core/, lib/ and components/; the registry picked it up with no other edit |
| 3 | Schema form, Indian defaults, lakh/crore, works with zero edits | PASS | 8 fields from the schema (2 under Advanced), ₹10,000 hint ₹10,000, opens on "At 60 you would have about ₹2.08Cr…" (screens/S1-page.png) |
| 4 | Pure compute, validates inputs, clear errors | PASS | Tests S26, S32 (every limit one step outside and blanks rejected naming the field); compute has no UI or network |
| 5 | Standard result: dated monthly cashflows, timeline, summary, breakdown | PASS | Tests S1, S20, S21, S42 (dated cashflows, 361 timeline points, breakdown keys corpus, lump, annuity, pension, lumpTax, pensionTax); the registry contract test passes |
| 6 | Workspace: add twice, overrides, share link round-trip | PASS | Test S29 (two NPS cards, government and private; share link) |
| 7 | Compare with FD and 2 to 5 mixed calculators | PASS | comparison.md: test S29; screens/S1-compare.png |
| 8 | Reference tests with sources, README | PASS | 55 tests, 7 "source:" tags including hand-derived ones and three live runs of Kotak Neo and FundsIndia reproduced to the rupee under their convention; README lists inputs, formula, assumptions |
| 9 | No pair logic, no single-number result, no maths in UI | PASS | view.tsx only formats and calls figuresFor/headlineFor from index.ts; no change to workspace, comparison or any shared file |
| 10 | Simplicity rules | PASS | 6 visible fields plus two optional under Advanced, close to Kotak Neo and FundsIndia; no duplicate field; blank rejected, not defaulted; each figure stated once (headline, three tiles); warnings drawn once by the shared card |
| 11 | Own page: slug, title, H1, intro, FAQ, related, sitemap, nav | PASS | seo.json; prerender wrote nps-calculator/index.html and the sitemap entry; it appears in the picker (screens) |
| 12 | Tax year note, rates as of date, referral flag for securities | PASS | Tax note with sources and "as of 23 Dec 2026" and "Not tax advice" on the page; securitiesExposure false (NPS is not bought through a broker the site refers) |
| 13 | Year table grouped by year, opens into months, shared component | PASS | view.tsx uses YearMonthTable (You pay in, You receive, Value); year-month-coverage test passes; tests S28 and S41 open a year into at most 12 months |
