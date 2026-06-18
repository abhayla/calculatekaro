# Calculator v2 — Build Summary (for review)

> **SUPERSEDED (2026-06-18):** v2 was deployed to production (`calculatekaro.in`,
> Hostinger VPS + nginx + Let's Encrypt + Cloudflare) — the "G3 blocked" note below is
> historical. Round-2 feedback then reworked the app; see `ROUND2-BUILD-SUMMARY.md` and
> `DESIGN-DECISIONS-round2.md` for current status.

**Status (historical): built, tested, reviewed, merged to `master`.** Awaiting **G2**
acceptance; **G3** production deploy was blocked on VPS credentials at the time of writing.

## How to run / review
```bash
cd D:/Abhay/VibeCoding/calculator
npm install        # if needed
npm run dev        # open the printed localhost URL
npm test           # 29 tests
npm run build      # tsc --noEmit && vite build (clean)
```
Visual reference: `docs/calc-1-car/built-v2-final-desktop.png` (built app) and the
G1-approved spec `docs/calc-1-car/mockup-v2.html`.

## What v2 is
A checkbox-driven **net-after-tax Total-Cost-of-Ownership** comparator (India FY25-26).
Tick any subset of **scenarios** (actor × mode) → live ranking, KPIs, scenario cards,
cumulative-cost-vs-years chart, and a full TCO breakdown. Defaults show the asymmetry:
employer/CTC car **₹51,840** (perquisite only) … hire/transport **₹20.05L** (recovers
GST + 30% depreciation) … company-loan **₹25.58L** … salaried-cash **₹36.61L** (the ₹8L
embedded GST is pure dead cost).

## Model (engine: `src/lib/car-finance.ts`)
- **10 actors:** salaried-personal, employer/CTC car, self-employed/proprietor,
  partnership/LLP, company (Pvt Ltd), HUF, hire/transport, owner-driver (44AE),
  trust/NGO, car dealer.
- **Modes:** loan / cash / lease / presumptive (44AD) / employer-provided / stock.
- **Net TCO** = acquisition (ex-showroom **GST-inclusive** + road tax) + TCS 1% (Sec
  206C, credited back) + loan interest + running costs (fuel, escalating maintenance,
  declining insurance, tolls) + Sec 50 resale clawback + opportunity cost
  − depreciation/interest/opex tax shields − GST input credit − resale.
- Per-actor truth: GST ITC only for hire/transport + dealer; depreciation 15/30/40%
  with the half-year-year-1 rule; interest/opex deductible × business-use %; effective
  interest = nominal × (1 − tax rate); CTC = perquisite tax only.

## Quality trail
- **29 tests** (23 engine + 6 UI), `tsc`+`vite build` clean, rendered output matches the
  approved mockup, zero console errors.
- **Independent code review** (separate agent) returned FIX-FIRST; all findings fixed
  test-first: zero-tenure → ₹NaN (floored), loan>price → phantom negative opportunity
  cost (clamped), year-label vs computed-horizon mismatch (floored), dead code removed,
  title corrected, TCS-for-exempt-trust simplification documented.

## Known simplifications (flagged in-app + here)
Planning-grade figures. Scoped OUT (documented, not built): govt/PSU, co-operative,
AOP/BOI, NRI actors; regime-toggle gating of which shields apply; EV-charging split;
monthly-cash-flow KPI; per-state road-tax presets (road-tax % is an input). New Income
Tax Act 2025 renumbering and draft-2026 perquisite hike noted in `VALUE-AND-USE-CASES.md`.

## What's next (needs you)
1. **G2** — review the running app; accept or request tweaks.
2. **G3 / deploy** — provide Hostinger VPS access (or approve a deploy target) and I'll
   ship it (static build → nginx, per `DEPLOY.md`).
3. **Dogfood feedback loop** — the repo has no GitHub remote / `repos.yml` enrollment, so
   patterns/telemetry don't yet flow back to the hub (the `/bootstrap-dogfood-project`
   gate blocks 3/5 preconditions). Wire this when you want the loop closed.
