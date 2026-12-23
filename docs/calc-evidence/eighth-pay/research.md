# Research: 8th Pay Commission (salary and arrears estimate)
Step 1 of docs/roadmap/LOOP.md. Rank 4, wave 2. Everything below was read on 2026-12-23.

## Sources
| Site | URL | Opened on |
|---|---|---|
| 1. Testbook | https://testbook.com/news/8th-pay-commission-calculator/ | 2026-12-23 |
| 2. Ganak | https://ganak.net/tax/8th-pay-commission-calculator/ | 2026-12-23 |
| 3. Desi Salary | https://desisalary.com/tools/8th-pay-fitment-calculator/ | 2026-12-23 |
| status | https://www.psuconnect.in/news/8th-pay-commission-latest-update-december-2026-when-will-the-report-come-and-salary-hike-begin/68928 | 2026-12-23 (stored copy of early Dec 2026) |
| fitment estimates | https://8thpc.in/8th-pay-commission-fitment-factor-estimates-explained/ | 2026-12-23 (page dated 2026-12-16) |
| DA rate | https://www.gconnect.in/top-stories/da-increased-to-63-percent-july-2026.html | 2026-12-23 (page opened) |

Limit, stated plainly: this cloud session has no browser on the competitor sites; the page text was read with a fetch tool. The live runs below (marked LIVE) were done on 2026-12-23 by the "Set up quality checks for new calculators" thread, which has a real browser, and reported back to this thread; Testbook is an article with printed examples, not a live calculator. I did not see those runs myself, so the step 11 reviewer should repeat one of them.

## Fields
| Field | Testbook | Ganak | Desi Salary | We | Why |
|---|---|---|---|---|---|
| Current basic pay (₹) | yes | yes | yes (or pick Level 1 to 18) | **keep** | The one number every employee reads off the payslip |
| Pay level 1 to 18 | table only | no | dropdown | **drop** | A level gives only the entry basic, not the employee's actual basic; basic pay is what the maths needs |
| Fitment factor | scenario list 1.83 / 2.0 / 2.57 | Low 1.92, Mid 2.57, High 2.86, NC-JCM 3.833 | slider, default 2.28, 1.50 to 3.50 | **keep, typed number** | Not announced; the visitor sets it. We show a default clearly labelled as an assumption |
| Current DA (%) | assumed reset to 0 | yes ("currently 58%", article says 60%) | slider default 63% | **keep** | Needed to say what the pay is today; DA resets to 0 on the new basic, so the gain depends on it |
| City type for HRA (X / Y / Z) | assumed 30% | yes | yes | **drop** | HRA rates under the 8th Pay are not decided (sites disagree: 30% restored vs older 27%); one more field to guess. Said plainly on the page |
| Transport allowance | assumed none | optional ₹ | table only | **drop** | Depends on level and city, rules not decided |
| Pension / NPS deduction | 10% of basic+DA | no | no | **drop** | In-hand pay needs it, extra pay in rupees does not |
| Arrears | not calculated | not calculated | not calculated | **keep** | Nobody in the first three results computes arrears, yet it is the number employees ask for (pay due from the effective date to the date the new pay starts) |
| Revised pay applies from (1 Jan 2026) | assumed | no | no | **keep, advanced date** | Not notified; arrears depend on it |
| Date new pay starts being paid (default 1 Jan 2028) | no | no | no | **keep** | Arrears = months between the two dates; nobody knows it yet, so it is the visitor's to set |

Outputs seen: new basic, HRA, gross, in-hand (Testbook); revised gross, DA, HRA, TA, hike % per scenario (Ganak); new basic only (Desi Salary). Ours: extra pay per month, arrears, new basic, cumulative extra pay by year opening into months.

## Sample inputs and outputs
Printed worked examples. Our result is basic + DA only (HRA and allowances are left out on purpose; see Differences).
| # | Site | Inputs | Their output | Ours |
|---|---|---|---|---|
| A | Testbook | Level 6 basic ₹35,400, fitment 1.83 | new basic ₹64,782 | new basic ₹64,782 (35,400 × 1.83), identical |
| B | Ganak (LIVE 2026-12-23: DA 60%, city X, TA 3,600) | basic ₹35,400, fitment 1.92 / 2.57 / 2.86 / 3.833 | new basic ₹67,968 / ₹90,978 / ₹1,01,244 / ₹1,35,688; gross ₹91,958 (+31.7%) / ₹1,21,871 (+74.6%) / ₹1,35,217 (+93.7%) / ₹1,79,994 (+157.9%); DA reset to 0; no arrears. Its "current gross" ₹69,798 is not a simple sum and is not explained, so it is not copied | new basic ₹67,968; pay now (basic+DA) ₹56,640; extra ₹11,328 a month (+20%). Their +32% includes an HRA jump (27% of old basic to 30% of new basic) that we do not assume |
| C | Desi Salary (LIVE 2026-12-23, DA 63%, city X) | basic ₹30,000 and ₹56,100, fitment 2.28 | new basic ₹68,400 and ₹1,27,908; DA ₹43,092 and ₹80,582 (63% of the NEW basic, not reset); HRA ₹20,520; its headline shows Rs 0 (a display fault on their side); no arrears | new basic ₹68,400 and ₹1,27,908, identical; we reset DA to 0 |
| D | Testbook | Level 1 basic ₹18,000, fitment 1.83 | new basic ₹32,940 | ₹32,940, identical |

