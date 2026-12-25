# Prepay home loan vs SIP: ready-made comparison

Decision 2026-12-25. Roadmap item 12 of `LOOP.md` (that table row still says "link and preset only"; LOOP.md is gate-guarded and Abhay edits it), approved by Abhay on 2026-12-23 as a link, not a calculator.

## Goal contract
- Done: one link (home page list, and from the Home Loan result) opens the Compare page with two Home Loan cards, defaults filled in (₹50 lakh, 8.75%, 20 years, ₹10,000 extra every month, 12% return, 10 years). The table and chart say which leaves the visitor better off.
- Fair: both cards pay out the same money in every month, so totals match and net worth at the horizon decides.
- Out of scope: a new calculator page, old-regime home-loan tax benefit, SIP step-up, comparison code for this pair.

## Finding
The existing cards could not do it. Home Loan prepaid once a year only, and a SIP added beside a loan is auto-linked to the loan's whole monthly payout (EMI + prepayment), so it invested the EMIs, not spare money. Placing a plain loan card beside an unrelated SIP compares different money.

## Decision
Generalise Home Loan, not the Workspace: monthly or yearly extra money, and a destination (prepay / prepay then invest freed money / invest). Two cards of the same calculator differ only by destination. See `src/calculators/home-loan/README.md` and `docs/plug-and-play/CONTRACT.md` (fair comparison section).

## Limits stated to the user
Return is typed, not guaranteed; equity-fund tax only in the tax view; old-regime interest deduction is not modelled (new regime only, owner decision).
