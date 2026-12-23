# Site checklist: Gratuity
Step 9. Rows from docs/roadmap/SITE-CHECKLIST.md. Checked on 2026-12-23.
| N | Requirement | Result | Evidence |
|---|---|---|---|
| 1 | Mobile first: no sideways scroll at 360 and 390px, 16px inputs, 44px taps | PASS | npm run test:mobile passes (see usability.md U-notes); 390px screens in screens/ for all 53 scenarios |
| 2 | Own folder, self-registering, no import from another calculator | PASS | src/calculators/gratuity/ only; imports only core/, lib/ and components/ |
| 3 | Schema form, Indian defaults, lakh/crore, works with zero edits | PASS | 7 fields from the schema (3 advanced), default shows ₹3,46,154 (screens/S1-page.png) |
| 4 | Pure compute, validates inputs, clear errors | PASS | Tests S28, S29, S45; compute has no UI or network |
| 5 | Standard result: dated monthly cashflows, timeline, summary, breakdown | PASS | Tests S1, S23, S25 (timeline H+1 points, one exit cashflow, finite) |
| 6 | Workspace: add twice, overrides, share link round-trip | PASS | Tests S33 and S34 |
| 7 | Compare with FD and 2 to 5 mixed calculators | PASS | comparison.md; tests S32, S33, S37, S53 |
| 8 | Reference tests with sources, README | PASS | 53 tests, source tags incl. hand-derived and three live competitor runs; README lists inputs, formula, assumptions |
| 9 | No pair logic, no single-number result, no maths in UI | PASS | view.tsx formats only; no change to workspace or comparison engine or shared code |
| 10 | Simplicity rules | PASS | 4 visible fields, 3 under Advanced; numbers as typed; the answer appears once (headline); no duplicate fields |
| 11 | Own page: slug, title, H1, intro, FAQ, related, sitemap, nav | PASS | seo.json; prerender wrote gratuity-calculator/index.html; appears in the picker |
| 12 | Tax year note, rates as of date, referral flag for securities | PASS | Rules note says "Rates as of 23 Dec 2026" with sources; header shows Tax Year 2026-27; not a securities calculator so no referral flag |
| 13 | Year table grouped by year, opens into months, shared component | PASS | view.tsx uses YearMonthTable (Gratuity received, Gratuity if you leave then); test S35 opens 2031 into its months |
