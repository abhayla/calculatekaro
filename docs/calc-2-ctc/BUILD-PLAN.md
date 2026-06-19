# Build Plan — Calc-2 Salary & Tax Optimizer (G1: H2 single-page progressive)

> **STATUS: SHIPPED 2026-06-19.** All phases done. Engine + UI built (150 tests, tsc clean,
> build green), independent review fixes applied (honest tax-saved vs cheaper baseline; §87A
> marginal relief; employerNps wired; honest lever count), deployed to `/var/www/calculatekaro`
> on the Hostinger VPS (tar-over-ssh), and browser-verified LIVE on https://calculatekaro.in
> through Cloudflare (₹34,944 saved, 1 of 7 levers, New-regime winner). Open (owner-gated):
> wire the dogfood feedback loop (needs a GitHub remote — external publish, owner's call).

G1 design APPROVED 2026-06-19: **H2 — single-page progressive** (mockup
`docs/calc-2-ctc/hybrid-2-progressive.html`). Spec: `VALUE-AND-USE-CASES.md`.
Gating: design was the owner's gate; **build → verify → deploy are autonomous.**

## Phase A — Engine (strict TDD)
- `src/lib/ctc-tax.test.ts` FIRST (cases from validated FY25-26 facts), then `src/lib/ctc-tax.ts`.
- Pure, typed, mirrors `src/lib/car-finance.ts` conventions.
- Functions: `computeTax(taxable, regime)` (FY25-26 slabs both regimes, 87A rebate ₹60k new/
  ₹12,500 old, surcharge tiers, 4% cess, SD ₹75k/₹50k); `decomposeCTC(inputs)` (Basic/HRA/
  special/EPF ee+er/gratuity 4.81%/NPS-er/PT/ESI → take-home); lever rules w/ caps
  (NPS 80CCD(2) 14%×Basic both-regime, car-lease perquisite, HRA, meal ₹26,400, LTA, 80C ₹1.5L,
  80CCD(1B) ₹50k, 80D, §24b ₹2L); `optimize(inputs)` greedy-to-cap → max tax saved + winning
  regime; `detectRebateCliff(income)`; `generateHRMemo(result)`.

## Phase B — UI (H2)
- `CtcCalculator` view: numbered progressive sections (Quick start → Optimal structure →
  Levers & deductions [Optimize|Explore] → Old-vs-New → savings bars → HR memo).
- `App.tsx` → view-registry refactor so `calculators.ts` drives routing; flip the salary calc
  entry `live:true`; Nav/HomeGrid wiring. Reuse car-calc components/styles where possible.

## Phase C — Verify
- `npm test` (full) + `tsc --noEmit`/`npm run build` + independent code review + Playwright visual.

## Phase D — Deploy
- `vps-deploy` to Hostinger; live-URL smoke (200 + content marker); auto-rollback on failure.
