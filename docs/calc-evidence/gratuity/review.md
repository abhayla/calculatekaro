# Independent review: Gratuity
Step 11. A different fresh reviewer, who has not seen the author's reasoning.
reviewer: fresh
open-findings: 1
result: FAIL
verdict: FAIL

One Medium finding (F1) is open. Everything else is Low. The maths, tests and shared-code check are clean.

## Side by side
**Honest limit:** I did NOT open the competitor sites myself. The "Their output" column is the author's own live runs of 2026-12-23 as recorded in research.md. I could not confirm those runs. "Our output" is what this calculator computes for the same inputs (run through `gratuity.compute` with a throwaway script outside the repo, default Workspace). Business Today is the only site that accepts decimal years and the "not covered" switch, so C2, D and E are Business Today only.
| Site | Inputs | Their output | Our output |
|---|---|---|---|
| https://groww.in/calculators/gratuity-calculator | A: ₹60,000, 20 years | ₹6,92,308 | ₹6,92,307.69, headline ₹6,92,308 (match) |
| https://groww.in/calculators/gratuity-calculator | B: ₹1,00,000, 10 years | ₹5,76,923 | ₹5,76,923.08, headline ₹5,76,923 (match) |
| https://www.kotakneo.com/calculator/gratuity-calculator/ | A: ₹60,000, 20 years | ₹6,92,308 | ₹6,92,308 (match) |
| https://www.kotakneo.com/calculator/gratuity-calculator/ | B: ₹1,00,000, 10 years | ₹5,76,923 | ₹5,76,923 (match) |
| https://www.kotakneo.com/calculator/gratuity-calculator/ | F: ₹1,00,000, 4 years | field turns red, still prints ₹2,30,769 | ₹0 and "No gratuity if you leave now: you have 4 years of service and need 5 years." (deliberate difference, ours is the legal outcome) |
| https://www.businesstoday.in/tools-and-calculators/gratuity-calculator | A: ₹60,000, 20 years | ₹6,92,308 | ₹6,92,308 (match) |
| https://www.businesstoday.in/tools-and-calculators/gratuity-calculator | C1: ₹1,00,000, 7.5 years | ₹4,03,846 | ₹4,03,846.15, 7 years counted (match) |
| https://www.businesstoday.in/tools-and-calculators/gratuity-calculator | C2: ₹1,00,000, 7.6 years | ₹4,61,538 | ₹4,61,538.46, 8 years counted (match) |
| https://www.businesstoday.in/tools-and-calculators/gratuity-calculator | D: ₹70,000, 8 years, not covered / covered | ₹2,80,000 / ₹3,23,077 | ₹2,80,000 / ₹3,23,076.92 (match) |
| https://www.businesstoday.in/tools-and-calculators/gratuity-calculator | E: ₹3,00,000, 40 years | formula ₹69,23,077, payable ₹20,00,000 | ₹20,00,000 with cap warning; formula ₹69,23,076.92 sits in the data but is not shown on the page (see F1) |

