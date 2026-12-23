# Site checklist: Emergency fund
Step 9. Rows from docs/roadmap/SITE-CHECKLIST.md. Checked on 2026-12-23.
| N | Requirement | Result | Evidence |
|---|---|---|---|
| 1 | Mobile first: no sideways scroll at 360 and 390px, 16px inputs, 44px taps | PASS | `npm run test:mobile` passes for /emergency-fund-calculator/ at 360 and 390px (scrollWidth 360 and 390); screens/S1-page.png, S27-page.png (extreme values) |
| 2 | Own folder, self-registering, no import from another calculator | PASS | src/calculators/emergency-fund/ only (index.ts, view.tsx, format.ts, seo.json, README.md, test); imports only core/, lib/ and components/; the registry picked it up with no other edit (the test file imports other calculators only to compare against them) |
| 3 | Schema form, Indian defaults, lakh/crore, works with zero edits | PASS | 5 fields from the schema (one advanced), ₹40,000 spending, ₹40,000 shown as the ₹40,000 hint under the field, opens on "You will reach your ₹2,40,000 emergency fund in 1 year 6 months." (screens/S1-page.png) |
| 4 | Pure compute, validates inputs, clear errors | PASS | Tests S10, S12, S13, S15 (the error names the field: "must be at least 1", "must be a finite number"); compute has no UI or network |
| 5 | Standard result: dated monthly cashflows, timeline, summary, breakdown | PASS | Tests S1 (dated cashflows, 25 timeline points), S3 (contract fields, breakdown keys needed, coveredNow, stillToSave, reachIn); the registry contract test passes |
| 6 | Workspace: add twice, overrides, share link round-trip | PASS | Tests S23 (two cards, different inputs) and S24 (share link) |
| 7 | Compare with FD and 2 to 5 mixed calculators | PASS | comparison.md: tests S22a, S22b, S22c, S23; screens/S1-compare.png |
| 8 | Reference tests with sources, README | PASS | 45 tests, "source:" tags on the live PGIM India, Finnovate and hand-derived cases; README lists inputs, formula, assumptions |
| 9 | No pair logic, no single-number result, no maths in UI | PASS | view.tsx only formats and reads the breakdown and timeline; all maths in index.ts; no change to workspace, comparison or any shared file |
| 10 | Simplicity rules | PASS | 5 fields (4 competitor sites have 4 to 5); one spending amount, no list of expense types; the months of cover are the visitor's choice with no warning or typical range; blank rejected, not defaulted; each figure appears once on the page (headline sentence, three tiles, table; only the target amount is in both the headline and the "You need" tile); the not-complete warning is drawn once by the shared card |
| 11 | Own page: slug, title, H1, intro, FAQ, related, sitemap, nav | PASS | seo.json; prerender wrote emergency-fund-calculator/index.html and the sitemap entry; it appears in the Compare picker (screens/S1-compare.png) |
| 12 | Tax year note, rates as of date, referral flag for securities | PASS | No rate or rule applies (research.md "Rules and rates: None"); the interest is taxed at the Workspace slab as for the FD and the shared "Planning-grade estimates, not tax advice" note shows; securitiesExposure is not set (savings account, FD or liquid fund) |
| 13 | Year table grouped by year, opens into months, shared component | PASS | view.tsx uses YearMonthTable (columns Saved in the year, Fund at year end); the year-month-coverage test passes; test S25 opens the first year into its 9 months |
