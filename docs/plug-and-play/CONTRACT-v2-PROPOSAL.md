# Contract v2 proposal — shared facts, linked outputs, monthly net cashflow

Status: model defaults settled 2026-12-11 (auto-link on add with visible badge + unlink; exit shown separately from monthly net; no baseline in single-calculator mode). Awaiting owner approval of a clickable mock-up before any UI code.
Trigger: owner feedback on the Workspace mock-up. Rules: nothing is asked twice, outputs of one
calculator can feed inputs of another, and every calculator shows monthly out-of-pocket / in-pocket.

## 1. Shared facts (no duplicate fields)

Workspace holds a `facts` map keyed by semantic ids: `taxSlabPct`, `inflationPct`, `startDate`,
`horizonYears` (today's four assumptions) plus investor facts such as `lumpSumAvailable`,
`monthlyBudget`, `loanRatePct`. A schema field opts in with `fact: "<factKey>"`.

- The UI renders each fact ONCE in the Workspace "Your facts" panel; a calculator field bound
  to a fact is not rendered inside the calculator card (shown as a small "uses ₹X from facts" chip).
- Per-instance override stays: chip → "override here", which unbinds that one instance only.
- Registry test: two fields bound to the same fact must share type and unit.

## 2. Linked outputs (calculator → calculator, via the Workspace only)

- Manifest/StandardResult gain `exports`: named numbers with label+unit, e.g. apartment exports
  `totalOutlay`, `cashOutlay`, `monthlyOutOfPocket`; a loan-vs-cash option exports `cashFreed`.
- An input field may declare `accepts: ["cashFreed", ...]` (the export keys it can sensibly take).
- Workspace instance stores `links: { inputKey: { fromInstanceId, exportKey } }`. Resolution runs
  in dependency order with cycle detection; a linked input shows "← Apartment: cash freed ₹X" with
  **Unlink** (then editable). Calculators still never import or know each other.
- Auto-linking: when a calculator is added, inputs whose `accepts` matches an export already in the
  workspace are linked by default (visible badge, one-click unlink). Facts auto-bind; cross-calculator
  links are visible, never silent.

## 3. Monthly net cashflow (derived, no calculator work)

Computed from existing `cashflows` (already monthly, post-tax), so every module gets it free:
`monthly[m] = { outOfPocket: Σ negatives, inPocket: Σ positives, net }`.
- Optional `kind` on a Cashflow (`invest` | `emi` | `rent` | `installment` | `income` | `exit`) lets the
  view group rows and show the horizon-end `exit` separately so the sale/redemption lump does not
  swamp the monthly picture.
- Views: per-instance monthly table + chart, and a **combined** (all instances) net monthly line, plus
  headline tiles: peak monthly out-of-pocket, steady-state monthly net, month net turns positive.

## 4. Single-calculator mode

A Workspace with one calculator must be a complete screen: facts panel, its (non-bound) inputs,
monthly net cashflow and the summary metrics without comparison columns; adding a second calculator
only adds columns. No fields appear that belong to a calculator not in the workspace.

## Settled defaults (changeable later)
1. Auto-link on add (recommended) vs manual "link" action only.
2. Show the horizon-end exit inside monthly net (default: separate).
3. Baseline for single-calculator mode: none (default) vs "same cash left idle at a savings rate".

## Owner decisions log
- 2026-12-11: **New tax regime only** for all calculators (owner expects the old regime to lapse in 1–2 years). Workspace/contract tax inputs assume the new regime; no regime selector. Not yet applied in code. Open impact: the existing Salary & Tax Optimizer (`src/lib/ctc-tax.ts`, `CtcCalculator.tsx`) compares old vs new regime today, so it needs a separate approved change; the new calculators already use a single slab input (`taxSlabPct`) and need no regime logic.

## 5. Series links: fund an alternative from another card's net cashflow (from apartment thread, 2026-12-11)
- Exports may be a **series** (`monthlyNet`: number per month, length horizonMonths+1) as well as a scalar.
- New schema field type `series` (link-only, never typed by the user). FD and SIP declare an optional `funding` series field with `accepts: ["monthlyNet"]`.
- Semantics: each month a negative net of the base card is deposited into the alternative that same month; a positive net is withdrawn from it, capped at the balance (any shortfall is reported in `warnings` and the breakdown). Withdrawals are taxed by the alternative's own rules (FD interest slab; MF LTCG on the redeemed gain).
- No per-pair logic: the Workspace resolves the link and passes the series; FD/SIP only know "a funding series".
- Built 2026-12-11 (engine only, no UI): see CONTRACT.md "Series links".
