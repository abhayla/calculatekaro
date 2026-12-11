import { describe, expect, it } from "vitest";
import { addMonthsIso, buildStandardResult, cashflowAt, realValueOf, timelinePoint, xirrPct } from "./cashflow-math";
import type { GlobalAssumptions } from "./types";

const G: GlobalAssumptions = { startDate: "2026-01-31", horizonMonths: 12, inflationPct: 6, taxSlabPct: 30 };

describe("addMonthsIso", () => {
  it("clamps month-end days and rolls years", () => {
    expect(addMonthsIso("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonthsIso("2026-01-31", 13)).toBe("2027-02-28");
    expect(addMonthsIso("2026-11-15", 3)).toBe("2027-02-15");
  });
});

describe("xirrPct", () => {
  it("returns 10% for 100 → 110 over one year", () => {
    const r = xirrPct([
      { date: "2026-01-01", amount: -100 },
      { date: "2027-01-01", amount: 110 },
    ]);
    expect(r).toBeCloseTo(10, 1);
  });
  it("returns 0 (never NaN) when there is no sign change", () => {
    expect(xirrPct([{ date: "2026-01-01", amount: -100 }])).toBe(0);
    expect(xirrPct([{ date: "2026-01-01", amount: 100 }, { date: "2027-01-01", amount: 50 }])).toBe(0);
  });
  it("handles a loss as a negative rate", () => {
    expect(xirrPct([{ date: "2026-01-01", amount: -100 }, { date: "2027-01-01", amount: 90 }])).toBeCloseTo(-10, 1);
  });
});

describe("realValueOf", () => {
  it("discounts one year at 6%", () => {
    expect(realValueOf(106, 12, 6)).toBeCloseTo(100, 6);
  });
});

describe("buildStandardResult", () => {
  it("derives summary metrics consistently from cashflows + timeline", () => {
    const r = buildStandardResult({
      calculatorId: "x",
      globals: G,
      cashflows: [cashflowAt(G, 12, 110, "out"), cashflowAt(G, 0, -100, "in")],
      afterTaxCashflows: [cashflowAt(G, 12, 107, "out"), cashflowAt(G, 0, -100, "in")],
      timeline: [timelinePoint(G, 0, 100), timelinePoint(G, 12, 112)],
      liquidityDays: 1,
      risk: "low",
      breakdown: [],
    });
    expect(r.cashflows.map((c) => c.month)).toEqual([0, 12]);
    expect(r.summary).toMatchObject({ totalInvested: 100, moneyReceived: 110, totalGain: 10, finalValue: 112 });
    expect(r.summary.realValue).toBeCloseTo(110 / 1.06, 6);
    expect(r.summary.xirrPct).toBeGreaterThan(9.9);
  });

  it("keeps the core summary pre-tax and derives the optional tax layer from the taxed cashflows", () => {
    const r = buildStandardResult({
      calculatorId: "x",
      globals: G,
      cashflows: [cashflowAt(G, 0, -100, "in"), cashflowAt(G, 12, 110, "out")],
      afterTaxCashflows: [cashflowAt(G, 0, -100, "in"), cashflowAt(G, 12, 107, "out")],
      timeline: [timelinePoint(G, 0, 100), timelinePoint(G, 12, 112)],
      liquidityDays: 1,
      risk: "low",
      breakdown: [],
    });
    expect(r.summary.totalGain).toBe(10);
    expect(r.afterTax.summary.totalGain).toBe(7);
    expect(r.afterTax.summary.moneyReceived).toBe(107);
    expect(r.afterTax.summary.xirrPct).toBeLessThan(r.summary.xirrPct);
    expect(r.afterTax.summary.realValue).toBeCloseTo(107 / 1.06, 6);
  });
});
