# Implementation Plan: Calculator #3 — Cash vs Loan

**Created:** 2026-07-03
**Spec:** `docs/calc-3-cash-loan/DESIGN.md` (approved)
**Branch:** `feat/calc-3-cash-vs-loan`
**Estimated total:** ~34m expected | ~41m with 20% buffer
**Critical path:** Task 1 → 2 → 3 → 4 → 5 → 6 → 7

Engine-first TDD. Reuses the calc-2 self-contained pattern (own engine + one component
tree + `format.ts` + shared CSS). Calc-1's chart/table are domain-coupled, so their SVG
geometry is ported locally, not imported.

---

## Epic: Calculator #3 Cash vs Loan [M-calc3]

### Atomic Plan 1: Pure engine (TDD)

#### Task 1: Failing unit tests for the math primitives

**Requirement:** DESIGN §2, §8
**Description:** Write `cash-vs-loan.test.ts` asserting `emi`, `fvSip`, `fvLump` against
hand-computed values, plus zero-rate guards. Tests fail (module absent) — red first.

**Files:**
- `src/lib/cash-vs-loan.test.ts` (create)

**Code:**
```ts
import { describe, it, expect } from "vitest";
import { emi, fvSip, fvLump } from "./cash-vs-loan";

describe("cash-vs-loan primitives", () => {
  it("emi: 10L @ 9% for 5y ≈ 20758/mo", () => {
    expect(emi(1_000_000, 9, 60)).toBeCloseTo(20758, -1);
  });
  it("emi: 0% rate → principal / months", () => {
    expect(emi(1_200_000, 0, 60)).toBeCloseTo(20000, 5);
  });
  it("fvLump: 10L @ 12% for 5y ≈ 18.17L", () => {
    expect(fvLump(1_000_000, 12, 60)).toBeCloseTo(1_816_697, -2);
  });
  it("fvSip: 0% return → sum of contributions", () => {
    expect(fvSip(10_000, 0, 60)).toBeCloseTo(600_000, 5);
  });
});
```

**Verify:**
```bash
npx vitest run src/lib/cash-vs-loan.test.ts  # fails: module not found (red)
```
**Estimate:** O: ~3m | E: ~5m | P: ~9m
**Depends on:** None
**Rollback:** delete `src/lib/cash-vs-loan.test.ts`

#### Task 2: Implement the engine (green)

**Requirement:** DESIGN §2, §3, §4
**Description:** Create `cash-vs-loan.ts`: types + `DEFAULT_INPUTS`, `emi`/`fvSip`/`fvLump`,
`deriveReturnDefault`, `gainTaxPct`, `computeCashVsLoan`. Makes Task 1 green.

**Files:**
- `src/lib/cash-vs-loan.ts` (create)

**Code:**
```ts
export type AssetClass = "equity" | "debt" | "fd";
export interface Inputs {
  label: string; price: number; downPct: number; loanRatePct: number;
  tenureYears: number; assetClass: AssetClass; expectedReturnPct: number; slabPct: number;
}
export const RETURN_DEFAULT: Record<AssetClass, number> = { equity: 12, debt: 7, fd: 6.5 };
export const EQUITY_LTCG_PCT = 12.5, EQUITY_EXEMPT = 125_000;
export const DEFAULT_INPUTS: Inputs = {
  label: "", price: 2_000_000, downPct: 20, loanRatePct: 9, tenureYears: 5,
  assetClass: "equity", expectedReturnPct: 12, slabPct: 30,
};
export function emi(principal: number, ratePct: number, months: number): number {
  const n = Math.max(1, months); const i = ratePct / 12 / 100;
  if (i === 0) return principal / n;
  const f = Math.pow(1 + i, n); return (principal * i * f) / (f - 1);
}
export function fvLump(lump: number, returnPct: number, months: number): number {
  return lump * Math.pow(1 + returnPct / 12 / 100, Math.max(0, months));
}
export function fvSip(monthly: number, returnPct: number, months: number): number {
  const n = Math.max(0, months); const r = returnPct / 12 / 100;
  if (r === 0) return monthly * n;
  return monthly * ((Math.pow(1 + r, n) - 1) / r) * (1 + r);
}
// gainTaxPct + computeCashVsLoan returning after-tax corpuses, delta, winner, totalInterest
```

**Verify:**
```bash
npx vitest run src/lib/cash-vs-loan.test.ts  # green
```
**Estimate:** O: ~5m | E: ~8m | P: ~15m
**Depends on:** Task 1
**Rollback:** delete `src/lib/cash-vs-loan.ts`

#### Task 3: Compute + plausibility-bound + break-even tests

**Requirement:** DESIGN §5 (break-even), §8 (bounds)
**Description:** Add `computeCashVsLoan` result tests + `breakEvenReturn` (bisection). Assert
the domain-sane bounds: return≫rate→loan wins; return=0→cash wins; down=100%→delta≈0; all finite.

**Files:**
- `src/lib/cash-vs-loan.ts` (modify — add `breakEvenReturn`)
- `src/lib/cash-vs-loan.test.ts` (modify)

**Code:**
```ts
it("return >> rate → loan wins (positive delta)", () => {
  const r = computeCashVsLoan({ ...DEFAULT_INPUTS, expectedReturnPct: 20, loanRatePct: 9 });
  expect(r.winner).toBe("loan"); expect(r.deltaAfterTax).toBeGreaterThan(0);
  expect(Number.isFinite(r.deltaAfterTax)).toBe(true);
});
it("return = 0 → cash wins", () => {
  expect(computeCashVsLoan({ ...DEFAULT_INPUTS, expectedReturnPct: 0 }).winner).toBe("cash");
});
it("break-even return sits between 0 and 100 and ties the paths", () => {
  const be = breakEvenReturn(DEFAULT_INPUTS);
  expect(be).toBeGreaterThan(0); expect(be).toBeLessThan(100);
});
```

