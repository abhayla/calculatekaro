# Independent review: Stock average price
Step 11. A fresh reviewer, who has not seen the author's reasoning.
reviewer: fresh
open-findings: 0
result: PASS
verdict: PASS

## Side by side
The reviewer ran samples A (100 @ 250 + 200 @ 275) and B (0.5 @ 1000.50 + 2.5 @ 800) on two real sites. Fincover was not run.
| Site | Inputs | Their output | Our output |
|---|---|---|---|
| https://groww.in/calculators/stock-average-calculator | A | 300 shares, total ₹80,000, average ₹267 (rounded to whole rupees) | ₹266.67 (rounds to ₹267) |
| https://groww.in/calculators/stock-average-calculator | B | 3 shares, total ₹2,500, average ₹833 (rounded) | ₹833.42 (money spent ₹2,500.25) |
| https://fermor.in/calculators/stock-average-calculator | A (current price 300) | average ₹266.67, 300 shares, invested ₹80,000, value ₹90,000, P&L ₹10,000 (+12.50%) | ₹266.67, 300, ₹80,000, ₹90,000, +₹10,000 (+12.50%) |
| https://fermor.in/calculators/stock-average-calculator | B (current price 300) | average ₹833.42, 3 shares, invested ₹2,500.25, value ₹900.00, P&L -₹1,600.25 (-64.00%) | ₹833.42, 3, ₹2,500.25, ₹900, −₹1,600.25 (−64.00%) |
| https://www.fincover.com/investment/financial-calculators/stock-average-calculator/ | A, B | not run | not applicable |

How each was run: live, in the user's Chrome through the browser tool, in a tab of my own (closed afterwards). Fields were set with the native value setter plus input and change events, with waits, and read back each time. A first Groww attempt put the numbers in the wrong columns (the left box is price, the right is quantity) and showed 525 shares; it was discarded and re-run with the fields reading price 250 / qty 100 / price 275 / qty 200. Fermor's inputs came pre-filled with sample A; I overwrote and read them back. Only runs where the fields held exactly the typed numbers are listed. No form, login or email box was touched. Ours: `analyse` and `headlineFor` from `src/calculators/stock-average/index.ts`, run with `npx tsx`: A 266.67, B 833.4167 (spent 2,500.25, value 900, profit -1,600.25).

## Checked again
- Tests: `npx vitest run src/calculators/stock-average` 51 passed; `npx tsc --noEmit` clean; `npm test` 1847 passed (55 files). Not run: `npm run build`, `npm run test:mobile`, `scripts/loop-gate.mjs` (the CI gate has to cover them).
- Site checklist rows 1-13 re-read against code and evidence. Row 2 imports only core/, lib/, components/. Row 3 defaults 100 @ 250 and 200 @ 275, current price 300, opens on a believable result. Row 5 two dated cashflows. Row 9 maths only in index.ts, view.tsx only formats. Row 11 seo.json slug, FAQ, related links to /sip-calculator/, /cagr-calculator/, /compare-investments/; dist has the prerendered page. Row 12 securities flag shows the shared Zerodha disclosure. Row 13 shared ResultByYear. Screens S1-page and S5-page viewed (390px, no sideways overflow visible).
- U1-U9 re-confirmed: one-sentence headline, no Calculate button, plain labels, blank or half-filled rows give a message or a named warning ("Buys 2 and 3 are left out" in S5), answer right after the form.
- Edge probes (extra inputs): free shares (100 @ 250 + 50 @ 0) gives ₹166.67 and XIRR 80; all-free gives ₹0.00 average, spent 0, XIRR 0 with no NaN; fractional rows exact; blank rows ignored; no current price gives "no profit or loss" warning; current price 0 gives -₹50 and XIRR -100; 50 rows computes (average ₹132.67, XIRR 13.07); extra buy at its own price (₹225.00), at the current price (₹275.00); extra shares with no price anywhere gives a named error on extraPrice; empty rows give the "at least one purchase" error. No NaN or Infinity seen.
- Advice wording: grep of seo.json, view.tsx, index.ts, README for should buy/sell, recommend, good time: nothing. The page states "Arithmetic only. This page does not tell you to buy or sell."

## Findings
No High or Medium findings. Low notes, none blocks PASS.
1. Low. A half-filled row keeps the result visible while the shares-with-no-price row is dropped, so a user who forgets a price sees a different average. The warning names the row, so this is handled.
2. Low. Compare reads all buys as made on the start date (XIRR 12.50% for sample A, 5,900% for a half-row probe with the default 300 price); the page says so in its caption. Worth a glance if users ask.
3. Low. Fincover was not run, so only two of the three planned competitors were compared. Groww rounds to whole rupees; ours shows paise.
