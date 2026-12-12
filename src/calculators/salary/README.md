# Salary Take-home (`salary`)

CTC to in-hand salary under the new tax regime, Tax Year 2026-27. Owner decision (2026-12-12):
new regime only, take-home focus, no old-regime inputs, no "old vs new" comparison, listed on
the home page but not tickable for compare (`manifest.standalone`).

## Inputs

| Key | Meaning | Default |
|---|---|---|
| `ctc` | Annual cost to company | ₹18,00,000 |
| `basicPct` | Basic pay as % of CTC. A warning shows below 50% (Code on Wages, in force 21 Nov 2025) | 50% |
| `employerNpsPct` | Employer NPS as % of basic, 0 to 14 | 0 |
| `carLeaseMonthly` | Lease and running cost the employer pays for a leased car; 0 = no car | 0 |
| `pfMode` (advanced) | PF at 12% of basic, on the ₹15,000 wage ceiling, or none | 12% of basic |
| `gratuityInCtc` (advanced) | Gratuity provision (15/26 of a month's basic a year, about 4.81%) is inside CTC | on |
| `professionalTax` (advanced) | State levy, at most ₹2,500 a year | ₹2,400 |
| `carAbove1600cc` (advanced) | Leased car above 1.6 litres: perquisite ₹7,000 a month, else ₹5,000 | off |

## Formula (`take-home.ts`, tax in `src/lib/income-tax.ts`)

1. Gross salary = CTC − employer PF − gratuity − employer NPS − car lease.
2. Taxable income = gross + car perquisite + employer PF and NPS above ₹7.5 lakh − ₹75,000
   standard deduction.
3. Income tax: slabs 0/5/10/15/20/25/30% in ₹4 lakh steps; rebate cancels the tax up to ₹12 lakh
   taxable, with marginal relief just above; surcharge 10/15/25% above ₹50 lakh / ₹1 crore /
   ₹2 crore with marginal relief; 4% cess.
4. In hand = gross − your PF − professional tax − income tax.

Sources: slabs, rebate, standard deduction and employer NPS at 14% of basic for 2026-27:
https://cleartax.in/c/section-115bac-for-new-tax-regime and
https://www.caclubindia.com/articles/deductions-allowed-to-salaried-individuals-under-new-tax-regime-for-fy-202627-54941.asp ;
car perquisite ₹5,000 / ₹7,000 (Income-tax Rules 2026): see `src/lib/derive.ts`; ₹7.5 lakh
employer-contribution cap and the 50% basic rule: https://taxguru.in/?p=1069801 .
Reference values in `salary.test.ts` are worked by hand from these rules.

## Result

- StandardResult: one in-hand credit a month over the horizon (its own page opens on 1 year),
  same before and after tax because the salary is already net of tax. The workspace tax slab is
  not used: tax comes from the slabs.
- `view.tsx`: in hand a month, the path from CTC to in hand, the tax slab by slab, and "Ways to
  pay less tax": employer NPS at 14% and an employer car lease, each with tax saved, money moved
  out of cash salary and the in-hand change. Both levers lower cash in hand; the view says so.

## Assumptions and limits

- Flat salary for the year: no raise, bonus, variable pay, ESOP, or mid-year change.
- No HRA, 80C, 80D or home-loan interest (not allowed in the new regime).
- Labour-welfare fund, employer insurance and meal cards are not modelled.
- Just above a surcharge threshold the law taxes extra income at about 100%, so in hand can
  stall there; this is the rule, not a bug.
- Planning estimate, not tax advice.
- When employer PF, gratuity, NPS and the car lease exceed the CTC, the inputs do not fit together: in hand is shown as 0 with a warning, never a negative figure.
- Not modelled: the taxable value of an employer-paid driver, yearly accretion taxed on the employer contribution above ₹7.5 lakh, and non-residents (the Section 87A rebate is for residents only).
