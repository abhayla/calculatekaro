# Comparison check: SWP
Step 8. Run on the built page at 390px on 2026-12-23 (screenshot: /mnt/project-files/calculatekaro/swp/v2/compare-5-390.png in the project files).
result: PASS

Re-run on 2026-12-23 after PR 44 (screenshots swp/v3/): the first finding is fixed.

## With FD
- Mechanics PASS: SWP and FD on one page, 3 metric rows each filled, winner stars sensible (SWP best on value and XIRR over FD, FD best on risk), chart overlays both, no n/a, NaN or blank cell, no sideways scroll.
- **Earlier finding, fixed in PR 44:** the FD added next to SWP used to link to the SWP cashflow. Re-checked by adding the FD through the real page button: no "Funded mode" text, FD total invested shows ₹10,00,000 as typed, no NaN or n/a.
- compute-level check passes: SWP and an FD with monthly payout at the same rate give matching monthly rows (test S23).

## With four others
- FD, SIP, Rent vs Buy and Car Buy added next to SWP (5 cards): all five columns filled with finite numbers, one winner star per row, "Money lasts" is in each card's breakdown data, page 390px wide with no sideways scroll.
- Test S23 also runs a 5-card Workspace (fd, swp, sip, fd, swp) through the comparison engine.

## Share link
Test S24: a Workspace with an SWP card serialises to a link and parses back with the same inputs. Reopening in the browser is part of the scenario run (step 7).
