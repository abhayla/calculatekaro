# Stock average price (`stock-average`)

Answers: "I bought the same share several times. What is my average price, am I in profit at today's price, and what happens to my average if I buy more?" Spec and its reviews: `docs/calc-evidence/stock-average/` (the spec there is the source of truth).

**Inputs:** a list of purchases (shares and price per share; starts with two rows and a "+ Add another purchase" button, up to 50; fractions and paise allowed; a price of 0 counts as free or bonus shares), the current price per share (optional), and an optional "buy more" (shares, and a price that defaults to the current price). Built on the shared repeating-rows input (`inline` quantity and amount columns) and the `quantity` and `fractional` amount field types: `docs/plug-and-play/CONTRACT.md`.

**Formula:** average = Σ(shares × price) ÷ Σ shares over the purchases that count (shares above 0 and a price typed). Value = shares × current price; profit = value − money spent. Helpers `analyse(inputs)` and `headlineFor(inputs)` are exported; rupee, share and percent text is in `format.ts`.

**Compare:** purchases have no dates, so all are counted on the start date and the holding is valued at the current price at the horizon: −money spent at month 0, +value at the horizon, a flat timeline. The "buy more" what-if is display only and never enters Compare. XIRR is set exactly (the shared solver returns 0 for a total loss). After tax is the long-term equity rate on a gain above the shared exemption (`core/tax-constants.ts`); 12 months counts as long-term, as in the SIP calculator.

**Not advice:** the page does the arithmetic only and never says to buy, hold or sell.

**Reference values:** live runs of Groww, Fermor and Fincover on 2026-12-23 and the hand formula, in `docs/calc-evidence/stock-average/research.md`.