## Checked again
- Maths re-derived by hand, then compared with the engine (all agree to the paisa): 60,000 x 15/26 x 10 = 3,46,153.85; 60,000 x 15/26 x 20 = 6,92,307.69; 7y6m on 1,00,000 counts 7 years = 4,03,846.15; 7y7m counts 8 = 4,61,538.46 (7.6 years gives 91 months); not covered 70,000 x 15/30 x 8 = 2,80,000; 3,00,000 x 15/26 x 40 = 69,23,076.92 capped to 20,00,000; 50% rule: basic 60,000 with gross 2,00,000 gives wages 1,00,000 and 5,76,923.08 at 10 years; gross 1,00,000 gives 60,000 (basic is larger); fixed-term 1 year on 1,00,000 = 57,692.31, 11 months not eligible; 10% raise 60,000 x 1.1^5 x 15/26 x 10 = 5,57,484.23; not covered tax (S47) received 5,00,000, exempt 3,00,000, tax 60,000 at 30%; E > H tax (S50) 1,73,076.92 on the exit line. Edge: 6.5 years counts 6, a blank basic pay gives a field error and no number.
- Tests (53, all pass): the numeric assertions are substantive, use hand-derived oracles with a tolerance and bounds on the default path (S1 asserts 100,000 to 5,000,000 as well as the exact value). See F4 for one weak habit.
- Shared code: `git diff origin/claude/project-thread-6sq5m3 --stat -- src/calculators/core src/lib src/components` prints nothing. The calculator folder imports only core, lib and components.
- Rules vs sources in research.md: 15/26, divisor 30, "part thereof in excess of six months", 20 lakh, 1-year fixed-term, 50% wage rule, 21 Nov 2025 date all agree with what research.md quotes from the Labour ministry FAQ (Q3, Q4, Q8, Q12), Income-tax Act 2025 section 19 and the Taxmann summary. I did not re-fetch those pages. The 20 lakh figure's number rests on a secondary source (taxguru, as research.md admits). The assumptions the spec lists (5-year minimum for uncovered employers, last basic instead of 10-month average, exemption on basic + DA) are disclosed in spec.md.
- Simplicity: no duplicate fields, 4 visible and 3 advanced fields, plain help text, numbers as typed. The headline is the only place the answer appears.
- Mobile 390px (S1, S8, S10, S23 page screens and S1 compare): no sideways page scroll, form and table readable. The second table column is cut off inside its scroll wrapper, which is the allowed pattern. Same shared layout as SWP.
- Site checklist 13 rows, usability U1 to U9: re-read against the screens and code, no disagreement except F1.

## Findings
- **F1 (Medium, open): the tax line, wages used, years counted and the formula figure never reach the screen.** The spec says the breakdown line "Tax on this gratuity" is "always shown whether or not Show tax impact is on", and S8 says the formula figure before the cap appears "in the breakdown". `WorkspaceView` renders the breakdown only when the calculator has no custom view (`!getCalculatorView(...)`, WorkspaceView.tsx line 209), and `view.tsx` renders none of it (SWP's view reads its own `tax` line, Gratuity's does not). Result: a user who types total pay sees a different gratuity but never the wages used; a user above the cap never sees the formula amount; tax is visible only as an after-tax row after turning on "Show tax impact" in Compare. The tests and the evidence check the data, not the page (a shape-versus-substance miss). Fix, in `view.tsx` only: show at least the "Tax on this gratuity" line (with its note) and the wages line, or amend the spec to say they are data only and drop the "always shown" wording.
- **F2 (Low): raise lands on the exit day.** The raise step at month 12k applies from that month, so leaving after exactly 5 years includes a fifth raise on the day you leave (60,000 at 10% gives 96,630.60). Intended per spec and optional (blank by default), but it overstates by one raise when leaving on an anniversary. Say so in the raise help or step at month 12k only for months after the first.
- **F3 (Low): labels drifted from the spec.** Code says "Your employer" and "Pay counted as wages when you leave"; the spec table says "Employer size" and "Pay counted as wages at exit". The README calls the spec the source of truth. Align one to the other (the code wording is the plainer one, so update the spec).
- **F4 (Low): vacuous assertions.** Several tests do `const ref = { source: "..." }; expect(ref.source).toBeTruthy();`. It records the source but proves nothing. The real numeric assertions next to it are sound; no action needed beyond not counting these as evidence.
- **F5 (Low): seo.json overclaims.** The highlight "Shows the ₹20 lakh legal maximum and the tax on any excess" is not what happens: the excess over 20 lakh is not modelled, and the tax shown is on the part above the basic + DA exemption. Reword (for example "and the tax on the part above the exemption").
- **F6 (Low): tax estimate for gross-only users.** With basic + DA low and total pay typed, the whole uplift from the 50% rule is taxed at the Workspace slab (30% default) because the exemption is worked on basic. Disclosed as an assumption and an estimate, but it can read as a large tax on a headline feature. Acceptable once F1 makes the tax line visible with its note.
- **F7 (Low): "Years counted" can read 5 while the headline says no gratuity** (for example 4 years 7 months). Accepted in the spec; becomes visible only if F1 shows that line.
- **F8 (Low, shared, not this PR): warnings appear twice** on the page (the Workspace above the result and the view below), as on SWP. Caught on S8. Not new; leave to a shared fix.
- Not an issue: the sticky headline bar covering the "Years you will still work here" label in the full-page screenshots is the shared layout's sticky bar in a stitched capture.
