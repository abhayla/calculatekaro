# Independent review: Gratuity
Step 11. A different fresh reviewer, who has not seen the author's reasoning.
reviewer: fresh
open-findings: 0
result: PASS
verdict: PASS

## Side by side
The reviewer did NOT run the competitor sites itself (no live browser access to them in this session). The "Their output" column is the author's live results recorded in research.md (typed into the live pages on 2026-12-23: Groww, Kotak Neo, Business Today). The "Our output" column was re-derived by hand by this reviewer and compared with the code and the passing tests (54 tests in src/calculators/gratuity pass). Honest limit: the site columns are the author's claim, not independently reproduced.
| Site | Inputs | Their output | Our output |
|---|---|---|---|
| https://groww.in/calculators/gratuity-calculator | A: ₹60,000, 20 years, covered | ₹6,92,308 | ₹6,92,307.69 (60,000 × 15/26 × 20), shown ₹6,92,308 |
| https://www.kotakneo.com/calculator/gratuity-calculator/ | B: ₹1,00,000, 10 years, covered | ₹5,76,923 | ₹5,76,923.08 |
| https://www.businesstoday.in/tools-and-calculators/gratuity-calculator | C2: ₹1,00,000, 7 years 7 months, covered | ₹4,61,538 | 91 months, 91 mod 12 = 7 > 6, counts 8 years: ₹4,61,538.46 |
| https://www.businesstoday.in/tools-and-calculators/gratuity-calculator | D: ₹70,000, 8 years, not covered | ₹2,80,000 | 70,000 × 15/30 × 8 = ₹2,80,000 |
| https://www.businesstoday.in/tools-and-calculators/gratuity-calculator | E: ₹3,00,000, 40 years, covered | formula ₹69,23,077, payable ₹20,00,000 | formula ₹69,23,076.92, capped ₹20,00,000, warning shown (screens/S8-page.png) |

## Checked again
Site checklist (13 rows), user-friendly items U1 to U9, five scenarios from scenarios.json re-run by the reviewer.

- Maths re-derived by hand against the spec and the code (rules.ts, index.ts): default ₹3,46,153.85 (60,000 × 15/26 × 10); 7y6m counts 7 (₹4,03,846.15) and 7y7m counts 8 (₹4,61,538.46); not covered divisor 30 and completed years only (S6 ₹2,80,000, S7 95 months gives 7 years ₹2,45,000); cap ₹20 lakh binds only above ₹20,00,000.005 and a not-eligible person gets no cap warning (S52 logic in capBinds/gratuityAt); 50% rule max(basic, 0.5 × gross) (S15 gives ₹1,00,000, S16 and S44 give ₹60,000); fixed-term 12 months (S12 ₹57,692.31); raise S18 (60,000 × 1.1^5 = 96,630.60, gratuity ₹5,57,484.23); combination S40 ₹1,81,500; tax S31 (received ₹5,76,923.08, exempt on basic ₹3,46,153.85, taxable ₹2,30,769.23, tax ₹69,230.77 at 30%), S47 tax ₹60,000. All agree with code and with the spec.
- Scenarios spot-checked in the built screens: S1 (default), S8 (cap), S10 (not eligible, headline and tiles), S23 (leave after horizon), S1-compare (beside an FD): headline, tiles, warning and the "n/a" XIRR are as specified; no NaN; the Gratuity n/a cell is not highlighted.
- Previous finding verified fixed: the page now shows the breakdown as tiles (pay counted as wages, service when you leave, years counted, formula amount before the cap when it binds, tax on this gratuity) with the tax note under them (view.tsx and screens S1, S8, S10, S23). Warnings appear once each, from the shared layout, cap first then horizon (S8 shows both once; S23 shows the horizon one once); view.tsx renders none of its own.
- Shared code: `git diff origin/claude/project-thread-6sq5m3 --stat -- src/calculators/core src/lib src/components` is empty; the working tree is clean. The gratuity folder imports only core/, lib/ and components/.
- Tests are substantive: hand-derived values at tolerance, boundary pairs (59/60 and 11/12 months, exactly 6 vs 7 months, cap equal vs one rupee over), E > H and E = H + 1, min and max inputs, Compare and share link tests. They are not only "matches current computation".
- Rules text against research.md: 5 years permanent, 1 year fixed-term, 15 ÷ 26 or ÷ 30, part year above 6 months (covered only), ₹20 lakh, wages with the 50% rule, in force 21 Nov 2025, Income-tax Act 2025 section 19: the page, seo.json FAQ and README match what research.md cites. The ₹20 lakh tax limit number rests on a secondary source (taxguru) which research.md says openly.
- 390px: the page has no sideways scroll in the screens; inputs and chips are at the shared sizes. The year table's second column ("Gratuity if you leave then") is cut at the edge inside the table's own scroll wrapper, which is the shared component's normal behaviour. The reviewer did not re-run `npm run test:mobile`.

## Findings
Open High: none. Open Medium: none.

Low (not blocking, no action required for PASS):
- L1. "Rates as of 23 Dec 2026" appears twice on the result (the tax note and the rules note), and "Income-tax Act 2025 section 19" twice. The tax note is the per-line source; the second is the page-level note. Could drop it from one.
- L2. When not eligible (S10) "Service when you leave" and "Years counted" show the same number, and "Tax on this gratuity ₹0" is shown although there is no gratuity. Accepted in the spec; slightly noisy.
- L3. The answer figure appears in the headline, in the shared phone bottom bar and in the Compare table (money received, value at horizon, net gain). The Compare repeats come from the shared layout and the spec accepts them; site-checklist row 10 says "the answer appears once (headline)", which is not literally true. Wording only.
- L4. Spec and README drift: the spec names the employer field "Employer size" and the wages tile "Pay counted as wages at exit"; the code says "Your employer" and "Pay counted as wages when you leave". The code wording is better for users; update the spec.
- L5. Already accepted by the owner and not re-raised: raise steps on the exit day (month 12k); duplicate "ref.source toBeTruthy" test style (9 occurrences); tax on the 50%-rule uplift is a disclosed assumption (exemption worked on basic + DA).
- L6. The not-covered employer gets the 5-year minimum as an assumption (the Income-tax Act serial 6 has none); disclosed in the spec only, not on the page. Low because such an employer has no duty to pay anyway.

Anything confusing to a user: the headline reads clearly in all four screens (eligible, cap, not eligible with what is missing, after horizon). Nothing misleading found.
