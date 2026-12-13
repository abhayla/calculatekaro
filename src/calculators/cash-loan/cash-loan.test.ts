import { describe, expect, it } from "vitest";
import cashLoan from "./index";
import { CASH_LOAN_ACTORS, computeCashVsLoan, resolveActor, type AssetClass } from "../../lib/cash-vs-loan";
import type { GlobalAssumptions } from "../core/types";

const globalsFor = (years: number, slab: number): GlobalAssumptions => ({ startDate: "2026-04-01", horizonMonths: years * 12, inflationPct: 6, taxSlabPct: slab });

describe("cash-loan module parity with the original engine (src/lib/cash-vs-loan.ts)", () => {
  const grid: { actor: string; assetClass: AssetClass; years: number; loanAmount: number; loanRatePct: number; expectedReturnPct: number }[] = [];
  for (const actor of CASH_LOAN_ACTORS.map((a) => a.id))
    for (const assetClass of ["equity", "debt", "fd"] as AssetClass[])
      for (const years of [1, 5, 15])
        for (const loanAmount of [0, 500_000, 2_500_000])
          for (const [loanRatePct, expectedReturnPct] of [[9, 10], [0, 0], [12, 4]]) grid.push({ actor, assetClass, years, loanAmount, loanRatePct, expectedReturnPct });

  it(`matches both paths' gross and net corpus on all ${grid.length} grid points`, () => {
    for (const g of grid) {
      const slab = 30;
      const engine = computeCashVsLoan(
        { loanAmount: g.loanAmount, loanRatePct: g.loanRatePct, tenureYears: g.years, expectedReturnPct: g.expectedReturnPct, assetClass: g.assetClass, slabPct: slab },
        resolveActor(g.actor, slab),
      );
      const base = { loanAmount: g.loanAmount, loanRatePct: g.loanRatePct, expectedReturnPct: g.expectedReturnPct, assetClass: g.assetClass, actor: g.actor };
      const cash = cashLoan.compute({ ...base, path: "cash" }, globalsFor(g.years, slab));
      const loan = cashLoan.compute({ ...base, path: "loan" }, globalsFor(g.years, slab));
      const tag = JSON.stringify(g);
      expect(cash.summary.finalValue, tag).toBeCloseTo(engine.corpusCashGross, 4);
      expect(loan.summary.finalValue, tag).toBeCloseTo(engine.corpusLoanGross, 4);
      const net = (r: typeof cash) => r.afterTax.cashflows.filter((c) => c.amount > 0).reduce((s, c) => s + c.amount, 0);
      expect(net(cash), tag).toBeCloseTo(engine.corpusCashNet, 4);
      expect(net(loan), tag).toBeCloseTo(engine.corpusLoanNet, 4);
      expect(net(loan) - net(cash), tag).toBeCloseTo(engine.deltaAfterTax, 4);
    }
  }, 30_000); // 405 grid points: takes ~3s alone but over 5s when the full suite runs in parallel

  it("both paths show the same money going out, so the comparison table is like for like", () => {
    const g = globalsFor(5, 30);
    const cash = cashLoan.compute({ path: "cash" }, g);
    const loan = cashLoan.compute({ path: "loan" }, g);
    const emiTotal = (cash.breakdown.find((b) => b.key === "emi")!.value as number) * 60;
    expect(cash.summary.totalInvested).toBeCloseTo(2_500_000 + emiTotal, 4);
    expect(loan.summary.totalInvested).toBeCloseTo(2_500_000 + emiTotal, 4); // salaried: no refunds
    expect(loan.cashflows.filter((c) => c.label === "EMI paid to the bank")).toHaveLength(60);
    // Same outlay, so the after-tax gain gap is exactly the after-tax corpus gap the verdict reports.
    const netGap = (loan.breakdown.find((b) => b.key === "corpusNet")!.value as number) - (cash.breakdown.find((b) => b.key === "corpusNet")!.value as number);
    expect(loan.afterTax.summary.totalGain - cash.afterTax.summary.totalGain).toBeCloseTo(netGap, 4);
  });

  it("uses the workspace tax slab for slab-based buyers", () => {
    const base = { loanAmount: 2_500_000, loanRatePct: 9, expectedReturnPct: 10, assetClass: "debt", actor: "se", path: "loan" };
    const low = cashLoan.compute(base, globalsFor(5, 5));
    const high = cashLoan.compute(base, globalsFor(5, 30));
    expect(high.afterTax.summary.totalGain).toBeLessThan(low.afterTax.summary.totalGain);
  });

  it("stays plausible on the default path: 5-year equity corpus is a sane multiple of the money invested", () => {
    const r = cashLoan.compute({ path: "loan" }, globalsFor(5, 30));
    const invested = r.breakdown.find((b) => b.key === "contributed")!.value as number;
    expect(r.summary.finalValue / invested).toBeGreaterThan(1.3);
    expect(r.summary.finalValue / invested).toBeLessThan(2.2);
  });
});
