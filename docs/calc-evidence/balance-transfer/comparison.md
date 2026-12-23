# Comparison check: Home Loan Balance Transfer
Step 8. Run on the built page at 390px on 2026-12-23 (screens/S1-compare.png is the default Compare page with an FD) and in tests S26 to S30.
result: PASS

## With FD
- Mechanics PASS: the balance transfer card next to an FD in one Compare page: every metric row is filled; return-rate rows (XIRR, and the like) show "n/a" for the loan card because it receives no money, the same as Home Loan; no NaN or blank, no sideways scroll at 390px. Test S27 checks the loan ends at 0, risk low, liquidity 0, and the FD keeps its ₹10,00,000.
- Auto-link (shared behaviour, not changed here): an FD added AFTER a balance transfer card is offered as "funded from" it, exactly as after Home Loan or SIP; "Use its own inputs" turns it off.

## With four others
- Test S28: SIP, FD, Home Loan, balance transfer and Cash vs Loan in one comparison: five values in every metric row, the loan line stays below zero, the month-0 cost shows in the cashflow table.
- Test S26: two balance transfer cards (same tenure and a 20-year new loan) keep their own inputs; the longer pays more in total.

## Share link
Test S29: all six inputs, including the blank optional one, survive a share link.
