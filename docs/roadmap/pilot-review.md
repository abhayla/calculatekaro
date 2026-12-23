# Pilot review: what the SWP run showed the loop missed
Written by the SWP thread, 23 Dec 2026, while SWP is still in progress. Gratuity starts only after this is read and the fixes below are in the loop.

## Misses in the process
1. **No checklist of standard behaviours for the spec.** The spec needed 8 fresh reviews. Almost every round found the same kinds of gap: what an invalid or blank field does (stale result vs none), a collapsed Advanced field hiding an error, month and date labels (0 or 1 based), boundary values (exactly equal, exactly 100 years), one tolerance defined in two places, shared fields (horizon, slab, start date) with no stated owner, text of special states in the Compare cell, figures shown twice. A short standard-behaviours list in the spec template would have caught most of them at the first draft.
2. **The saved-reference (golden) file for a new calculator was not in the plan.** A new calculator fails the golden test until `docs/calc-evidence/_golden/<id>.json` and a ledger line exist. Add it as a named step.
3. **Red-run test names are frozen.** I renamed two tests after the red run (adding a clarification) and the gate caught it. Keep names exactly; put the clarification in the test body.
4. **Compare auto-link was never checked as a user would meet it.** The plan says "added twice, with FD" but a test through the Workspace API does not show that adding an FD auto-links it as funded by the first card. Step 8 must include the real page with an FD added, reading the FD's total invested against what was typed.
5. **The answer position was never measured.** U8 ("answer without scrolling past the form twice") was in the plan, but only the form and result were looked at, not the shared assumptions and picker above the result.
6. **The scenario runner and the shared year table were not ready when the calculator was.** The pilot had to stop steps 7 and 9 and 10 for them. Setup should land before a calculator starts step 4.
7. **A spec-review file needs the exact header lines** (`reviewer: fresh`); long text on that line fails the gate. The template should say so.

## Misses in competitor research
- The sites are JavaScript calculators; from this cloud session they cannot be opened in a browser (network blocks them), so research could only read page text and printed examples. Two competitor figures could not be reproduced (Finnovate's "about 17 years", ClearTax). The step-11 reviewer must run them on the live sites from a normal browser.

## Cross-cutting findings handed to the setup threads
- Compare auto-link makes an FD added to an income-paying card a funded FD (SWP page).
- The result sits below shared assumptions and the picker on every calculator page.
