# Research: Home loan balance transfer
Step 1 of docs/roadmap/LOOP.md. Question the visitor asks: "I have a home loan and an offer at a lower rate. Is it worth switching, how much do I save, and when do I get the cost back?"

## Sources
All three were opened on 2026-12-23 in a real Chrome (Claude in Chrome) and every sample below is a **live run** (inputs typed into the page, output copied). Nothing here is a printed example unless it says so.
| Site | URL | Opened on | Live run or printed example |
|---|---|---|---|
| 1 HDFC Bank "Home Loan Refinance Calculator" | https://homeloans.hdfc.bank.in/home-loan-balance-transfer-calculator | 2026-12-23 | live run |
| 2 fincalculator.in "Home Loan Balance Transfer Calculator 2026" | https://fincalculator.in/home-loan-balance-transfer-calculator | 2026-12-23 | live run |
| 3 sum.money "Loan Balance Transfer Calculator India" | https://sum.money/in/loan-balance-transfer-calculator/ | 2026-12-23 | live run (its worked example further down the page is a printed example with slightly different EMIs, 36,019 against the live 36,022; not used as a reference) |

Reached but not usable: https://www.bankbazaar.com/home-loan/balance-transfer-calculator.html (no calculator on the page, only the site menu). Also seen in the search results and not opened: Kotak, Shriram Finance, Grihashakti.