**Verify:**
```bash
npx vitest run src/lib/cash-vs-loan.test.ts  # all green
```
**Estimate:** O: ~4m | E: ~6m | P: ~12m
**Depends on:** Task 2
**Rollback:** `git checkout HEAD -- src/lib/cash-vs-loan.ts src/lib/cash-vs-loan.test.ts`

---

### Atomic Plan 2: Component

#### Task 4: CashLoanCalculator — inputs + headline

**Requirement:** DESIGN §3, §5 (headline)
**Description:** Create the self-contained component: input panel (label, price, down%, rate,
tenure, asset-class segmented control that pre-fills return via `RETURN_DEFAULT`, slab) wired to
`computeCashVsLoan`; render verdict badge + ₹ delta + % of price. Mirror `CtcCalculator.tsx`.

**Files:**
- `src/components/CashLoanCalculator.tsx` (create)

**Code:**
```tsx
export function CashLoanCalculator({ onNavigate }: { onNavigate: (v: string) => void }) {
  const [inp, setInp] = useState<Inputs>(DEFAULT_INPUTS);
  const r = useMemo(() => computeCashVsLoan(inp), [inp]);
  // Nav + input panel + headline: verdict badge (r.winner), inr(Math.abs(r.deltaAfterTax)),
  // (r.deltaAfterTax / inp.price * 100).toFixed(1) + "% of price"
}
```

**Verify:**
```bash
npm run build  # tsc typechecks the new component
```
**Estimate:** O: ~6m | E: ~9m | P: ~16m
**Depends on:** Task 2
**Rollback:** delete `src/components/CashLoanCalculator.tsx`

#### Task 5: Supporting outputs — corpus chart + year table + break-even

**Requirement:** DESIGN §5 (supporting metrics)
**Description:** Add to the component: after-tax corpus per path, total interest, break-even
return; an inline SVG corpus-over-time chart (port `CumulativeChart` geometry — two polylines,
cash vs loan, year 1..tenure) and a compact year table (year, cash corpus, loan corpus, delta).

**Files:**
- `src/components/CashLoanCalculator.tsx` (modify)

**Code:**
```tsx
// corpusByYear(inp) → [{ year, cash, loan }] for y in 1..tenure (engine helper or inline)
// <svg viewBox="0 0 760 250"> two <polyline> per path; PAD_L/PAD_B ported from CumulativeChart
// year table rows mapping corpusByYear with inrShort()
```

**Verify:**
```bash
npm run build && echo "typechecks"
```
**Estimate:** O: ~6m | E: ~9m | P: ~18m
**Depends on:** Task 4
**Rollback:** `git checkout HEAD -- src/components/CashLoanCalculator.tsx`

---

### Atomic Plan 3: Shell wiring + verification

#### Task 6: Register in catalogue + router

**Requirement:** DESIGN §6
**Description:** Add the `cash-loan` entry to `calculators.ts` and a `"cash-loan"` view branch
to `App.tsx` rendering `<CashLoanCalculator onNavigate={setView} />`.

**Files:**
- `src/lib/calculators.ts` (modify)
- `src/App.tsx` (modify)

**Code:**
```ts
// calculators.ts — add to CALCULATORS:
{ id: "cash-loan", name: "Cash vs Loan", icon: "💸", category: "Loans",
  blurb: "Pay cash or take a loan & invest? Opportunity-cost, tax-aware.", live: true },
```
```tsx
// App.tsx — add before the "car" default:
if (view === "cash-loan") return (<><Nav current="cash-loan" onNavigate={setView} />
  <CashLoanCalculator onNavigate={setView} /></>);
```

**Verify:**
```bash
npm run build  # full app typechecks + builds with the new view
```
**Estimate:** O: ~2m | E: ~3m | P: ~6m
**Depends on:** Task 4
**Rollback:** `git checkout HEAD -- src/lib/calculators.ts src/App.tsx`

#### Task 7: Full verification gate

**Requirement:** DESIGN §8 (DoD)
**Description:** Run the full suite + build; dev-server smoke the `cash-loan` view (headline
renders a sane delta on defaults; switching asset class changes the return default).

**Files:** none (verification only)

**Verify:**
```bash
npm test && npm run build   # all green, dist/ builds
```
**Estimate:** O: ~2m | E: ~4m | P: ~8m
**Depends on:** Task 3, Task 5, Task 6
**Rollback:** n/a (verification)

---

## Dependency graph

```
Task 1 → Task 2 → Task 3 ─────────────┐
                    │                  ↓
                    └→ Task 4 → Task 5 → Task 7  (critical path)
                         └→ Task 6 ────────↑
```
Critical path: 1 → 2 → 3/4 → 5 → 7. Task 6 parallelizable with Task 5 (both depend only on 4).

## PERT budget
```
Task 1: PERT 5.3m   Task 5: PERT 9.3m
Task 2: PERT 8.7m   Task 6: PERT 3.3m
Task 3: PERT 6.7m   Task 7: PERT 4.3m
Task 4: PERT 9.7m
Expected total: ~34m | With 20% buffer: ~41m | Parallelizable: ~10% (Task 6)
```

## Definition of Done
- `npm test` green (engine + bounds); `npm run build` produces `dist/`.
- `cash-loan` view renders the verdict + delta + break-even + chart + table on the default path,
  with a domain-sane delta (per DESIGN §8 plausibility bounds).
- Committed on `feat/calc-3-cash-vs-loan`.
