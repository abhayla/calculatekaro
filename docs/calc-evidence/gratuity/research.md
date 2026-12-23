# Research: Gratuity calculator
Step 1 of docs/roadmap/LOOP.md. All three sites were opened and the sample inputs typed in on the live pages in a normal Chrome browser on 2026-12-23 (not printed examples).

## Sources
| Site | URL | Opened on |
|---|---|---|
| 1. Groww | https://groww.in/calculators/gratuity-calculator | 2026-12-23 |
| 2. Kotak Neo | https://www.kotakneo.com/calculator/gratuity-calculator/ | 2026-12-23 |
| 3. Business Today | https://www.businesstoday.in/tools-and-calculators/gratuity-calculator | 2026-12-23 |
| not usable: ClearTax | https://cleartax.in/s/gratuity-calculator | 2026-12-23 (returns "410 Gone" to the browser) |

## Fields
| Field | Groww | Kotak Neo | Business Today | We | Why |
|---|---|---|---|---|---|
| Monthly salary, "Basic + DA" (₹) | yes | yes (₹10,000 to ₹10,00,000) | yes ("last drawn") | **keep** | The one number every user has; label says "basic + DA" in plain words |
| Years of service | yes (whole years) | yes (5 to 50) | yes (1 to 40, accepts decimals) | **keep, as "so far" plus "still to work"** | We also answer "what will I get when I leave in 6 years?", which is the planning question and needs a date on the timeline; on-the-day users type 0 in the second field |
| Employer covered by the Act (yes/no) | no | no | yes (divisor 26 vs 30) | **keep as one select** | Changes the result by 13% (26 vs 30); only one site asks it |
| Employee category (private / central govt / state govt) | no | no | yes | **drop** | Government gratuity follows pension rules, a different formula; stated on the page instead of modelled |
| Reason for leaving (standard / death / disablement) | no | no | yes | **drop** | The only effect is that the 5-year minimum is waived; shown in the help text, not as a field |
| Monthly gross pay (₹), to apply the new code's 50% wage rule | no | no | no | **keep, optional, advanced** | The Code on Social Security 2020 in force since 21 Nov 2025 counts at least 50% of total pay as wages; none of the three sites applies it. Blank = ignore |
| Fixed-term contract (yes/no) | no | no | no | **keep, advanced toggle** | The new code gives fixed-term staff gratuity after 1 year instead of 5; this is the headline change people search for |
| Expected yearly raise (%) | no | no | no | **keep, optional, advanced** | Gratuity uses the last drawn pay, so a leaver in 6 years needs it |
| Salary or service sliders | yes | yes | yes | **drop** | Typed fields only; our form is generated from the schema |

Outputs seen: one number (Groww, Kotak); formula amount, the ₹20 lakh cap, ex-gratia above the cap, tax-exempt amount and taxable amount (Business Today).

## Sample inputs and outputs
Typed into each live page on 2026-12-23; outputs copied exactly. "n/a" = the site has no such field.
| # | Inputs | Groww | Kotak Neo | Business Today | Our value (hand-derived) |
|---|---|---|---|---|---|
| A | ₹60,000, 20 years, covered | ₹6,92,308 | ₹6,92,308 | ₹6,92,308 | 60,000 × 15/26 × 20 = ₹6,92,307.69 |
| B | ₹1,00,000, 10 years, covered | ₹5,76,923 | ₹5,76,923 | ₹5,76,923 | ₹5,76,923.08 |
| C1 | ₹1,00,000, 7.5 years (7 years 6 months), covered | n/a (whole years) | n/a | ₹4,03,846 | 7 completed years; exactly 6 months does not round up: ₹4,03,846.15 |
| C2 | ₹1,00,000, 7.6 years (7 years 7 months), covered | n/a | n/a | ₹4,61,538 | rounds up to 8 years: ₹4,61,538.46 |
| D | ₹70,000, 8 years, not covered | n/a | n/a | ₹2,80,000 (covered: ₹3,23,077) | 70,000 × 15/30 × 8 = ₹2,80,000 |
| E | ₹3,00,000, 40 years, covered | not run at this input; ₹1,00,00,000 salary and 40 years shows ₹2,30,76,92,308 (no cap) | n/a | formula ₹69,23,077, payable ₹20,00,000, "ex-gratia (above cap)" ₹49,23,077 | cap binds: ₹20,00,000 |
| F | ₹1,00,000, 4 years, covered | not run (field minimum 1) | the field turns red (minimum 5 years) and still shows ₹2,30,769 | payable ₹0 (formula ₹2,30,769) | not eligible: ₹0 |

