# Research: Stock average price (`stock-average`)
Step 1 of docs/roadmap/LOOP.md. Wave 3, rank 10. Question answered: "I bought the same share several times. What is my average price, and what if I buy more at today's price?"

## Sources
| Site | URL | Opened on | Live run or printed example |
|---|---|---|---|
| 1. Groww | https://groww.in/calculators/stock-average-calculator | 2026-12-23 | live run |
| 2. Fermor | https://fermor.in/calculators/stock-average-calculator | 2026-12-23 | live run (sample A and the "buy more" example; page text read for the rest) |
| 3. Fincover | https://www.fincover.com/investment/financial-calculators/stock-average-calculator/ | 2026-12-23 | live run |
Also looked for and not usable: Kotak Securities (the old calculator address now redirects to the Kotak Neo home page), Bajaj Finserv (an article with no calculator widget).

How the live runs were done: each page was opened in the user's real Chrome (browser tool, a fresh tab of my own); the number boxes were set by a script that fires the page's own input events, then the result text was read from the page (Groww, Fincover) or from a screenshot (Fermor). Nothing was submitted, no sign-up form touched. On Groww the result appears as soon as the fields change (the page text also says "click Calculate Average"; the button was not needed).

## Fields
| Field | Groww | Fermor | Fincover | We | Why |
|---|---|---|---|---|---|
| Quantity of each buy | yes, "Share 1", "Share 2", "Add More" | yes, up to 10 lots, "Add lot" | yes, "Add More" | **keep** | The question needs it |
| Price of each buy | yes | yes | yes | **keep** | The question needs it |
| Date of each buy | no | no | no | **drop (not asked)** | Nobody needs a date for an average; the owner's rule is quantity and price only |
| Number of buys | start with 2, add more without limit | start with 3, up to 10 | start with 2, add more | **keep: start with 2 rows and a "+ Add another purchase" button, up to 50 rows** (Groww and Fincover are unlimited, Fermor 10) | Matches what visitors expect on the three sites; every row's shares and price stay visible and editable, nothing to tap open |
| Current price | no | yes ("Current market price"), defaults to 440 | no | **keep** | Needed for "am I in profit?" and for Compare, which values the holding at a price |
| Buy more: shares | no | yes ("Shares to buy") | no | **keep** | The usual follow-up question |
| Buy more: price | no | yes ("At price", blank = current price) | no | **keep (blank = current price)** | "At today's price" is the common case; a limit price is the other |
| Target average price | no | yes ("shares to buy to reach it") | no | **drop** | Reverse solving; the visitor can change "buy more" and watch the average; one more field to explain |
| Stock name | no | yes (optional) | no | **drop** | Not used in the maths |
| Brokerage, STT, charges | no | not included (article says add them to the price) | no | **drop** | The user's numbers as typed; the help says to include charges in the price if wanted |
| Currency | no | yes | no | **drop** | India only |
Outputs seen: Groww: total shares, total amount and average price, all rounded to whole rupees. Fincover: total amount, total shares, average price to the paisa. Fermor: average buy price, total shares, total invested, current value, unrealised profit or loss (₹ and %), "average after buying N more", shares to buy for a target, a donut and a lot-by-lot table. None shows a year table (the purchases have no dates).

## Sample inputs and outputs
Quantity first, then price. All live runs, 2026-12-23.
| # | Inputs | Groww | Fermor | Fincover | Hand: Σ(qty × price) ÷ Σ qty |
|---|---|---|---|---|---|
| A | 100 @ ₹250, 200 @ ₹275 | 300 shares, ₹80,000, average ₹267 | average ₹266.67, 300 shares, invested ₹80,000.00 | ₹80,000, 300 shares, ₹266.67 | 80,000 ÷ 300 = 266.666… |
| B | 0.5 @ ₹1,000.50, 2.5 @ ₹800 (fractional shares) | 3 shares, ₹2,500, ₹833 | not run | ₹2,500.25, 3 shares, ₹833.42 | 2,500.25 ÷ 3 = 833.4166… |
| C | 10 @ ₹500, second row price 0 and quantity 5 | 10 shares, ₹5,000, ₹500 (price 0 clears the box, so the second row is ignored) | not run | ₹5,000, 15 shares, ₹333.33 (the 5 shares at ₹0 count) | 5,000 ÷ 15 = 333.33 (free shares count) |
| D | 7 @ ₹123.45, 13 @ ₹98.76 | 20 shares, ₹2,148, ₹107 | not run | not run | (864.15 + 1,283.88) ÷ 20 = 107.4015 |
| E | A with current price ₹300, then buy 100 more at ₹200 | not offered | current value ₹90,000.00, profit ₹10,000.00 (+12.50%), average after buying 100 more ₹250.00 | not offered | 300 × 300 = 90,000; 90,000 − 80,000; (80,000 + 20,000) ÷ 400 = 250 |
Groww's page also prints sample A as "₹266.66" in its own worked example (truncated); its calculator shows ₹267.
Edge behaviour seen: Groww rounds everything to whole rupees, so fractional shares and paise disappear (B shows ₹2,500 for ₹2,500.25). A row with price 0 is treated as blank on Groww and as free shares on Fincover. Fermor defaults the current price to 440 and the plan to the current price, and says "Not reachable" when its target cannot be met. None gives a message when a row has only a quantity or only a price.

## Rules and rates
None. The average price is arithmetic: total money spent ÷ total shares (formula printed on Groww's page, read 2026-12-23: "((A2*B2)+(A3*B3)+…)/(A2+A3+…)", and on Fermor's page: "Average price = SUM(quantity x price) / SUM(quantity)"). No rate, limit or date to keep current, so no `checkedOn` constant. Note: Fermor's page says the average cost is for tracking and income-tax reporting uses first-in-first-out; our page states no tax rule and deducts none (it only says so), so no source is needed.

## Search titles
Pages that rank (web search 2026-12-23, "stock average price calculator India"): "Stock Average Calculator" (Groww, Kotak Securities, Fermor), "Stock Average Calculator: Check Average Share Price" (Groww's title tag), Fincover "Stock Average Calculator 2025 Easy Guide & Tips". Ours: "Stock Average Price Calculator India — Average Cost of Your Shares" with the buy-more and compare angle.

## Differences
Step 6, 2026-12-23. Ours against the three sites (our numbers from `analyse` and the headline; theirs from the live runs above):
| Sample | Ours | Groww | Fermor | Fincover | Who is right |
|---|---|---|---|---|---|
| A: 100 @ 250 and 200 @ 275 | ₹266.67 | ₹267 | ₹266.67 | ₹266.67 | All agree; Groww rounds to whole rupees |
| B: 0.5 @ 1,000.50 and 2.5 @ 800 | ₹833.42, spent ₹2,500.25 | ₹833, ₹2,500 | not run | ₹833.42, ₹2,500.25 | We and Fincover; Groww rounds away the paise |
| C: 10 @ 500 and 5 @ 0 | ₹333.33 (free shares count) | treats 0 as blank | not run | ₹333.33 | We and Fincover |
| D: 7 @ 123.45 and 13 @ 98.76 | ₹107.40 | ₹107 | not run | not run | All agree to the rupee |
| E: A with current 300, 100 more at 200 | value ₹90,000, profit +₹10,000 (+12.50%), new average ₹250.00 | n/a | same | n/a | Agree |
Other differences, on purpose: purchases are rows with a "+ Add another purchase" button (no count to pick, up to 50) and every row's shares and price stay visible; a blank or half-filled row is left out with a plain warning instead of silently; one sentence headline; the page says it is arithmetic only and never tells the visitor to buy or sell.
