# Review of the finished work: Sukanya Samriddhi
Step 11. Written from the reports of a fresh reviewer who read the research, spec and the diff against the integration branch, re-ran the competitor calculators in a real Chrome, fetched the official rules and ran their own scripts, and of a second fresh reviewer who re-checked the fixes. Run on 2026-12-23.
reviewer: fresh
open-findings: 0
verdict: PASS

## Side by side
| Site | Inputs | Their output | Our output |
|---|---|---|---|
| https://www.kotakneo.com/calculator/sukanya-samriddhi-yojana-calculator/ (live) | ₹10,000 a year, age 5, start 2026 | ₹4,78,808 (invested ₹1,50,000, interest ₹3,28,808, matures 2047) | ₹4,78,807.94 |
| https://www.kotakneo.com/calculator/sukanya-samriddhi-yojana-calculator/ (live) | ₹1,50,000 a year, age 5, start 2026 | ₹71,82,119 (invested ₹22,50,000) | ₹71,82,119.17 |
| https://www.kotakneo.com/calculator/sukanya-samriddhi-yojana-calculator/ (live) | ₹250 a year, age 5, start 2026 | ₹11,970 (invested ₹3,750) | ₹11,970.20 |
| https://groww.in/calculators/sukanya-samriddhi-yojana-calculator (live) | ₹10,000 a year (default, start 2021) | ₹4,61,839 | ₹4,78,807.94 |
| https://groww.in/calculators/sukanya-samriddhi-yojana-calculator (live) | ₹1,50,000 a year | ₹69,27,578 (invested ₹22,50,000) | ₹71,82,119.17 |
| https://www.bankbazaar.com/saving-schemes/sukanya-samriddhi-account-calculator.html (live, default only) | ₹6,000 a year, rate fixed (page still shows 7.6%) | ₹2,63,723 | ₹2,63,722.86 (at 7.6%) |
Our figures are from `ssyRun` for an April start at 8.2% (7.6% for BankBazaar), and agree with an independent month-by-month simulation and the closed form to the paisa. Groww's own 250 row was not re-read in this review; the earlier run (research.md) gave ₹11,546.

**Who is right on Groww.** We are, with Kotak and BankBazaar. India Post para 4(3) allows deposits for 15 years from opening and para 9(1) matures the account at 21 years, which gives 15 deposits compounding to year 21. Groww prints 15 deposits in its own total invested while its FAQ says 14 years, and its output fits no rule-based model.

## Checked
- Scheme rules in the spec against the official India Post PDF (paras 3(1), 3(4), 4(1) to 4(5), 5, 8(1), 9(1), 9(2)) and the 8.2% rate for October to December 2026 against several news sources and the memo copy named in research.md.
- Site checklist (13 rows) and usability (9 items) against the code and tests, not the author's claims: own folder with no PPF import, form from the schema, standard result, no maths in view.tsx beyond formatting, shared YearMonthTable, one statement of the payout, no start-year field, no personal details as defaults.
- Diff scope: outside the calculator folder only one added entry in the rates file, one ledger line, the saved reference file, evidence and the progress file.
- Spot checks by the reviewer's own script: December and January openings, monthly deposits, the leap-day start, age 0 and age 5 values at 18, all matching the spec and tests. No shape-only tests found; no dead field.

## Findings
- Medium (fixed): 25 of the 39 `S*-page.png` screenshots were identical, but usability.md and comparison.md cited them as proof of scenarios that cannot be typed into the form (a shorter horizon, a start date, several cards). Those scenarios are proved by the tests; the three evidence files were reworded to cite only screenshots that carry their own inputs (S1, S11, S21, S30, S25-compare, S34-compare). A second fresh reviewer re-checked the cited files and found one more wrong figure in usability.md U4 (₹1,78,49,769 is the 1 April 2026 figure; the screenshot, fixed at 1 January 2027, shows ₹1,78,81,564); fixed, and the new figure was confirmed against the hand model (₹1,78,81,563.87).
- Low (accepted, not changed): the first deposit's timing assumption is stated on the page; the scheme asks for deposits in multiples of ₹50 and the page uses the number as typed (owner's rule); the 15, 21 and 6 in the page text repeat the constants in index.ts (a scheme rule change would touch both); the rate source is a copy of the memo on a third-party site and the government PDF was not opened (several news sources agree); `monthRows` in view.tsx is a copy of the PPF one (no import between calculators is the rule); in the shared shell the dark sticky headline bar overlaps the form on the first phone screenshot (not specific to this calculator).
