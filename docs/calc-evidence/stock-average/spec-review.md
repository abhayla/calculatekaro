# Spec review: Stock average price
Step 3. Written by a fresh reviewer who had read only research.md, spec.md, LOOP.md step 3, SITE-CHECKLIST.md, SIMPLICITY.md and the shared rows contract. The first review of the rows design failed with 4 medium findings (leftover "Buy 1" wording, delete-last-row behaviour, fixed help at 50 rows, tax note); all were fixed and a second fresh reviewer returned PASS with 7 low findings, which were also fixed in the spec (the wording and formula fixes only; no figure changed). Earlier reviews of the old fixed-field design are history.
reviewer: fresh
open-findings: 0
verdict: PASS
spec-sha256: 28b7f70c3505d6f0b7c77f16c01e123e73fafef1a7d6558ed6afa7e6498982da

## Checked
- Recomputed S1, S3, S8 to S10, S13, S14, S16, S17, S24, S37, S42, S47, S53: all correct (S3 2,100 shares and ₹3,53,500; S37 tax ₹1,09,375 and after-tax XIRR 89.0625%; S24 2.38% over 1,826 days).
- No leftovers of the old design (buyCount, quantity1, fractional flag, Buy 1 help).
- Matches the shared rows contract and RowsEditor behaviour (inline, Delete row n, add button gone at maxRows, zero rows allowed).
- No advice wording; phone flow is two rows plus one add button.
