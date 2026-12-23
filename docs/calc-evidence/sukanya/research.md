# Research: Sukanya Samriddhi (SSY)
Step 1 of docs/roadmap/LOOP.md. Wave 3, rank 11.

## Sources
| Site | URL | Opened on | Live run or printed example |
|---|---|---|---|
| 1. Groww | https://groww.in/calculators/sukanya-samriddhi-yojana-calculator | 2026-12-23 | live run in a real Chrome (fields set with the page's own input events, each result read after the fields held the typed values) |
| 2. Kotak Neo | https://www.kotakneo.com/calculator/sukanya-samriddhi-yojana-calculator/ | 2026-12-23 | live run in a real Chrome (same method, five input sets) |
| 3. BankBazaar | https://www.bankbazaar.com/saving-schemes/sukanya-samriddhi-account-calculator.html | 2026-12-23 | live page, default inputs read (₹6,000 a year, 7.6%, 15 and 21 years); the amount was not changed, so this is one live default, not a set of runs |
| not usable. ClearTax | https://cleartax.in/s/sukanya-samriddhi-yojana-calculator | 2026-12-23: the page answers "410 Gone", so it was dropped |
| official rules | https://IndiaPost.gov.in/VAS/DOP_PDFFiles/Savings%20Bank/Sukanya%20Samriddhi%20Account%20Scheme%202019%20English.pdf | 2026-12-23 | Sukanya Samriddhi Account Rules 2019 as published by India Post (the copy still prints the old 8.4% rate; the rate is taken from the quarterly memo below) |

Honest limit: the three calculators are third-party tools run in the visitor's real browser, not an official one. Groww disagrees with the other two (see Differences). The India Post PDF is a stored copy; paragraph numbers below are from it.

## Fields
| Field | Groww (live) | Kotak Neo (live) | BankBazaar (live) | We | Why |
|---|---|---|---|---|---|
| Amount deposited each year (₹) | "Yearly investment", slider and box, default 10,000 | "Yearly investment", default 10,000 | "Investment Per Year", default 6,000 | **keep**, "Deposit each year", 250 to 1,50,000, default 1,50,000 | The question needs it. The limits are in the scheme (para 4: at least ₹250, at most ₹1.5 lakh in a financial year). No ₹50 multiples are forced; the user's number is used as typed |
| Girl's age (years) | "Girl's age", default 5; does not change the figures, only the label | "Girl's age", default 5; same | none | **keep as one select**, "Daughter's age at opening": Under 1 year, 1 year ... 9 years | Parents think "what will she have at which age". The scheme allows opening only before she turns 10 (para 3(1)), so a select of 0 to 9 can only hold valid ages. We use it for the headline age and for the value at 18 |
| Start year | "Start period", default 2021 | "Start period", default 2021 | none | **drop** | The Workspace already has one shared start date (the day the account is opened); a second year field would be a duplicate |
| Interest rate (% a year) | fixed, "Latest SSY Rate = 8.2%" | fixed, "Latest SSY Rate = 8.2%" | fixed ("as per govt."), but shows a stale 7.6% | **keep**, "Interest rate", default from the rates file (8.2), editable | The government resets it every quarter (the January to March 2027 notice is due about 31 December 2026); the visitor must be able to change it, which no competitor allows |
| Deposit years, maturity years | fixed 15 and 21 | fixed 15 and 21 | fixed 15 and 21 | **not a field** | Both are scheme rules (para 4(3) and 9(1)), not choices |
| How often you deposit | none (a yearly amount, assumed in at the start of each year) | none | none | **keep as one select**, "How you deposit": Once a year / Every month | Many parents pay by the month; it gives a lower payout, which no competitor shows. One select, not a monthly amount plus a yearly one |

## Sample inputs and outputs
The competitors' outputs do not depend on the start year (checked: 2026 and 2030 give the same maturity value). Our inputs for these are an April opening, ₹ amounts as listed, rate 8.2% (7.6% for C).
| Input | Groww (live) | Kotak Neo (live) | BankBazaar | Hand model (independent script, not our code) |
|---|---|---|---|---|
| A. ₹10,000 a year | maturity ₹4,61,839 (interest ₹3,11,839) | ₹4,78,808 (interest ₹3,28,808) | not run | ₹4,78,807.94 |
| B. ₹1,50,000 a year | ₹69,27,578 (interest ₹46,77,578) | ₹71,82,119 (interest ₹49,32,119) | not run | ₹71,82,119.17 |
| C. ₹50,000 a year | ₹23,09,193 | ₹23,94,040 | not run | ₹23,94,039.72 |
| D. ₹250 a year | ₹11,546 | ₹11,970 | not run | ₹11,970.20 |
| E. ₹6,000 a year at 7.6% | not run (rate fixed) | not run (rate fixed) | ₹2,63,723 (default page) | ₹2,63,722.86 |
Total invested on both Groww and Kotak is 15 deposits (₹1,50,000 for ₹10,000; ₹22,50,000 for ₹1,50,000). Maturity year is the start year plus 21 on both.
Hand model: 15 deposits (one on the opening date and on each of the next 14 anniversaries), interest each month on the lowest balance from the 5th (so a deposit by the 5th earns that month), credited every 31 March, 21 years to the payout. For an April opening this equals deposit × the sum of (1 + rate)^(21 − k) for k = 0 to 14, which Kotak and BankBazaar reproduce to the rupee.

