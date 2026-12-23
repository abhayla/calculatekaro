# What PR 43 changes on the existing pages

Numbers on existing calculators do not change: every saved reference in `docs/calc-evidence/_golden/` is the same as on main, except the SWP opening example (new calculator in this PR). This file lists what a visitor will see differently on the pages that were already live. Wording and layout only.

- **Years table.** Car, Cash vs Loan, Credit Card, Rent vs Buy, SIP, FD, Home Loan, Apartment and Under-construction results now show one shared year-by-month table: years open to months. Home Loan and Under-construction gain a Balance column; Under-construction tags the month "EMI starts". Salary has none (one tax year, one figure).
- **Credit Card, SIP, FD** gained a small result view (before they had only the Compare view).
- **"Years to look ahead"** replaces the old "Shared assumptions" help line on Car, Cash vs Loan, FD, SIP, Rent vs Buy, Under-construction.
- **Home page.** A search box; the list is the same grouped list.
- **Compare picker.** Grouped by category; folded closed on a calculator's own page, open on the Compare page.
- **Answer bar.** On phones a bar at the bottom shows the one-sentence answer while scrolling.
- **One-line descriptions** reworded as plain questions for Car Buy, Cash vs Loan, Salary Take-home, 8th Pay, Emergency Fund, Stock Average Price.
- **Compare linking.** A calculator that can fund another (e.g. FD into SWP) no longer silently changes the comparison (PR 44).
- **Deploy workflow.** After the smoke check it runs the saved-number check and the phone audit on the live site; a failure rolls back. Tools are installed before the key is placed.
