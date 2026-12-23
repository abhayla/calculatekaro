# Site checklist: XIRR
Step 9. Rows from docs/roadmap/SITE-CHECKLIST.md. Checked on 2026-12-23.
| N | Requirement | Result | Evidence |
|---|---|---|---|
| 1 | Mobile first | PASS | `npm run test:mobile` passes for /xirr-calculator/ at 360 and 390px (scrollWidth equals the screen width); screens/S1-page.png shows the row cards, 16px fields and full-width choice buttons from the shared rows editor |
| 2 | Own folder, self-registering | PASS | src/calculators/xirr/ only (index.ts, solver.ts, format.ts, view.tsx, seo.json, README.md, test); it imports core/, lib/ and components/ only; the registry picked it up with no other edit |
| 3 | Schema form, Indian defaults | PASS | Schema form with a rows field, Worth now and As on; defaults open on the answer 15.51% (screens/S1-page.png); amounts in lakh style on the page |
| 4 | Pure compute, clear errors | PASS | Tests S8 to S19, S42, S46, S47: each error names the row or field; compute has no UI or network |
| 5 | Standard result | PASS | Tests S1 and S24 (dated cashflows, 37 timeline points, breakdown keys xirr, putIn, gotBack, gain); the contract test in the registry suite passes |
| 6 | Workspace, share link | PASS | Tests S27 (two cards), S28 and S28b (share link round-trip); overrides use the shared assumptions unchanged |
| 7 | Compare with FD and others | PASS | comparison.md: tests S27, S27b, S28; screens/S1-compare.png |
| 8 | Reference tests with sources, README | PASS | 66 tests, more than 5 `source:` tags including hand-derived ones (S4, S5, S7, S33, S49); README lists inputs, formula, Compare mapping and assumptions |
| 9 | No pair logic, no maths in UI | PASS | view.tsx only formats and reads the breakdown; maths is in index.ts and solver.ts. Shared changes: the rows editor columns (PR 57 from the stock average thread) and one rule in core/comparison.ts (an exit of exactly 0 counts as money back), both generic and tested |
| 10 | Simplicity rules | PASS | 3 fields (rows, Worth now, As on) against 4 to 5 on the broker pages; no advanced field; no duplicate field; blank rejected, never defaulted; the rate is stated once (headline); the several-answers note is drawn once by the shared card |
| 11 | Own page | PASS | seo.json (slug xirr-calculator, title, H1, intro, 5 FAQ, related); prerender wrote xirr-calculator/index.html and the sitemap entry; catalogue test passes |
| 12 | Tax note, rates, referral flag | PASS | No tax rule and no rate applies (research.md); the page says before tax and the shared planning-grade note shows; no securitiesExposure flag since the asset is unknown |
| 13 | Year table opens into months | PASS | view.tsx uses YearMonthTable (columns Put in, Got back, Worth); year-month-coverage test passes; tests S34 and S44 open a year into at most 12 months |