## Rules and rates
All read on 2026-12-23. Rules from the India Post copy of the Sukanya Samriddhi Account Rules 2019 (paragraph numbers as printed there):
- Who: a guardian opens it for a girl child "who has not attained the age of ten years as on the date of opening" (3(1)); at most two girls a family, with the twins and triplets exceptions (3(4)).
- Deposits: at least ₹250 to open and ₹250 in each financial year, at most ₹1,50,000 in a financial year (4(1), 4(2)); deposits allowed "till the completion of a period of fifteen years from the date of opening" (4(3)). A year with less than ₹250 is a default: ₹50 penalty per year plus the missed minimum, regularised any time before 15 years; unregularised, the whole balance earns the scheme rate until closure (4(4), 4(5)).
- Maturity: "on completion of a period of twenty-one years from the date of its opening" (9(1)). Interest keeps being credited between year 15 and year 21 (Groww and BankBazaar say the same).
- Interest: computed monthly on the lowest balance between the 5th and the month end, credited at the end of each financial year (5).
- Withdrawal: after she is 18 or has passed class 10, whichever is earlier, up to 50% of the balance at the end of the preceding financial year, for education; one withdrawal a year, at most five years (8). Closure before maturity on marriage if she is at least 18, from one month before to three months after the wedding (9(2)).
- Rate: 8.2% a year for 1 October to 31 December 2026, unchanged from the second quarter. Office Memorandum F.No.1/4/2019-NS of 30 September 2026, Ministry of Finance, Department of Economic Affairs (Budget Division). The memo text was read through https://igecorner.com/small-savings-schemes-interest-rates-from-october-2026-to-december-2026/ (line "Sukanya Samriddhi Account Scheme 8.2") and the figure agrees with https://www.businesstoday.in/personal-finance/story/small-savings-scheme-interest-rates-unchanged-for-q3-fy27-check-ppf-scss-ssy-rates-558892-2026-09-30 (30 Sep 2026) and with Groww and Kotak Neo. The government's own PDF was not opened (a copy of the PDF is at https://www.staffnews.in/wp-content/uploads/2026/09/Small-Saving-Schemes-Interest-30-09-2026.pdf, a non-government host).
- Tax: interest and payout are tax-free; the section 80C deduction for deposits applies only under the old regime, so under the new regime (the only one this site models) a deposit gives no tax saving.
- The January to March 2027 rate is due about 31 December 2026: the rate, quarter, notice, quote and checkedOn in `src/calculators/core/small-savings-constants.ts` change together, then the saved reference file is regenerated.

## Search titles
Pages that rank for "sukanya samriddhi calculator" (seen 2026-12-23):
- "Sukanya Samriddhi Yojana Calculator 2026" (BankBazaar)
- "Sukanya Samriddhi Yojana Calculator - SSY Calculator Online" (Groww)
- "Sukanya Samriddhi Yojana (SSY) Calculator | Kotak Neo"
- Others in the same results: Bajaj Finserv, Axis Bank, HDFC Bank, Paisabazaar, Policybazaar, Omni Calculator.
Ours: "Sukanya Samriddhi Calculator 2026: Maturity Amount and Value at 18 and 21" (see seo.json), built around what the parent asks: what she will have, at which age.

## Differences
- **Groww** gives a lower maturity value than Kotak Neo, BankBazaar and the hand model: ₹4,61,839 against ₹4,78,808 for ₹10,000 a year (3.5% lower), ₹69,27,578 against ₹71,82,119 for ₹1,50,000. Its total invested is 15 deposits and its maturity year is 21 years on, so the inputs are read the same way; its formula differs, and the page's text ("14 years of deposits" in its FAQ against 15 deposits in its table) contradicts itself. No simple 14-deposit or 15-deposit annual model reproduces it (the closest, 14 deposits, gives ₹4,61,446). The rules say 15 years of deposits and 21 years of interest, which is what two other sites and the hand model give. **We follow the rules, Kotak Neo and BankBazaar; Groww is wrong or uses an undocumented rule.** A reviewer should not treat the Groww gap as our error.
- Groww and Kotak read the girl's age and start year but do not use them in the figures; we use the age for the headline and the value at 18.
- BankBazaar prints the old 7.6% rate and calls it "per govt."; Kotak and Groww print 8.2%.
