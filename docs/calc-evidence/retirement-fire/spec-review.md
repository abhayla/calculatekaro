# Spec review: Retirement and FIRE (with child's education)
Step 3. Round 4 of 4. The reviewer is a fresh agent that read research.md and spec.md, the round-3 findings, and the shared code (validator, scenario matrix, cashflow-math, workspace, WorkspaceView). The reviewer's own write of this file was refused by the session's permission classifier, so the author copied the reviewer's returned report into this file. The header values and findings below are the reviewer's, not the author's; the spec-sha256 is the reviewer's own and equals `sha256sum` of spec.md at the time of copying. No test and no code before this says PASS.
reviewer: fresh
open-findings: 0
verdict: PASS
spec-sha256: 4efc59f05ad136b79a04006aa579ecf562e4fe91a527dcfc72c7bb6493dbf9f5

## Checked
- Round-3 Medium findings, all four fixed in the text:
  1. Out-of-range inflation reaching the shared builder: the spec now says the standard result is built with the inflation actually used (the `globals` handed to the shared builder carry it), so `summary.realValue` and `afterTax.summary.realValue` stay finite; S40 asserts both `realValue` fields are finite.
  2. Plan length: "Plan length" defines retirement `P = T + N` and education `P = T + 12 × C`; the year table has one row per month 0 to `P − 1`; P is used consistently in the table, the horizon caption, S14, S34 and S36.
  3. Education headline case 1 has a scenario: S41 (headline, tiles n/a / ₹5,00,000 with no sub-line / "all 4 years", P = 48 rows).
  4. S7 and S39 cashflows now match the cashflow rules ("Already saved" at month 0, the monthly savings, and "Money left"; only the zero exit when saved is 0).
- Whole-spec pass: no contradictions between headline cases, tiles, captions, breakdown, year table, P and scenarios. Every headline case has a scenario (retirement 1 to 6: S7, S3, S4, S5, S2, S1; education 1 to 5: S41, S23, S22, S21, S20). No figure is shown twice: the tiles carry the age money lasts until and the years paid, which the headline leaves out. The saving-tile rule (T = 0 gives "n/a" first, then "₹0") agrees with S3, S4, S5, S7, S39 and S41. Nothing impossible against the shared code, from the reviewer's reading of the validator, scenario matrix, cashflow-math, workspace and WorkspaceView in round 3 (workspace.ts and WorkspaceView were not re-opened in round 4).
- Own re-derivation by script, formulas of the spec: S1 need ₹7,68,17,453, today's money ₹1,33,74,697, will have ₹5,90,35,257, first month ₹2,87,175, saving needed ₹28,553, 224 months paid, age 78; S20 need ₹42,01,511, will have ₹35,40,612, saving needed ₹18,281; S41 need ₹19,46,113 (prints ₹19.46 lakh), ₹1 crore pays every fee so it is case 1.

## Findings
None High, none Medium. Low findings, to be checked again by the finished-work reviewer:
1. Low. S34 still says "T + N = 0"; read it as "P = 0".
2. Low. The `lastsAge` wording is ambiguous for decimal retiring ages; S15 has no short decimal-age case.
3. Low. S40's "non-number" is reachable only through compute or a share link, and the caption expectation applies to the retirement goal.
4. Low. S30 should check both 1 and 0.1 outside the range for percent fields.
