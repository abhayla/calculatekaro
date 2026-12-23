# XIRR (`xirr`)

Answers: "I put money in and took money out on different dates, and it is worth this much now. What yearly return is that?" Spec and its reviews: `docs/calc-evidence/xirr/` (the spec there is the source of truth).

**Inputs:** rows of Date, Put in / Took out, Amount (up to 200; ₹1 to 1,000 crore; dates 1 Jan 1980 to 31 Dec 2100), Worth now (₹0 to 10,000 crore) and As on (date). No minus signs. Adding a row copies the last one a month later. The rows editor (`inline`, `addCopiesPrevious`, `amount` and `choice` columns) is the shared one from the stock average thread (PR 57); this calculator adds no editor code.

**Formula:** the rate r where the sum of amount ÷ (1 + r)^(days from the earliest date ÷ 365) is 0 (Actual/365, Excel's XIRR). The module has its own solver (`solver.ts`): 4,000 steps of ln(1 + r) between −99.9999999999% and 100,000,000%, every sign change bisected; scaled so long spans do not overflow; a total loss is exactly −100%; several answers: the one nearest zero is used and the rest are listed in a warning; a rate above 10,00,000% reads "more than 10,00,000%". The shared solver is not used because it returns 0 when there is no inflow.

**Compare:** the earliest date sits on the shared start date; every flow goes to month = round(days ÷ (365 ÷ 12)). Worth now is kept flat if the dates end before the horizon; if they run past it only rows up to the horizon are kept and the exit is the money grown at the same rate. Timing notices are drawn by the view. One shared change: `isNotApplicable` in `core/comparison.ts` counts an exit of exactly 0 as money back, so a total loss shows −100.00% (CAGR with End value 0 is the only other card affected).

**Page:** headline, Put in and Gain tiles, captions, notices and the year table ("Your money by year", real calendar months, columns Put in / Got back / Worth).

**Known difference from the spec:** the Amount cell is the shared editor's number input, so a visitor types 100000 (no commas as typed, no Indian grouping while typing); rows show the card number without the word "Row". Neither changes any number.

**Reference values:** live runs of Kotak Neo, Dhan, 5paisa and sum.money on 2026-12-23, and the Excel rule, in `docs/calc-evidence/xirr/research.md`.