## Rules and rates
Read on 2026-12-23. Where a rule differs by employer or employee type, that is stated.
- **Who qualifies.** Gratuity is payable on termination, superannuation, resignation, death or disablement, or expiry of a fixed-term contract; the five-year service minimum is not needed for death, disablement or expiry of a fixed-term contract (Labour ministry FAQs on the labour codes, Q10 and Q11, https://labour.gov.in/en/faqs-labour-codes, PDF copy https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251122702601.pdf). Fixed-term employees qualify after one year of continuous service, paid pro rata (section 53 of the Code on Social Security 2020, as summarised by https://www.taxmann.com/post/blog/analysis-gratuity-under-code-on-social-security/ and Business Today https://www.businesstoday.in/amp/personal-finance/retirement-planning/story/new-gratuity-rules-explained-what-changes-mean-for-you-and-your-retirement-benefits-524961-2026-04-10). Permanent employees still need five years. A one-year rule for permanent staff is a common headline but is not in the FAQ.
- **In force from.** "w.e.f. 21st Nov, 2025, i.e. date of enforcement of the Code" (FAQ Q8, Q9, Q17). Rules under the Act that are not yet replaced stay in force (Q1); the amounts on this page are read from the FAQ, not from final rules.
- **How wages are defined.** Basic pay, dearness allowance and retaining allowance; allowances above 50% of total remuneration (gratuity and retrenchment compensation excluded) are added back to wages; variable pay, incentives, ESOPs and reimbursements are not wages (FAQ Q3, Q4). We apply it as: wages = the larger of "basic + DA" and 50% of fixed monthly gross pay.
- **Formula.** 15 days' wages for every completed year of service "or part thereof in excess of six months", on wages last drawn (FAQ Q12). Monthly-rated staff: last monthly wages × 15 ÷ 26 × years (Taxmann page above, and Business Today). Employer not covered by the Act: divisor 30 (Business Today; Income-tax Act 2025 section 19, serial 6, half a month's salary for each completed year, https://www.incometaxindia.gov.in/w/section-19-199, read 2026-12-23, no rounding up of a part year).
- **Maximum.** "As notified by the Central Government which is currently ₹ 20 lakhs" (FAQ Q12). The Income Tax Department page (section 19 of the Income-tax Act 2025, Tax Year 2026-27, serial 6) states the exempt amount as the lowest of the gratuity received, "a limit the Central Government sets by notification" and half a month's salary per completed year; the amount of that limit is ₹20 lakh per CBDT notification S.O. 1213(E) of 8 March 2019 (https://taxguru.in/income-tax/gratuity-tax-exemption-2026-27-income-tax-labour-laws.html, read 2026-12-23, secondary source for the number). Sub-section (2)(a): gratuity from earlier employers uses up the same limit.
- **Tax.** Private employees: the tax-free part is the lowest of the amount received, ₹20 lakh and the amount under section 4(2) and (3) of the Payment of Gratuity Act, 1972 (Income Tax Department page above, serial 5 and 6; that Act counts basic + DA as wages, so wages lifted by the new code's 50% rule can leave a taxable part, an estimate we flag). Central and state government employees: fully exempt (serial 3), paid under pension rules, not by this formula: out of scope and said on the page.
- **Who is covered.** Establishments with 10 or more employees on any day of the previous 12 months (First Schedule, via the Taxmann page).

## Search titles
Pages that rank (web search 2026-12-23): "Gratuity Calculator" (ClearTax, Groww, Business Today, Kotak Neo, 5paisa, 1Finance), "Gratuity Calculator 2026 – New Labour Codes (50% Wages Rule)". Ours: "Gratuity Calculator India 2026 — New Labour Code Rules".

## Differences
- Groww and Kotak Neo take only basic + DA and whole years, and apply no cap (Groww at ₹1 crore salary: ₹2,30,76,92,308). Business Today caps at ₹20 lakh and shows the rest as ex-gratia. The FAQ says the maximum is ₹20 lakh; we cap, and show a note when the cap binds. Business Today is the closest to the rule.
- None of the sites applies the 50% wage rule or the fixed-term one-year rule. We do, only when the user opts in (gross pay typed, toggle on). With both off, we match all three sites exactly on A and B and Business Today on C, D, E and F.
- Rounding: Business Today rounds a part year up only when it is more than 6 months (7.5 years gives 7, 7.6 gives 8), as the FAQ says. We follow it, working in whole months.
- Kotak Neo flags under 5 years but still prints a figure; Business Today prints ₹0. We print ₹0 and say how long is left to the minimum.
- Not verified from an official source: the "4 years 240 days counts as five years" court view. We use five full years and say so.
