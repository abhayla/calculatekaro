# Spec review: 8th Pay Commission (salary and arrears estimate)
Step 3. Written from the reports of fresh reviewers who had read only research.md and spec.md. No test and no code before this says PASS.
reviewer: fresh
open-findings: 0
verdict: PASS
spec-sha256: 522babce6d96d603ec961130772274d1e19d969e394a724ef123e784001cfc03

## Checked
Every field behaviour is stated and unambiguous; nothing contradicts the sites or the sources; the scenario list covers each field, boundary, date case and warning combination; the one tolerance (₹0.50 on the pay difference, paise rounding) is defined once; no figure is printed twice on the page; the maths was recomputed by hand by the reviewers (S1, S2, S17, S19, S20, S21, S47, S57, S63).

## Findings
Nine separate fresh reviewers, one per round, none sharing context with the author or each other. Round history:
1. FAIL: 3 High, 9 Medium. Duplicate figures on the page, payment before applies-from date, unbounded dates, start-date wording, bias of constant DA, unverified 63% DA, tax wording, rounding, headline when the payment is after the horizon, default dates, message priority, technical messages.
2. FAIL: 4 Medium. Advanced collapsed, breakdown when payment is after the horizon, rounding and tiny extra, which surfaces are exempt from "once".
3. FAIL: 4 Medium. Warning order, one piecewise rule for the tolerance, year table hide rule, basis for the default payment date.
4. FAIL: 2 Medium. Rounding of E, impossible dates.
5. FAIL (review ran on a stale draft because an edit script had failed; the fixes were then applied and re-reviewed): 3 Medium.
6. FAIL: 1 Medium. S57 display rule.
7. FAIL (stale draft again, same cause): 2 Medium.
8. FAIL: 1 Medium. S19 to S21 conflicted with the more-than-120-months warning.
9. PASS: 0 High, 0 Medium. Seven Low notes (wording of two sentences, display rounding mode of the headline percent, an invalid-state screen detail, DA default going stale, absurd dates) were left as accepted; they change no number.