## Rules and rates
- Pay Commission status (as of early Dec 2026, https://www.psuconnect.in/...): terms of reference approved by Cabinet 28 Oct 2025; commission constituted 3 Nov 2025 under Justice (retd.) Ranjana Prakash Desai; 18-month deadline around 3 May 2027; interim reports allowed; 1 Jan 2026 is the expected effective date but none has been notified; no fitment factor announced; Lok Sabha reply of 1 Dec 2025 says no proposal to merge DA into basic pay. Report not submitted as of Dec 2026; JP Morgan expects implementation in late 2027 (the page's attribution, not checked at source). The Business Today article of 14 Aug 2026 quoted in docs/roadmap/LOOP.md section 6 gives the same May 2027 deadline.
- Fitment factor estimates (https://8thpc.in/..., a commercial blog, its attributions are secondhand): 1.80 Kotak; 1.83 JPMorgan and Axis (repeats the 2016 real rise of about 14.3% over 60% DA); 1.92 to 2.28 "analyst range" (no source named); 2.57 equals the 7th CPC factor (copy of 2016, when DA was 125%); 2.86 early union target; 3.833 NC-JCM staff side. "The 8th Central Pay Commission has not approved, recommended, or notified any fitment factor yet" (page dated 2026-12-16). So every figure is an estimate; our default of 1.83 is the most cited institutional estimate and is labelled "an assumption, not announced".
- Current DA (reported in the news; the Office Memorandum itself was not opened): 63% from 1 July 2026 (gconnect.in, page opened 2026-12-23: DA "enhanced from the existing 60% to 63% of Basic Pay" from 1 July 2026, by an Office Memorandum of the Department of Expenditure, Ministry of Finance, dated 29 October 2026; the memorandum itself was not opened, so this is a news report of it). The default is labelled "DA you get now" so the visitor can overwrite it. Ganak's page says 58% (stale) and Desi Salary 63%.
- DA reset: the 7th CPC factor 2.57 = 2.25 (125% DA merged into pay) × 1.14, and JPMorgan's 1.83 = 1.60 × 1.143 (60% DA merged). So a factor near 1.8 only makes sense if DA restarts at 0 on the new basic. We model it so: new pay = basic × fitment, DA restarts at 0%. A factor below 1 + DA now would lower pay; the page warns.
- Arrears (counted from the applies-from month up to the month before the payment month): the 7th CPC was effective 1 Jan 2016 and notified in July 2016, with the difference paid as arrears; we use the same idea: extra pay per month × months from the effective date to the month the new pay starts being paid. Section 89 tax relief is not modelled.
- Tax: extra pay is salary, taxed at the Workspace slab in the optional after-tax view. No surcharge or cess.

## Search titles
Pages that rank (web search 2026-12-23): "8th Pay Commission Salary Calculator 2026" (several), "8th Pay Commission Calculator 2026 — Salary Hike Estimator" (Ganak), "8th Pay Commission Fitment Calculator" (Desi Salary), "8th Pay Commission Salary Calculator, Matrix, In-Hand Salary, Check Estimate New Pay" (Testbook). Ours: "8th Pay Commission Salary and Arrears Calculator — Estimate" with the arrears angle that none of the top results has.

## Differences
- HRA and allowances: Testbook and Ganak add HRA (30%) and TA; we do not. HRA slabs after the revision are undecided (7th CPC started at 24/16/8 and rose to 27/18/9 and 30/20/10 as DA crossed 25% and 50%), so any HRA figure would be a guess stacked on a guess. Our "extra pay" is therefore basic + DA only and understates the gross rise slightly for employees who get HRA; the page says so.
- Arrears: no competitor computes it; ours is new, built from the effective and payment dates the visitor sets.
- DA after the revision: the sites disagree (Ganak and Testbook reset DA to 0; Desi Salary charges 63% DA on the new basic). We reset DA to 0, because a factor near 1.83 only makes sense that way (see Rules and rates), and say so on the page. We do not forecast later DA instalments, and we hold today's DA constant for the pay-without-revision comparison. Both are said on the page.
- Defaults: Testbook 1.83, Ganak four scenarios, Desi Salary 2.28. We default to 1.83, the most cited institutional figure, and print "estimate" beside it.

## Default payment date
Default 2028-01-01. The report is due about 3 May 2027 (Business Today, 14 Aug 2026, and the psuconnect page); implementation after the report needs the government's decision and a notification, which the psuconnect page quotes JP Morgan as expecting in "late 2027" (secondhand). For comparison the 7th CPC report came in Nov 2015, the government accepted it in June 2016 and paid from July 2016 with arrears from 1 Jan 2016. So the default is a deliberately round date a few months after "late 2027", labelled an estimate, and the visitor is expected to change it. The label in the form is "New pay starts being paid from"; the DA field is labelled "DA you get now".
