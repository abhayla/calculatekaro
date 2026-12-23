# Independent review: NPS
Step 11. Two different fresh reviewers, neither having seen the author's reasoning. Round 1 found one Medium (the page did not say why our corpus differs from other sites); it was fixed (return field help and first FAQ answer, spec re-checked by a fresh reviewer); round 2 re-checked the fix and the whole suite.
reviewer: fresh
open-findings: 0
result: PASS
verdict: PASS

## Side by side
Every competitor figure is from a live run by round-1 reviewer on 2026-12-23 in the user's real Chrome (own tab, closed afterwards; fields set with the native value setter plus input and change events, waits between fields, every field read back; the one run where FundsIndia's annuity rate read 10 was re-set to 6 and re-read before use). Ours: `figuresFor()` in `src/calculators/nps/index.ts`, private subscriber, annuity rate 6, annuity share blank (legal minimum 20%). Samples: A Rs 10,000 a month, 10%, age 30; B Rs 5,000, 8%, age 40; C Rs 25,000, 12%, age 25; exit 60.
| Site | Inputs | Their output (live) | Our output |
|---|---|---|---|
| https://www.kotakneo.com/calculator/nps-calculator/ | A, annuity 20%, rate 6% | corpus ₹2,27,93,253; pension ₹22,793; lump sum ₹1,82,34,603 | corpus ₹2,07,92,927; pension ₹20,793; lump sum ₹1,66,34,342 |
| https://www.kotakneo.com/calculator/nps-calculator/ | B | corpus ₹29,64,736; pension ₹2,965 | corpus ₹28,63,300; pension ₹2,863 |
| https://www.kotakneo.com/calculator/nps-calculator/ | C | corpus ₹16,23,81,727; pension ₹1,62,382 | corpus ₹13,77,70,778; pension ₹1,37,771 |
| https://www.fundsindia.com/calculators/nps-calculator/ | A, annuity 40% (its minimum) | corpus ₹2,27,93,253; annuity ₹91,17,301; pension ₹45,587 | corpus ₹2,07,92,927 (our default annuity is 20%, so the split is not like for like) |
| https://www.fundsindia.com/calculators/nps-calculator/ | B | corpus ₹29,64,736 | corpus ₹28,63,300 |
| https://www.fundsindia.com/calculators/nps-calculator/ | C | corpus ₹16,23,81,727 | corpus ₹13,77,70,778 |
| https://groww.in/calculators/nps-calculator | A | corpus ₹2,26,04,879 | corpus ₹2,07,92,927 |
| https://groww.in/calculators/nps-calculator | B | corpus ₹29,45,102 | corpus ₹28,63,300 |
| https://groww.in/calculators/nps-calculator | C | corpus ₹16,07,73,987 | corpus ₹13,77,70,778 |

Why they differ (checked): Kotak Neo and FundsIndia use a nominal rate (return ÷ 12 a month) with the contribution at the start of the month; Groww the same with the contribution at the end of the month. We read the typed return as an effective yearly return, like SIP, SWP and FD here, so our corpus is 8.8% lower on A, 3.4% on B and 15% on C. Fed the equivalent effective rates (10.4713, 8.2999, 12.6825) our code matches their corpus to within ₹30 to ₹100, the tests S1 live-run reference A, B and C assert this to the rupee. The pension rule is the same (annuity × rate ÷ 12). The page now says so in the Expected return help and in the first FAQ answer.

## Checked again
- spec.md sha256 equals the one in spec-review.md (c88db8bc...). Tests: `npx vitest run src/calculators/nps` 55 passed; `npm test` 52 files, 1672 tests passed; `npm run test:mobile` passes for /nps-calculator/ at 360 and 390px (scrollWidth 390). Scenario run: 135 of 135 results pass (45 scenarios × compute, page, Compare).
- Site checklist 13 rows and usability U1 to U9 re-checked against code and the 390px screenshots (S1, S16, S17, S28).
- Diff scope: only src/calculators/nps/, docs/calc-evidence/nps/, _golden/nps.json, one golden-changes.md ledger line, docs/roadmap/progress/nps.json. No shared code, workspace, comparison or script was changed.
- Rules in the code (PFRDA Dec 2025 bands, 20% / 40%, ₹8 and ₹12 lakh, 60% exempt share) match research.md. Round 1 could not open incometaxindia.gov.in from its environment (403); the Schedule II reading rests on the research text and is hedged on the page as "as we read".

## Findings
No open High or Medium finding.
1. Medium, FIXED. The page did not explain the gap to other sites. Now in `src/calculators/nps/index.ts` (returnPct help) and `src/calculators/nps/seo.json` (first FAQ).
2. Low. `src/calculators/nps/view.tsx`: the two page notes are long on a phone (about 140 words). Kept: they carry the required tax and annuity disclosures; a "details" fold is a possible later improvement.
3. Low. The sticky answer bar overlaps the fields in full-page screenshots (shared Workspace behaviour, not NPS).
4. Low. "Years to look ahead" above the form is shared Workspace chrome and could be mistaken for the exit age.
