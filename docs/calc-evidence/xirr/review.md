# Independent review: XIRR
Step 11. A different fresh reviewer, who has not seen the author's reasoning. This is the second review pass, on commit a2e39cf. The first pass (a different fresh reviewer) failed on one Medium finding, listed below as fixed; the second reviewer re-checked the fix and the whole calculator and found no High or Medium.
reviewer: fresh
open-findings: 0
result: PASS
verdict: PASS

## Side by side
Neither reviewer could re-run the competitor sites (the browser tool needs a person to pick a browser). Their output cells therefore read "not re-run by the reviewer". The author's live runs of 2026-12-23 are in research.md. "Our output" is the reviewer's run through the real code, checked against the reviewer's own reference solver. Open item for a person with a browser: re-type the sample inputs on the sites.
| Site | Inputs | Their output | Our output |
|---|---|---|---|
| https://sum.money (XIRR calculator, sample D) | five Put in 1,00,000 rows (15 Jan 2023, 15 Jul 2023, 15 Jan 2024, 15 Jul 2024, 15 Jan 2025); Worth now 6,80,000 on 22 Mar 2026 | not re-run by the reviewer (author live run: 14.86%) | 14.8641%, "Your money grew 14.86% a year." (reviewer reference 14.8641%) |
| https://www.kotaksecurities.com (Kotak Neo XIRR calculator, sample A) | 60 Put in rows of 5,000 on the 1st of each month from Jan 2023; 5,00,000 on 31 Dec 2027 | not re-run by the reviewer (author live run: 20.53%) | 20.5348% (reference 20.5348%), headline 20.53% |
| https://www.5paisa.com (XIRR calculator, default-style rows) | default rows, Worth now 85,000 on 10 Jan 2026 | not re-run by the reviewer (author live run of the 5paisa default, 11.04%, is a different input) | 15.5111% (reference 15.5111%), headline 15.51% |

## Checked again
Second pass: spec, index.ts, solver.ts, format.ts, view.tsx and the tests read; site-checklist.md read only; research.md, scenarios.json and usability.md not read in full; `npm run test:mobile` not re-run. Own reference solver agreed with the real code on: default rows, sum.money D, the 60-row Kotak sample, rows in reverse order, a two-answer case (10%), a total loss (−100 and "You lost all the money you put in."), a Took-out-first case (144.46% with a second root near 3,148%), a huge case (capped at 10,00,000), a tiny case (−99.9999999999, shown as 99.99%). Compare mapping for horizons 12, 36 and 120 matched S24, S25, S26. Invalid inputs give no result and no stale result. The first reviewer's fix at index.ts:85-87 was checked directly. Screens S1, S10, S12 at 390px looked right. Add-row, clamped dates, 200 rows and the share link were checked only through the existing tests (S32, S43, S28b, S19), not driven in a browser.
First pass, also by a fresh reviewer: own reference agreed on default rows, sample D, the Kotak sample, S2, a two-answer case, a total loss, S20, S21b, S26, S39, the year table, validation order S42 and S47, and the one change in core/comparison.ts; scenarios S1, S2, S6, S10 to S14, S20, S21b, S22, S23, S26, S33, S36, S38 to S40, S42, S46 and S47 re-run through the code.

## Findings
1. Medium (first pass), fixed in a2e39cf: the "All your dates fall on one day" message could show beside a row-date message (a blank new first row, "2023-02-31", a date before 1980); the spec could be read two ways. Resolved as "never beside a date message" (the spec's sentence in Standard behaviours). Second reviewer confirmed the guard in index.ts:85-87.
2. Low (second pass), fixed: the "S12 extra" test was weak. It now also covers a row on the As on day plus a blank-date row.
3. Low, no action: the dark answer bar over row 2 in the full-page screenshots is the shared sticky phone answer bar captured mid-page; it is not part of this calculator.
4. Low, no action: the shared Compare table prints a negative net gain as "₹-1,00,000" (shared code; the spec accepts it).
5. Low, open: competitor figures in research.md and comparison.md are the author's live runs; no reviewer re-ran them (see Side by side).
