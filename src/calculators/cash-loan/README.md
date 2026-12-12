# Cash vs Loan (`cash-loan`)

Pay cash, or take a loan and keep the cash invested? Screen approved by the owner on 2026-12-12 (mock-up 2). Design SSOT: `docs/calc-3-cash-loan/DESIGN.md`.

**Inputs:** path (cash / loan), price of what you are buying (= the loan amount), loan rate, expected return, where the money is invested (equity / debt / FD), who is buying. The loan runs for the shared Workspace horizon (whole years, at least 1).

**Formula:** replays `src/lib/cash-vs-loan.ts` month by month. Cash path: the EMI amount goes into a SIP every month. Loan path: the full amount stays invested from day one, and for a buyer who can deduct loan interest the yearly tax refund is reinvested. Return is a nominal yearly rate compounded monthly. EMI = `P·i·(1+i)^n / ((1+i)^n − 1)`.

**StandardResult:** one card = one path; the corpus is cashed out at the horizon (`exit`). Both paths show the same money going out: the cash card also records the purchase price at the start and the loan card the EMIs, so `totalInvested` is equal (v1.1.0). The thing bought is identical on both paths and is left out, so the gain of either card on its own is negative by about that price; only the difference between the two cards means something. Core is pre-tax; `afterTax` takes the gain tax (equity 12.5% above ₹1,25,000; debt and FD at the buyer's income rate).

**Result view (`view.tsx`):** always shows both paths for the chosen buyer, after tax: who wins and by how much, both corpuses, the break-even return and the reasons. Add the card twice to chart both paths or to compare two buyers.

**Verified against:** parity with the original engine on a grid of buyers, asset classes, tenures and rates (`cash-loan.test.ts`); the engine's own references are in `src/lib/cash-vs-loan.test.ts`.
