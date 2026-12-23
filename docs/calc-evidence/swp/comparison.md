# Comparison check: SWP
Step 8. Run on the built page at 390px on 2026-12-23 (screenshot: /mnt/project-files/calculatekaro/swp/v2/compare-5-390.png in the project files).
result: FAIL

Open: the metric table, the winner stars, the chart and the cashflow table all work with SWP (details below). The result stays FAIL because of the first finding, which needs a decision on the Workspace's auto-link rule, outside this calculator.

## With FD
- Mechanics PASS: SWP and FD on one page, 3 metric rows each filled, winner stars sensible (SWP best on value and XIRR over FD, FD best on risk), chart overlays both, no n/a, NaN or blank cell, no sideways scroll.
- **Finding (High for the SWP use case, cross-cutting):** adding a Fixed Deposit to the SWP page links the FD to the SWP's monthly cashflow ("Funded mode: tenure, payout and the lump-sum deposit are ignored"; FD "total invested" ₹49,70,000 against ₹10,00,000 typed). The FD then becomes "SWP withdrawals deposited into an FD", not "FD paying monthly interest", so the question "SWP vs FD monthly interest" is not what the default shows. Cause: the Workspace's auto-link on add (docs/plug-and-play/CONTRACT.md line 89), not SWP code. Not changed in this PR (no calculator-specific Workspace change). Raised to the coordinator.
- compute-level check passes: SWP and an FD with monthly payout at the same rate give matching monthly rows (test S23).

## With four others
- FD, SIP, Rent vs Buy and Car Buy added next to SWP (5 cards): all five columns filled with finite numbers, one winner star per row, "Money lasts" is in each card's breakdown data, page 390px wide with no sideways scroll.
- Test S23 also runs a 5-card Workspace (fd, swp, sip, fd, swp) through the comparison engine.

## Share link
Test S24: a Workspace with an SWP card serialises to a link and parses back with the same inputs. Reopening in the browser is part of the scenario run (step 7).
