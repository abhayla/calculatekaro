import { describe, expect, it } from "vitest";
import { addMonthsIso, buildStandardResult, cashflowAt, realValueOf, settledFlows, timelinePoint, xirrPct } from "./cashflow-math";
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

describe("xirrPct at extreme rates", () => {
  const oneYear = (back: number) => [{ date: "2026-01-01", amount: -100 }, { date: "2027-01-01", amount: back }];

  it("solves a gain above 1,000% a year instead of returning 0", () => {
    expect(xirrPct(oneYear(1200))).toBeCloseTo(1100, 0);
    expect(xirrPct(oneYear(100_000))).toBeCloseTo(99_900, -1);
  });
  it("solves a near-total loss (below -99%) instead of returning 0", () => {
    expect(xirrPct(oneYear(0.5))).toBeCloseTo(-99.5, 3);
    expect(xirrPct(oneYear(0.0001))).toBeCloseTo(-99.9999, 4);
  });
  it("solves a huge gain over several years and a near-total loss over many years", () => {
    const tenYears = [{ date: "2026-01-01", amount: -100 }, { date: "2036-01-01", amount: 1_000_000 }];
    const expected = (Math.pow(10_000, 1 / (3652 / 365)) - 1) * 100;
    expect(xirrPct(tenYears)).toBeCloseTo(expected, 2);
    const longLoss = [{ date: "2026-01-01", amount: -100 }, { date: "2066-01-01", amount: 1 }];
    expect(xirrPct(longLoss)).toBeCloseTo((Math.pow(0.01, 365 / (14610)) - 1) * 100, 2);
  });
  it("the root makes the net present value zero (independent check)", () => {
    const flows = [{ date: "2026-01-01", amount: -100 }, { date: "2026-07-01", amount: 50 }, { date: "2027-01-01", amount: 5000 }];
    const rate = xirrPct(flows) / 100;
    const t = (d: string) => (Date.parse(d) - Date.parse(flows[0].date)) / 86_400_000 / 365;
    const npv = flows.reduce((sum, f) => sum + f.amount / Math.pow(1 + rate, t(f.date)), 0);
    expect(Math.abs(npv)).toBeLessThan(1e-6);
  });
  it("keeps the exact old answer for rates between -99% and 1,000%", () => {
    expect(xirrPct(oneYear(110))).toBeCloseTo(10, 9);
    expect(xirrPct(oneYear(900))).toBeCloseTo(800, 6);
  });
  it("still returns a finite number, never NaN, for absurd inputs", () => {
    for (const back of [1e-12, 1e15]) expect(Number.isFinite(xirrPct(oneYear(back)))).toBe(true);
  });
});

describe("summary return when everything is lost", () => {
  it("shows -100% when money goes out and the exit pays exactly 0 (a total loss, not 0%)", () => {
    const r = buildStandardResult({
      calculatorId: "x", globals: G,
      cashflows: [cashflowAt(G, 0, -1000, "in"), cashflowAt(G, 12, 0, "out", "exit")],
      afterTaxCashflows: [cashflowAt(G, 0, -1000, "in"), cashflowAt(G, 12, 0, "out", "exit")],
      timeline: [timelinePoint(G, 0, 1000), timelinePoint(G, 12, 0)], liquidityDays: 1, risk: "high", breakdown: [],
    });
    expect(r.summary.xirrPct).toBe(-100);
    expect(r.afterTax.summary.xirrPct).toBe(-100);
  });
  it("still gives 0 (not applicable) when money only goes out and there is no exit", () => {
    const r = buildStandardResult({
      calculatorId: "x", globals: G,
      cashflows: [cashflowAt(G, 0, -1000, "pay")], afterTaxCashflows: [cashflowAt(G, 0, -1000, "pay")],
      timeline: [timelinePoint(G, 0, 0)], liquidityDays: 1, risk: "low", breakdown: [],
    });
    expect(r.summary.xirrPct).toBe(0);
  });
});

describe("money still owed at the horizon (a loan closed on the last day)", () => {
  const build = (cashflows: ReturnType<typeof cashflowAt>[]) =>
    buildStandardResult({ calculatorId: "x", globals: G, cashflows, afterTaxCashflows: cashflows, timeline: [timelinePoint(G, 0, 0), timelinePoint(G, 12, -130)], liquidityDays: 1, risk: "low", breakdown: [] });

  it("is not money invested: totalInvested counts only what was paid in, and the balance lowers the gain", () => {
    const r = build([cashflowAt(G, 1, -100, "paid"), cashflowAt(G, 12, -80, "balance closed", "exit")]);
    expect(r.summary.totalInvested).toBe(100);
    expect(r.summary.moneyReceived).toBe(0);
    expect(r.summary.totalGain).toBe(-180);
  });

  it("is netted against an investment cashed out the same day, so a loan plus its investments settle as one lump", () => {
    const r = build([cashflowAt(G, 1, -100, "paid"), cashflowAt(G, 12, 50, "corpus", "exit"), cashflowAt(G, 12, -80, "balance closed", "exit")]);
    expect(r.summary.totalInvested).toBe(100);
    expect(r.summary.moneyReceived).toBe(0);
    expect(r.summary.totalGain).toBe(-130);
    expect(r.summary.xirrPct).toBe(0);
    expect(settledFlows(r.cashflows).filter((c) => c.kind === "exit").map((c) => c.amount)).toEqual([-30]);
  });

  it("an exit that is a plain receipt is unchanged", () => {
    const r = build([cashflowAt(G, 0, -100, "in"), cashflowAt(G, 12, 110, "out", "exit")]);
    expect(r.summary).toMatchObject({ totalInvested: 100, moneyReceived: 110, totalGain: 10 });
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
