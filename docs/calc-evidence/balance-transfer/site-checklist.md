# Site checklist: Home Loan Balance Transfer
Step 9. Rows from docs/roadmap/SITE-CHECKLIST.md. Checked on 2026-12-23.
| N | Requirement | Result | Evidence |
|---|---|---|---|
| 1 | Mobile first: no sideways scroll at 360 and 390px, 16px inputs, 44px taps | PASS | `npm run test:mobile` passes for /home-loan-balance-transfer-calculator/ at 360 and 390px; screens/S1-page.png |
| 2 | Own folder, self-registering, no import from another calculator | PASS | src/calculators/balance-transfer/; imports only core/, lib/, components/; test S33 scans for it |
| 3 | Schema form, Indian defaults, lakh/crore, works with zero edits | PASS | 6 fields from the schema; opens on a believable saving (screens/S1-page.png) |
| 4 | Pure compute, validates inputs, clear errors | PASS | Test S21 (every boundary and the shared messages); maths in switch-math.ts |
| 5 | Standard result: dated monthly cashflows, timeline, summary, breakdown | PASS | Test S30 and the registry contract test |
| 6 | Workspace: add twice, overrides, share link round-trip | PASS | Tests S26, S29 |
| 7 | Compare with FD and 2 to 5 mixed calculators | PASS | comparison.md; screens/S1-compare.png |
| 8 | Reference tests with sources, README | PASS | 43 tests, 5 "source:" tags incl. hand-derived; README.md lists inputs, model, horizon |
| 9 | No pair-specific logic, no single-number result, no maths in UI components, no calculator-specific change to Workspace | PASS | Diff touches the new folder, one new core constants file, evidence and the saved reference; view.tsx only formats figures from switchPlan (test S33) |
| 10 | Simplicity: user's numbers as typed, no duplicate fields, no figure twice, no cap, keep simple | PASS | 5 fields plus one optional; one all-in cost, no fee buckets; each total appears once |
| 11 | Own page: slug, title, H1, intro, FAQ, related links, sitemap, in nav and home | PASS | seo.json (6 FAQs); prerender wrote /home-loan-balance-transfer-calculator/ and the sitemap entry; the nav and Compare list show it |
| 12 | Tax note and "Rates as of" where a rate applies; securities flag only for securities | PASS | "Rules as of 23 Dec 2026" from core/loan-rules-constants.ts (test S31); tax row says none under the new regime; securitiesExposure not set |
| 13 | Year table by year, opens into months, shared component | PASS | view.tsx uses the shared YearMonthTable; test S16 (16 year rows, 2027 opens into 12 months) |
