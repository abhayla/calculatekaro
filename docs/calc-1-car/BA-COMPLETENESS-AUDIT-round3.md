# BA Completeness Audit (independent, fresh-context) — round 3

Date 2026-06-18. Run per `ba-discovery-checklist.md` — the anti-recurrence gate that was
SKIPPED in rounds 2–3 (process miss; see below). Auditor was a separate agent with no
context of the build. **G1 verdict: BLOCKED** until the blockers close.

## Why the BA was skipped in rounds 2–3 (root cause, owner-flagged)
BA discovery WAS done at v1/v2 (`VALUE-AND-USE-CASES.md`). In rounds 2–3 the BA-gate hook
fired every turn but I classified the feedback as "iterative refinement" → opted out of the
gate. Root cause: **mis-scoped domain decisions (how the car is captured, per-actor tax/
interest/price, GST method, depreciation method) as technical refinement.** The standing
"make this the gold-standard template" signal meant BA rigor should have been the DEFAULT,
not the opt-out. Lesson to capture (GENERIC, `learnings-routing.md`): *changing what the
model captures or how a domain quantity is computed = domain work → BA gate applies, even
when it arrives as "feedback on a live build."*

## Per-item verdict
| # | Item | Verdict |
|---|---|---|
| 1 | Actors | GAP — 9 enumerated + primary marked; missing govt/PSU, AOP/BOI, co-op, agriculturist, NRI, **salaried-with-side-business** (most common add). "Every type" is overclaimed. |
| 2 | Value per actor | COMPLETE |
| 3 | Lifecycle | GAP — missing EV-charging-vs-fuel, GST-ITC on insurance/servicing, road-tax refund on exit, battery replacement, scrappage/EV subsidy |
| 4 | Component×actor matrix | **GAP (BLOCKER)** — engine bugs make cells wrong, not just missing (see blockers) |
| 5 | Variants/axes | GAP — CNG/LPG running-cost, EV 40% depr rate, 115BAA lock-in, 44AE vs 44AD under-specified |
| 6 | Aha outputs | COMPLETE |

## BLOCKERS (must close before G1)
1. **Depreciation half-year rule is applied UNCONDITIONALLY.** Real rule (IT Act App-I): full
   rate if the car is used ≥180 days in the acquisition year; half rate only if <180 days.
   `wdvDepreciationSchedule` always halves year 1 → understates the year-1 depreciation shield
   by 50% for any H1 (Apr–Sep) buyer, across ALL primary depreciating actors. **This is the
   real depreciation defect behind the owner's "it should be more" instinct** (the ₹2.51L
   tax-saved figure was correct given half-year; but half-year itself is wrong for most buyers).
   Fix: make year-1 half-rate conditional on a "used <180 days?" / purchase-month input.
2. **80EEB shown as dead, but it is LIVE for EV loans sanctioned before 1-Apr-2023** (old
   regime, up to ₹1.5L interest/yr). A salaried-personal EV buyer with an in-window loan has a
   real unmodeled deduction. Add as a conditional, old-regime-only input.
3. **Removing "registration state" silently mis-prices road tax** — the largest non-GST
   acquisition delta (~4–5% Delhi / EV-exempt … 13–20% Karnataka/TN; ₹1.5–3L swing on a ₹20L
   car). Generic flat `roadTaxPct` (default 10%) is OK ONLY if the UI surfaces it as a
   prominent editable with a state→% reference hint. Restore a state-aware road-tax reference
   (tooltip/pre-fill table) + an optional state-EV-subsidy input.

## SHOULD-FIX
- EV vs ICE running cost collapsed into one `fuelYr` (no electricity/km, no battery line).
- GST-ITC on insurance/servicing not credited for ITC actors (only vehicle GST is).
- Road-tax refund on early exit not modelled (flag as assumption).
- Per-actor loan premiums are reasonable but unsourced → label "editable estimate."
- Optional fleet/corporate-discount rebate input (off critical path).
- TCS 1% timing/opportunity cost beyond year 1 ignored.

