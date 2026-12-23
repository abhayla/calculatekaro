# Site checklist: 8th Pay Commission
Step 9. Rows from docs/roadmap/SITE-CHECKLIST.md. Checked on 2026-12-23.
| N | Requirement | Result | Evidence |
|---|---|---|---|
| 1 | Mobile first: no sideways scroll at 360 and 390px, 16px inputs, 44px taps | PASS | npm run test:mobile ok at 360 and 390 for /8th-pay-commission-calculator/ (scrollWidth equals width); screenshot eighth-pay/default-390.png |
| 2 | Own folder, self-registering, no import from another calculator | PASS | src/calculators/eighth-pay/ only; imports core/ and lib/; registry tests pass |
| 3 | Schema form, Indian defaults, lakh/crore, works with zero edits | PASS | 5 fields from the schema; default (35,400 basic, 1.83, DA 63%) shows an answer straight away |
| 4 | Pure compute, validates inputs, clear errors | PASS | Tests S11, S13, S14, S46, S50 (blank and out-of-range inputs give a message naming the field) |
| 5 | Standard result: dated monthly cashflows, timeline, summary, breakdown | PASS | Contract test and S24 to S30; timeline is the cumulative extra pay, finite everywhere |
| 6 | Workspace: add twice, overrides, share link round-trip | PASS | Scenario run opens every scenario from a #w= link; tests on two cards |
| 7 | Compare with FD and 2 to 5 mixed calculators | PASS | comparison.md: with FD and with four others, XIRR n/a, excluded from the return winner |
| 8 | Reference tests with sources, README | PASS | 63 tests, 7 source tags including 3 hand-derived; README lists inputs, formula, assumptions |
| 9 | No pair logic, no single-number result, no maths in UI | PASS | view.tsx formats only; maths in index.ts; the only shared-code change is one type-only line (PercentField unit "×") |
| 10 | Simplicity rules | PASS | 5 fields, no duplicate field, numbers as typed (blank rejected, not defaulted); each figure shown once |
| 11 | Own page: slug, title, H1, intro, FAQ, related, sitemap, nav | PASS | seo.json; prerender wrote 8th-pay-commission-calculator/index.html and the sitemap entry |
| 12 | Tax year note, rates as of date, referral flag for securities | PASS | Page says "Estimate ... Rates as of 23 Dec 2026; check again by 3 May 2027"; no securities, so no referral block needed |
| 13 | Year table grouped by year, opens into months, shared component | PASS | view.tsx uses YearMonthTable (Extra pay received, Total received so far); S31 passes; year-month-coverage test passes |