## Fields
Every field each site has; keep or drop, and why (simplicity rules: user's numbers as typed, no duplicate fields, no figure shown twice).
| Field | HDFC | fincalculator | sum.money | We | Why |
|---|---|---|---|---|---|
| Loan still owed (outstanding) | yes, 1 lakh to 10 crore | yes, 5 lakh to 5 crore | yes | **keep**, 10,000 to 100 crore | The first thing the visitor knows from the bank statement |
| Years left on the current loan | yes, 1 to 30 | yes, 1 to 30 | yes | **keep**, 0.5 to 40 | Visitors with a few months left must be able to try it |
| Current rate | yes, 0.5 to 15 | yes, 6 to 15 | yes | **keep**, 0 to 30 | |
| Offered rate | yes (fixed to HDFC's rate) | yes | yes | **keep**, 0 to 30 | |
| Years on the new loan | yes | yes | no (always same as years left) | **keep, optional**: blank means "same as years left" | The longer-tenure trap needs it; blank keeps the common case to 5 fields |
| Switching cost | no | two fields: foreclosure fee % and processing fee %, default 25,000 in total | one field: "Transfer costs (one-time)", default 35,000 | **keep as one all-in rupee amount** | Simplicity rule: never split money into buckets. Rupees, not %, because the visitor has the bank's quote in rupees |
| Top-up loan | no | no | separate tab | drop | Out of scope: a different question (more borrowing, not a cheaper rate) |
| "Should I transfer?" verdict | no | no | separate tab, 5 verdict levels | **our headline is the verdict**, one sentence with the number | One screen, no tabs |
| Foreclosure fee % on the old loan | no | yes (default blank) | inside "transfer costs" | merged into the one cost | Same money leaving the pocket |
| Bank offer details (name, processing fee tiers) | HDFC only | no | no | drop | Not the visitor's numbers |

Field count: HDFC 6 (with the fixed new-lender rate it is 5 plus tenure), fincalculator 7, sum.money 5 (6 with the cost). Ours: 5 plus 1 optional (years on the new loan) = 6.

## Sample inputs and outputs
Three sample inputs. All figures copied from the page; "n/a" means the site has no such field or output. Our hand model (an independent script, not the calculator's code) is given last.

**Sample 1:** loan owed 50,00,000, 15 years left, 9.5% now, 8.5% offered, same 15 years, cost 25,000.
| Site | Current EMI | New EMI | Saving | Break-even |
|---|---|---|---|---|
| HDFC (no cost field) | 52,211 | 49,237 | "Total Saving in Cash Outflow" 5,35,366 | n/a |
| fincalculator.in (processing fee default 25,000) | 52,211 | 49,237 | net 5.10 L (gross 5.35 L minus 25,000) | 9 months |
| sum.money (cost typed 25,000) | 52,211 | 49,237 | net 5,10,366 (interest saved 5,35,366) | 9 months |
| Hand model | 52,211.23 | 49,236.98 | 5,10,366.12 after the cost (5,35,366.12 before) | 9 |

**Sample 2 (the trap):** loan owed 50,00,000, **10** years left, 9.5% now, 8.5% offered, **new loan 20 years**, cost 25,000.
| Site | Current EMI | New EMI | Result |
|---|---|---|---|
| HDFC | 64,699 | 43,391 | "Total Saving in Cash Outflow" **₹0**. It hides the loss: the new loan costs about 26.5 lakh more in interest, 26.75 lakh more in total once the 25,000 cost is added |
| fincalculator.in | 64,699 | 43,391 | "Net interest saved after fees" **₹-26,75,105**, yet "Transfer fee payback period **2 months**" and "Monthly EMI reduction ₹21,308". Total interest 27.64 L now against 54.14 L new |
| sum.money | n/a | n/a | no field for a different new tenure, so it cannot show this case |
| Hand model | 64,698.78 | 43,391.16 | total paid 77,63,853 if you stay against 1,04,38,879 if you switch (cost included): you pay **26,75,025 more**; EMI falls 21,308 |

**Sample 3:** loan owed 30,00,000, 10 years left, 9% now, 8% offered, same 10 years, cost 15,000.
| Site | Current EMI | New EMI | Saving | Break-even |
|---|---|---|---|---|
| HDFC (no cost) | 38,003 | 36,398 | 1,92,534 | n/a |
| fincalculator.in (processing fee default 0.5% = 15,000) | 38,003 | 36,398 | net 1.77 L (gross 1.92 L) | 10 months |
| sum.money | 38,003 | 36,398 | net 1,77,534 (interest saved 1,92,534) | 10 months |
| Hand model | 38,002.73 | 36,398.28 | 1,77,534.46 after the cost | 10 |

**Other runs** (also live): HDFC's own default, 25,00,000 for 20 years at 9.03% moving to 8.2% for 20 years: EMI 22,541 to 21,223, saving 3,16,358 (hand model 3,16,358.17). sum.money's default: 35,00,000, 15 years, 9.25% to 8.5%, cost 35,000: EMI 36,022 to 34,466, net 2,45,052, break-even 23 months (hand model 2,45,052.21 and 23). sum.money with a rate that is not lower (9.5% to 9.5%, cost 25,000): net -25,000, break-even "N/A" and a text saying the new rate is not lower. With 9.5% to 9.7% it printed a warning as well (output cut off by the browser tool; not copied).

What the three sites do and where they stop:
- All three compute savings as (EMI now x months left) minus (new EMI x new months), the same as our formula. No discounting. All three agree to the rupee on samples 1 and 3.
- Break-even is cost divided by the monthly EMI saving (fincalculator.in, sum.money). That is wrong for a longer new loan: sample 2 shows "2 months" next to a 26 lakh loss.
- None of them warns in words that a longer tenure costs more, and HDFC clamps the loss to ₹0.
- None of them takes the visitor's own switching cost as one rupee amount together with the new tenure.

## Rules and rates
Pre-payment charges on a home loan (the main cost the visitor may be told about when leaving the old lender):
- Official source: Reserve Bank of India, "Reserve Bank of India (Pre-payment Charges on Loans) Directions, 2025", circular RBI/2025-26/64, DoR.MCS.REC.38/01.01.001/2025-26, dated 2 July 2025: https://www.rbi.org.in/scripts/FS_Notification.aspx?Id=12878 . Read on 2026-12-23 (the text came back through the page-reading tool, stored copy of 2026-12-22).
- Quoted: "These Directions shall be applicable to all loans and advances sanctioned or renewed on or after January 1, 2026." For floating-rate loans "granted for purposes other than business to individuals", "an RE shall not levy pre-payment charges", and this holds "irrespective of the source of funds used for pre-payment of loans, either in part or in full" (para 5(i) and 5(iii)).
- So: a floating-rate home loan to an individual carries no foreclosure charge when it is closed by switching to another lender, for loans sanctioned or renewed from 1 January 2026. For older loans and fixed-rate loans the loan agreement decides, and the visitor must put any such charge into the one switching cost. fincalculator.in says RBI bars charges on floating-rate loans for individuals and fixed-rate loans can still charge 2 to 4 percent (its words, not an official figure; we do not repeat the percentages).
- The new lender's processing fee, legal and valuation fee, stamp duty and document-release charges are the lender's own, not set by one rule. sum.money's FAQ says typically 25,000 to 75,000 for a 50 lakh loan; it is a blog estimate, not used in any calculation. The visitor types the total from the offer letter.
- Tax: under the new tax regime (the only regime this site models) there is no deduction for home-loan interest on a home you live in, so no tax effect is modelled. Same note as Home Loan.
- These rules live once in a new file `src/calculators/core/loan-rules-constants.ts` with source, quote and checked date.

## Search titles
Pages ranking for "home loan balance transfer calculator" (search on 2026-12-23): Kotak Mahindra Bank (Calculate savings with a home loan balance transfer calculator), HDFC (Balance transfer calculator), fincalculator.in (Home loan balance transfer calculator), Shriram Finance (Home loan balance transfer calculator), grihashakti.com (Home loan balance transfer calculator), sum.money (Loan balance transfer calculator).
Our title: **Home Loan Balance Transfer Calculator India: Savings and Break-even**. H1: "Home Loan Balance Transfer Calculator". Slug `home-loan-balance-transfer-calculator`.

## Differences
Checked after the build (step 6), on the same inputs:
- Defaults 50,00,000, 15 years, 9.5% to 8.5%, cost 25,000: ours EMIs 52,211 and 49,237, saving 5,10,366, break-even 9 months. sum.money net 5,10,366 and 9 months; fincalculator.in 5.10 L and 9 months. Same.
- 30,00,000, 10 years, 9% to 8%, cost 15,000: ours 1,77,534 and 10 months; sum.money the same.
- HDFC default 25,00,000, 20 years, 9.03% to 8.2%: ours 3,16,358, equal to HDFC.
- Longer-tenure trap (10 years left, new loan 20 years): ours -26,75,025 and a plain "switching costs you more" headline with no break-even. HDFC shows 0, fincalculator.in shows -26,75,105 but also claims a 2-month payback; we do neither. Our figure matches the hand model to the rupee.
- Deliberate differences: one all-in cost field (HDFC and sum.money split fees); no break-even when the EMI rises or the saving is negative; the rules line carries a check date.