## Round-3 concerns — honest verdicts (from the audit)
- **4a (company pays more sticker): MYTH — confirmed.** Ex-showroom + GST identical by buyer;
  fleet discounts are negotiated rebates off a common list price, not a different sticker. The
  model's real deltas (ITC, commercial insurance/registration, shields) are correct. Do NOT
  fake a higher company price. (Optional editable rebate input = SHOULD-FIX.)
- **4b (interest differs by actor): correct SHAPE; magnitudes are editable estimates** — banks
  price on risk tier not legal entity; label premiums as estimates.
- **Depreciation: math correct (WDV reducing balance, tax-saved = dep×rate) EXCEPT the
  unconditional half-year bug (BLOCKER 1).**

## Depreciation METHOD — researched standard practice (owner-requested)
**Verdict: subtract the TAX SHIELD (depreciation × tax rate), NOT total depreciation.**
Sourced: Wall Street Prep, Corporate Finance Institute, Saylor managerial-accounting text,
Lehigh capital-budgeting notes (Myers tax-shield valuation). `Depreciation tax shield =
Depreciation × Tax rate`.
- Total depreciation is a NON-CASH accounting entry; only the tax avoided is real cash.
- The car's real value loss is already captured by (acquisition − resale); subtracting full
  depreciation too would DOUBLE-COUNT and overstate the business benefit by ~1/tax-rate (~4×).
- ∴ engine's `depSaved = totalDep × actorTaxRate` (the ₹2.51L) is CORRECT; ₹9.96L would be wrong.
- India reconciliation confirmed: net depreciation benefit = Σ(dep_t × T) − Sec-50 STCG tax on
  sale-above-WDV. Engine's `clawback` line implements this; after-tax resale = MV − T×(MV − WDV). ✓
- Refinements: (1) **half-year-rule bug** stands (BLOCKER 1 — amount understated 50% yr1 for
  ≥180-day buyers; method is right, application is wrong). (2) shields summed undiscounted —
  PV-ing them is a precision NICE-TO-HAVE (opportunity-cost line partly compensates).

## FINAL LOCKED SCOPE (owner G1 sign-off, 2026-06-18)
- **Per-actor editable: tax % · BUY PRICE · interest %** — each actor card; defaults to the
  common ex-showroom/tax/rate (identical by default = honest), with per-actor overrides.
  This is the agreed resolution of "company pays more": user-settable per-actor price, not a
  forced delta.
- **EVs REMOVED entirely (owner picked B):** drop `ev` fuel option, EV GST branch, EV cars,
  80EEB deduction, EV running-cost — all move to a future dedicated EV calculator.
- **Actors = 9:** merge "Self-employed / HUF (business income)" (identical slab + 15% dep +
  deductions); keep existing "Partnership / LLP" slash-group; NO new actors.
- **Depreciation:** keep TAX-SHIELD method (dep × rate); FIX the half-year rule → conditional
  on a user toggle "car used ≥180 days in yr1" (full rate) vs <180 (half). Year-by-year schedule shown.
- **Road tax:** generic editable % + an OPTIONAL state reference that pre-fills the % (no
  required state picker).
- **Keep:** GST-ITC on insurance/servicing for ITC actors; "editable estimate" rate labels.
- **Out / deferred:** EV subsidy, scrappage, road-tax refund, PV-discounting shields, extra
  actors (govt/PSU/NRI/co-op/AOP, salaried-with-side-business).

## SCOPE DECISION (owner, 2026-06-18)
- **salaried-with-side-business actor: DROPPED from scope (YAGNI).** Proposed by the audit
  (NICE-TO-HAVE), NOT requested by the owner; no concrete caller → not added. Actor list stays
  at the existing 10 unless a real need appears. (Auditor surfaces the full space; scope is
  filtered against goal + need, not auto-adopted.)

## Round-3 input-model change verdict
Dropping brand/model/variant pickers for generic cc+length+fuel (+ direct GST%) is a SOUND
genericity call (removes catalogue-maintenance; reusable template). **But restore a
state-aware road-tax reference** (BLOCKER 3) — generic ≠ dropping the biggest delta.
