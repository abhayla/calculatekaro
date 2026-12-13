# Calc #4: Pre-leased apartment — design record (SSOT)

Module: `src/calculators/apartment/` (plug-and-play contract, see `docs/plug-and-play/CONTRACT.md`). Mock-up v8 approved by the owner on 2026-12-11.

## Goal contract
Done = a buyer of a pre-leased, under-construction flat can enter price, payment mode and rent assumptions in the Workspace and compare the flat with FD / SIP on one horizon, seeing what they pay each month, whether the rent is guaranteed (never assumed), and what happens in bad cases. Acceptance: reference-value tests (EMI ₹35,348, pre-EMI ₹810 / ₹29,167, closed-form loan balance), contract + registry tests for `apartment`, `npm test` and `npm run build` green. In scope: the result view (short answer, cash strip, glance story, stress table, affordability, checklist, month-by-month table), and the contract change to a pre-tax core with an optional `afterTax` layer (FD and SIP migrated). Out of scope: series funding of FD/SIP from the flat's monthly net (contract v2 section 5, owner proceed pending on that thread), a separate Loan module, the sensitivity table.

## Simplification (owner, 2026-12-13) — supersedes the 2026-12-11 decisions on GST, stamp, market rent, builder-stop and exit
Principle: use the user's numbers as typed (`docs/plug-and-play/SIMPLICITY.md`). Inputs (12 visible at defaults, 14 with a guarantee): total price (all-in, no GST or stamp fields), possession after, maintenance, how you pay, loan amount in rupees (loan only), rate, tenure, rent guarantee tick, rent per month, rent starts (from booking / after possession; guarantee only), guarantee years (guarantee only), rent increase per year, exit price, optional take-home pay. One rent: after the guarantee ends or with no guarantee the same rent continues, with no haircut or market benchmark. One exit price at the end of the horizon (sale or builder buy-back, same calculation), no exit cost, no sale tax inputs. Possession delay, builder-stop month, and the rent-after-guarantee factor are `hidden` stress-only fields. Stress rows: late, sells for what you paid, sells 20% below the exit price, rent 30% lower (no guarantee), builder stops month 12 or 36 and rent then halves (guarantee), worst mix. The generic figure list under the inputs is removed for calculators with a result view; the overlay chart sits under the short answer. Plan files: `plan-v1.md` to `plan-v4.md` in the project folder.

## Decisions (owner, 2026-12-11; items above marked superseded)
- Default flat ₹50L base; GST 5% and stamp + registration 7% are separate inputs. Parking, legal, loan fees are inside the price (no extra cost input).
- **Rent guarantee is a checkbox, off by default.** Without it the owner lets the flat after possession at market rent less empty months. With it: guaranteed rent for N years from booking (flat or growing), payout timing, and a "builder stops from month" test; afterwards market rent.
- Pay by loan (80% LTV, 8.75%, 20 y, pre-EMI on the disbursed amount, full EMI after possession), builder instalments (10% at booking then equal), or all cash.
- Exit: sell at the horizon, or builder buy-back (cash held with no return afterwards). Compared on a cashed-out basis after selling cost and loan repayment.
- All amounts in rupees with lakh/crore grouping. New tax regime only.
- Core is pre-tax; tax is an optional layer (`afterTax`), applied by contract to every calculator. The contract was changed in this PR (see `docs/plug-and-play/CONTRACT.md`).
- Loan stays embedded until contract v2 links exist.

## Tax sources and caveats
Planning grade, not tax advice. Rules are in `tax-rules.ts`: s.24(a) 30% standard deduction and s.24(b) interest (pre-possession interest in five equal parts) for let-out property; s.115BAC new regime disallows setting off house-property loss; s.112 long-term gain on property at 12.5% without indexation for sales on or after 23 Jul 2024; 4% cess. Unverified: tax treatment of a builder's assured return (taxed here as other income) and the Income-tax Act 2025 section numbers; confirm with a CA.

## Buyer review (independent, 2026-12-11)
Gaps it found, all addressed in the result view: top verdict tiles, cash timeline strip, stress table, affordability against income, "check before you pay" list, one consistent set of money-in numbers.
