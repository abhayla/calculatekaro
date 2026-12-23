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

## Result of the pilot (2026-12-23)
- Both cross-cutting findings were fixed in PR 44 and re-checked on SWP at 390px: an FD added next to SWP keeps its own typed inputs (total invested ₹10,00,000), and the answer sits right after the form.
- **New miss 8: any change to shared code resets step 7.** `scenarios.json` is tied to the code tree hash, so merging the integration branch (or a comment-only edit in `core/`) forces a full re-run (about 2 minutes, 162 results). Run step 7 last, after the final merge from the integration branch.
- **New miss 9: the step-11 reviewer could not run the competitor calculators either.** Their calculators are JavaScript and the sandbox blocks them, so the side-by-side uses each page's printed worked example, not live runs. The gap (Groww 0.5%, nominal vs effective rate; Finnovate "about 17 years" vs 16y 5m) is explained but not live-verified. Abhay or a normal browser should spot-check the three sample inputs once before deploy.
- **Competitor gap settled on live sites (2026-12-23, real Chrome):** Finnovate B and C match ours to the rupee (₹98,57,903 and ₹96,61,620); its "16 years 6 months" counts the last part-month where we say 16 years 5 months of full withdrawals, and its "about 17 / about 14 years" cards are roundings. Groww's live page uses an effective rate with month-end withdrawals (₹42,459 on sample A), so the printed ₹42,565 example was out of date. See the "Live runs" section of `docs/calc-evidence/swp/research.md`.
- Reviewer Low findings left as accepted: table labels differ slightly from spec wording; cess and surcharge not modelled (disclosed on the page).

## Process rules added after the pilot (2026-12-23)
- **Evidence says live or printed.** Every competitor figure in `research.md` and `comparison.md` states whether it came from a live run in a browser or from a printed worked example. A printed example can be out of date (Groww's was). The cloud session cannot open these sites; the thread asks the coordinator to have them run in a real browser, and records that run in a "Live runs" section.
- **Step 7 (the full scenario run) is the last thing before the PR.** Merge the latest integration branch first; any change to shared code afterwards invalidates `scenarios.json`.
- **The three tests of the pilot's misses 1 to 7 are already in the templates** (standard behaviours in the spec template, saved-reference step and frozen test names in `docs/calc-evidence/_template/README.md` and LOOP.md step 4).
