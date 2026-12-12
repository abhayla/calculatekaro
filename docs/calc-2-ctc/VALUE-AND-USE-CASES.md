# Calc-2 — Salary & Tax Optimizer (India, FY2025-26)

> BA discovery + G1 design spec. Status: **awaiting G1 design approval** (multiple mockups).
> Engine facts validated by web research (2026-06-19); sources at bottom. Planning-grade, not tax advice.

## Value proposition
**Primary user:** a salaried Indian deciding how to structure their CTC — at an offer, an
appraisal, or the annual regime/declaration moment. **The benefit no free tool gives:** enter
your salary + situation and get the **tax-optimal salary structure automatically** (not a manual
sandbox you have to guess your way through) **plus an HR-ready restructuring memo**. The
*education* layer (ClearTax/Groww/INDmoney take-home calcs) is crowded; the **compute-to-action
optimizer + "what to ask HR" memo is the validated gap.**

## The two modes (one rule engine, two surfaces)
1. **Optimize mode (the differentiator).** Input gross/CTC + situation → the engine fills every
   eligible lever to its statutory cap → outputs the **maximum tax saving**, the winning regime,
   and an HR memo. Provably optimal for "save the most tax" (each lever only ever reduces tax up
   to its cap, so max-everything IS the optimum).
2. **Explore / what-if mode (user-driven).** The user freely changes any component or deduction
   (NPS, car-lease, 80D medical, 80C, HRA/rent, LTA, meal, etc.) and sees **live** tax + take-home,
   with the engine **enforcing income-tax rules** (caps + eligibility + regime applicability) so
   every what-if stays legal, and showing the **delta vs the optimal**. This is the "try different
   values" surface the owner asked for — guard-railed, not a free-text sandbox.

*(Deferred seam — "Option C": a lock-in/liquidity-aware solver that balances tax saved against
cash locked in EPF/NPS and multi-year NPV. Not in v1; the lever model leaves a clean seam.)*

## Actors (whose optimal answer differs — drives Explore presets)
| Actor | Dominant lever | Likely regime |
|---|---|---|
| Metro renter | HRA exemption | Old often wins |
| Owns / lives with family (no rent) | NPS 80CCD(2) | New usually wins |
| High earner ₹30L+ (surcharge zone) | NPS + car-lease perquisite | Crossover — compute |
| Home-loan borrower | §24b ₹2L interest | Old |
| Offer-stage negotiator | structure from scratch | model both |

## Components × levers (the engine's rule table)
| Lever | Cap (FY25-26) | Regime | Notes |
|---|---|---|---|
| NPS employer 80CCD(2) | 14% of Basic | **Both** | only structural lever in the new regime |
| Car-lease perquisite | ₹5,000/₹7,000 per month taxable (Tax Year 2026-27, [Income-tax Rules 2026, effective 1-Apr-2026](https://upstox.com/news/personal-finance/tax/final-income-tax-rules-2026-notified-hra-to-new-vs-old-regime-what-salaried-employees-must-know/article-191015); was ₹1,800/₹2,400) | **Both** | arbitrage vs real ₹15–20k rental |
| HRA exemption | min(HRA, rent−10%Basic, 50/40%Basic) | Old | renters; tune via Basic% |
| Meal coupons | ₹26,400/yr | Old | ₹50/meal (₹200 only from FY26-27) |
| LTA | economy fare, 2 trips / 4-yr block | Old | block 2022–25 |
| 80C | ₹1.5L | Old | EPF+PPF+ELSS+… |
| 80CCD(1B) | ₹50,000 | Old | over 80C |
| 80D medical | ₹25k self + ₹25k/₹50k parents | Old | |
| §24b home-loan interest | ₹2,00,000 | Old | self-occupied |
| Standard deduction | ₹75k (new) / ₹50k (old) | Both | |

## Regimes (FY2025-26)
- **New (default):** slabs 0/5/10/15/20/25/30% at ₹4/8/12/16/20/24L; **87A rebate ₹60,000 →
  zero tax to ₹12L**; +₹75k SD → **₹12.75L zero-tax for salaried**. **Rebate cliff:** ₹1 over the
  threshold can cost ~₹60k — a flagship "aha".
- **Old:** 0/5/20/30% at ₹2.5/5/10L; 87A to ₹5L; ₹50k SD; all the old-only levers above.
- Surcharge 10/15/25/(37 old)% past ₹50L/₹1Cr/₹2Cr/₹5Cr; 4% cess both.

## "Aha" outputs
1. ₹12.75L rebate cliff (restructure to duck under it). 2. NPS 80CCD(2) = your only new-regime
lever, quantified. 3. Car-lease perquisite arbitrage (both regimes). 4. Your personal old↔new
crossover deduction level. 5. Phantom CTC (employer-EPF + gratuity aren't take-home). 6. HR memo.

## Scope (MoSCoW)
- **Must:** both modes; both regimes side-by-side + winner; the 10 levers above; rebate-cliff
  flag; HR memo; statutory-cap guardrails in Explore; mobile-responsive; vitest-covered engine.
- **Should:** per-actor presets; shareable/export memo; car-lease perquisite detail.
- **Won't (v1):** job-exit F&F / gratuity-on-exit; the C solver (lock-in/NPV); ESOP (separate calc).

## Architecture
`src/lib/ctc-tax.ts` (pure engine + types, mirrors `car-finance.ts` convention) + `.test.ts`
co-located; a `CtcCalculator` view; small `App.tsx` view-registry refactor so `calculators.ts`
drives routing; flip a `ctc` registry entry to `live:true`.

## Success criteria
A salaried user enters one salary figure + a few situation inputs and, in <30s, sees their
maximum legal tax saving, the right regime, and a memo they can hand to HR — and can then freely
explore what-ifs without ever entering an illegal value.

---
Sources: ClearTax (slabs, CTC, HRA, ESI, Sodexo, car perquisite), TaxBuddy/Protean/HDFC Pension
(80CCD(2) 14% survives new regime), EZTax/Vinod Kothari (car perquisite valuation), TaxGuru
(professional tax), Tax2Win (LTA, meal, competitor optimizer). Full URLs in session research brief.

## 2026-12-12: replaced by Salary Take-home (owner decision, mock-up v1 screen 3)

Everything above describes the old "Salary & Tax Optimizer" (old vs new regime, lever solver, HR memo). The owner decided on new regime only with a take-home focus and accepted the search cost of dropping "old vs new". That tool and its engine are deleted. The live design is `src/calculators/salary/README.md`.

