# Site checklist: SWP
Step 9. Rows from docs/roadmap/SITE-CHECKLIST.md. Checked on 2026-12-23.
| N | Requirement | Result | Evidence |
|---|---|---|---|
| 1 | Mobile first: no sideways scroll at 360 and 390px, 16px inputs, 44px taps | PASS | Page scrollWidth 360 and 390 at both widths; inputs 16px, 44px high (Playwright, swp-360-full.png, swp-390-full.png) |
| 2 | Own folder, self-registering, no import from another calculator | PASS | src/calculators/swp/ only; registry tests pass; swp imports only core/ and lib/ |
| 3 | Schema form, Indian defaults, lakh/crore, works with zero edits | PASS | 5 fields from schema, ₹50,00,000 shown as ₹50.00L, default shows an answer |
| 4 | Pure compute, validates inputs, clear errors | PASS | Tests S21, S28, S29 (message names the field); compute has no UI or network |
| 5 | Standard result: dated monthly cashflows, timeline, summary, breakdown | PASS | Contract test and S5, S18, S19 (timeline H+1 points, finite) |
| 6 | Workspace: add twice, overrides, share link round-trip | PASS | Tests S22 and S24 |
| 7 | Compare with FD and 2 to 5 mixed calculators | PASS | Mechanics pass for 2 and 5 cards (comparison.md); the earlier FD auto-link finding is fixed (PR 44) and re-checked in comparison.md |
| 8 | Reference tests with sources, README | PASS | 54 tests, 8 source tags incl. hand-derived; README lists inputs, formula, assumptions |
| 9 | No pair logic, no single-number result, no maths in UI | PASS | view.tsx only formats; all maths in index.ts; no change to workspace or comparison engine |
| 10 | Simplicity rules | PASS | No duplicate field, one-line help, numbers as typed (blank rejected, not defaulted); "Money lasts" shown once on the page (headline); documented repeat: last table row vs value at horizon |
| 11 | Own page: slug, title, H1, intro, FAQ, related, sitemap, nav | PASS | seo.json; prerender wrote swp-calculator/index.html and sitemap entry; appears in the picker |
| 12 | Tax year note, rates as of date, referral flag for securities | PASS | Tax note says "Rates as of 23 Dec 2026 (Income-tax Act 2025, sections 196 and 198)"; page header shows Tax Year 2026-27; securitiesExposure true |
| 13 | Year table grouped by year, opens into months, shared component | PASS | src/calculators/swp/view.tsx uses YearMonthTable (columns Withdrawn, Balance left); year-month-coverage test passes; a year opens into its months (checked at 390px, swp/v3/) |
