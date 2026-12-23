# Site checklist (applies to every calculator)
SSOT for the rows the loop gate checks in `docs/calc-evidence/<id>/site-checklist.md`. The gate guard blocks PRs that change this file; Abhay changes it. See `docs/roadmap/LOOP.md` section 3.

Each calculator copies the table into `docs/calc-evidence/<id>/site-checklist.md` as `| N | requirement | PASS | evidence |` rows.
| # | Requirement (source) | How it is checked |
|---|---|---|
| 1 | Mobile first: no sideways scroll at 360 and 390px, 16px inputs, 44px taps, tables scroll inside their card, readable chart labels (project rule 0) | Mobile audit (Step 0 extends it beyond overflow) plus screenshots |
| 2 | Own folder, self-registering, no import from another calculator (rule 1) | Existing registry tests |
| 3 | Inputs declared as a schema, form auto-generated, no hand-built form, Indian defaults and lakh/crore format, works with zero edits (rule 2) | Contract tests and reviewer |
| 4 | Pure `compute`, validates inputs, clear errors (rule 3) | Schema validation tests |
| 5 | Standard result: dated monthly cashflows, timeline, summary (invested, final value, gain, XIRR, post-tax, real value, liquidity, risk), non-empty breakdown (rule 4) | Existing contract test |
| 6 | Workspace: add twice with different inputs, global assumptions and per-calculator overrides, save and share link round-trip (rule 5) | Registry and workspace tests |
| 7 | Compare with FD and with 2 to 5 mixed calculators: metric table, winner by metric, overlaid chart, cashflow table (rule 6) | Existing comparison test, plus a new 5-instance test per calculator (`comparison.md`) |
| 8 | Reference-value tests with sources, contract test, registry test, README with inputs, formula, assumptions (rule 7) | Loop gate |
| 9 | No pair-specific logic, no single-number result, no maths in UI components, no calculator-specific change to Workspace (Don'ts) | Reviewer reads the diff |
| 10 | Simplicity: user's numbers as typed, no duplicate fields, no figure shown twice, no field cap, keep it simple (`SIMPLICITY.md`) | Reviewer and the existing simplicity test |
| 11 | Own page: slug, title, H1, intro, FAQ, related links, sitemap, in the nav and home list (`seo.json`) | Catalogue test, deploy smoke check |
| 12 | Tax year and "not tax advice" note where tax applies; "Rates as of <date>, source" shown for any rate or rule (section 15, item 6); Zerodha referral flag only for securities (`securitiesExposure`) | Reviewer |
| 13 | Any table over time is grouped by year and opens into months, like Home Loan and Under-construction. One shared component fed by the standard result; no calculator builds its own (see 3.1) | Automated: a test fails if a calculator file hand-builds a year table; each calculator's test renders its default result and checks a year row opens to at most 12 month rows |

