# Research: NPS (National Pension System) calculator
Step 1 of docs/roadmap/LOOP.md. Written 2026-12-23. All three competitor runs below are LIVE runs in a real Chrome browser (inputs typed into the fields, result read back, field values read back to confirm they were taken).

## Sources
| Site | URL | Opened on | Live run or printed example |
|---|---|---|---|
| 1 Groww | https://groww.in/calculators/nps-calculator | 2026-12-23 | live run |
| 2 Kotak Neo | https://www.kotakneo.com/calculator/nps-calculator/ | 2026-12-23 | live run |
| 3 FundsIndia | https://www.fundsindia.com/calculators/nps-calculator/ | 2026-12-23 | live run |
| Also tried: NPS Trust (PFRDA's own) | https://npstrust.org.in/pension-calculator | 2026-12-23 | opened live; the widget would not compute (it kept showing "Expected Monthly Pension ₹1000" and age 18 after a date of birth, contribution and return were typed), so it is NOT counted as a source of figures. ClearTax's NPS calculator page returns "410 Gone". |

## Fields
| Field | Groww | Kotak Neo | FundsIndia | We | Why |
|---|---|---|---|---|---|
| Monthly contribution | yes | yes (plus a frequency: monthly, quarterly, yearly) | yes | yes | The one number every visitor has. No frequency: monthly is how NPS is used; one field per fact |
| Expected return % | yes (slider) | yes, 8 to 15% | yes | yes | Visitor's to set |
| Age now | yes (retires at 60, fixed) | yes (18 to 60) | yes | yes | Sets how long contributions run |
| Retirement / exit age | no (fixed 60) | no (fixed 60) | yes | yes (60 to 85) | PFRDA now lets subscribers defer the exit to 85 (government and non-government alike, Reg. 3(1)(a) and 4(1) provisos) |
| Share put into annuity % | no (fixed 40% "minimum annuity") | yes, 1 to 40% | yes, slider 40 to 100% | yes, advanced, blank = the legal minimum | Their 40% cap/floor is the OLD rule (non-government minimum was cut to 20% on 12 Dec 2025), so a visitor cannot enter today's 20% on Kotak (max 40, min 1) or FundsIndia (min 40) |
| Annuity rate % | no | yes (1 to 30%) | yes | yes, default 6 | Visitor's to set; it decides the monthly pension |
| Government vs non-government | no | no | no | yes (one select) | The minimum annuity is 40% for government subscribers and 20% for everyone else; none of the three asks, so none is right for both |
| Yearly step-up of contribution | no | no | no | yes, advanced, optional | Same optional field SIP and SWP already carry; salaries rise |
| Tax on lump sum and pension | no (its FAQ says "tax implications are not calculated") | no | no | yes, in the after-tax layer and one line on the page | The December 2025 change makes the lump sum limit (80%) bigger than the tax-exempt share (60%); no competitor warns about it |

Field count: Groww 3, Kotak Neo 5 (plus frequency), FundsIndia 6. Ours: 6 visible (contribution, return, age now, exit age, subscriber type, annuity rate) and 2 under Advanced (annuity share, yearly step-up). Each extra field has a reason above.

## Sample inputs and outputs
Same three inputs on each site (age 60 exit; Kotak and FundsIndia annuity 20%/rate 6% typed, FundsIndia's slider would not go below 40% so its annuity lines use 40%). Groww has no annuity input and shows a fixed 40% "minimum annuity".
| Sample | Inputs | Groww (live run) | Kotak Neo (live run) | FundsIndia (live run) |
|---|---|---|---|---|
| A | ₹10,000 a month, 10%, age 30 | Invested ₹36,00,000; corpus ₹2,26,04,879; "min annuity investment" ₹90,41,952 | Corpus ₹2,27,93,253; pension ₹22,793 a month; lump sum ₹1,82,34,603 (annuity 20%, rate 6%) | Corpus ₹2,27,93,253; annuity ₹91,17,301 (40%, its minimum); lump sum ₹1,36,75,952; pension ₹45,587 a month |
| B | ₹5,000 a month, 8%, age 40 | Invested ₹12,00,000; corpus ₹29,45,102; annuity ₹11,78,041 | Corpus ₹29,64,736; pension ₹2,965; lump sum ₹23,71,789 | Corpus ₹29,64,736; annuity ₹11,85,894; lump sum ₹17,78,842; pension ₹5,929 |
| C | ₹25,000 a month, 12%, age 25 | Invested ₹1,05,00,000; corpus ₹16,07,73,987; annuity ₹6,43,09,595 | Corpus ₹16,23,81,727; pension ₹1,62,382; lump sum ₹12,99,05,381 | Corpus ₹16,23,81,727; annuity ₹6,49,52,691; lump sum ₹9,74,29,036; pension ₹3,24,763 |

I reproduced every corpus figure to the rupee with one formula (script run 2026-12-23, `node` with plain arithmetic): monthly rate = return ÷ 12 (a NOMINAL annual rate), 
- Kotak Neo and FundsIndia: contribution at the START of each month: A ₹2,27,93,253, B ₹29,64,736, C ₹16,23,81,727.
- Groww: contribution at the END of each month: A ₹2,26,04,879, B ₹29,45,102, C ₹16,07,73,987.
Pension on Kotak and FundsIndia = annuity amount × annuity rate ÷ 12 (91,17,301 × 6% ÷ 12 = ₹45,587).

## Rules and rates
Each read on 2026-12-23. The regulation is the official source; the press release and the Income Tax Department's pages are the others.
- **PFRDA notification:** Pension Fund Regulatory and Development Authority (Exits and Withdrawals under the National Pension System) (Amendment) Regulations, 2025, F. No. PFRDA/16/14/06/0009/2018-REG-EXIT, dated 12 December 2025 (Gazette No. 808, published 15 December 2025). Text read from the copy at https://www.staffnews.in/wp-content/uploads/2026/07/Exit-and-withdrawal-under-the-NPS-Amendment-regulations-2025.pdf (a copy of the Gazette text on a news site, not PFRDA's own host: I did not reach PFRDA's own site, so this is a read of a copy; the figures were cross-checked against PFRDA's own press release of 19 December 2025, https://www.gconnect.in/gc22/wp-content/uploads/2025/12/Press-Release-Key-changes-Exit-Regulations-.pdf, a copy of the PFRDA release, which says "Up to 80% lumpsum; At least 20% annuity" for non-government and "Up to 60% lumpsum; At least 40% annuity ... Remains same" for government).
- **Non-government subscribers (Reg. 4(1)(a)):** at least 20% of the accumulated pension wealth must buy an annuity; the rest, up to 80%, can be taken as a lump sum. Before December 2025 the figures were 40% and 60%.
- **Government subscribers (Reg. 3(1)(a)):** at least 40% to annuity, up to 60% lump sum. Unchanged.
- **Small corpus (normal exit, press release table):** corpus up to ₹8 lakh: 100% can be taken as a lump sum; above ₹8 lakh and up to ₹12 lakh: up to ₹6 lakh as a lump sum and the balance as systematic unit redemption over at least 6 years or as an annuity; above ₹12 lakh: the 80/20 (non-government) or 60/40 (government) split.
- **Deferral:** the exit can be deferred to age 85 for government (Reg. 3(1)(a) proviso) and non-government (Reg. 4(1) proviso) subscribers alike. Entry age and exit age are both 85 now.
- **Early exit (before age 60 / before vesting):** at least 80% into annuity, up to 20% lump sum; up to ₹5 lakh can be taken in full. Not modelled (see spec, out of scope).
- **Tax on the lump sum:** Income-tax Act 2025, Schedule II, entry 6 (https://www.incometaxindia.gov.in/w/schedule-ii-10): a payment on closure of the account or opting out is exempt only if it "does not exceed 60% of the total amount payable at the time of such closure". Section 124(6) (https://www.incometaxindia.gov.in/w/section-124-98) deems the whole amount paid on closure to be income and, separately, makes a pension from an annuity bought then income of the year it is received; section 124(9): an amount used to buy the annuity in the same tax year is not treated as received. The Finance Bill 2026 text I could read (clauses up to 25 of 120,000 characters, https://incometaxindia.gov.in/Budgets%20and%20Bills/2026/Finance_Bill-2026.pdf) did not change Schedule II, but I could not read its last 20,000 characters, so I cannot say that no change exists. **So, as read on 2026-12-23: 60% of the corpus is exempt, the part of the lump sum above 60% (up to 20% of the corpus for a non-government subscriber taking 80%) is not covered by the exemption and is taxed at the subscriber's slab, and the pension is taxed as income when received.** Three secondary sources agree and say Budget 2026 did not align the exemption with 80% (https://thewealthblog.in/nps-new-withdrawal-rules-percent-lumpsum-tax-trap/, https://taxgarden.in/blog/nps-withdrawal-tax-rules-lump-sum-annuity-premature-exit-india-2026); neither cites a circular. **Assumption:** entry 6 as read has no exception for a small corpus taken in full, so the same 60% limit is applied to every corpus size; no CBDT clarification was found. Because the primary reading of the Finance Act is incomplete, the page says this in one line and asks the visitor to confirm with a tax adviser.
- **Not modelled:** the deduction for contributions (80CCD(1B) and the employer 80CCD(2) benefit; the site models the new tax regime only, where the employee's own contribution is not deductible).

## Search titles
Top results for "NPS calculator" (2026-12-23 search): Groww "NPS Calculator - National Pension Scheme Calculator Online", Kotak Neo "NPS Calculator - Calculate National Pension Scheme Returns", FundsIndia "NPS Calculator to Plan Your Retirement Better". Our title: "NPS Calculator India — Corpus, Lump Sum and Monthly Pension at Exit".

## Differences
- **Corpus is lower than Kotak and FundsIndia on the same typed inputs.** Those sites treat the typed return as a nominal rate compounded monthly (return ÷ 12 each month); 10% typed becomes about 10.47% a year. NPS fund returns are quoted as effective yearly returns (like a mutual fund NAV), and this site's SIP, SWP and FD all read a typed return as the effective yearly rate, so that NPS lines up next to them in Compare. Sample A on our convention (₹10,000 at the start of each month, 10% effective, 30 years) is ₹2,07,92,927, about 8.8% below their ₹2,27,93,253. The page says "10 means 10% a year" in the field help. A visitor who wants their figures can type 10.47. Who is right: neither is wrong; ours is the one that is consistent with the rest of this site and with how NPS returns are reported. The page now says so in the return field help and the first FAQ answer (added after the final review, 2026-12-23).
- **Contribution timing:** we pay in at the start of each month, like SIP on this site (Kotak and FundsIndia the same; Groww pays at month end, which is why its figure is 0.8% lower).
- **Annuity share:** Kotak (max 40%) and FundsIndia (min 40%) still encode the pre-December-2025 rule; Groww still says 40% in its text. We follow the regulation: blank = the legal minimum (20% non-government, 40% government, and the small-corpus rules above).
- **Pension formula:** annuity amount × annuity rate ÷ 12 a month, the same as Kotak and FundsIndia (91,17,301 × 6% ÷ 12 = ₹45,587 on FundsIndia).
