import { describe, expect, it } from "vitest";
import creditCard from "./index";
import { MAX_PAYOFF_MONTHS, buildPayoff, yearlyRates, type CardParams } from "./payoff";
import type { GlobalAssumptions } from "../core/types";

const G: GlobalAssumptions = { startDate: "2026-04-01", horizonMonths: 120, inflationPct: 6, taxSlabPct: 30 };
const NO_GST: CardParams = { outstanding: 100_000, monthlyRatePct: 3.5, minimumDuePct: 5, minimumDueFloor: 200, gstOnInterestPct: 0 };
const WITH_GST: CardParams = { ...NO_GST, gstOnInterestPct: 18 };
const item = (r: ReturnType<typeof creditCard.compute>, key: string) => r.breakdown.find((b) => b.key === key)!;

describe("credit card payoff", () => {
  describe("reference values", () => {
    it("3.5% a month is 42% a year nominal and 51.1% effective: (1.035)^12 − 1", () => {
      const r = yearlyRates(3.5);
      expect(r.nominalPct).toBeCloseTo(42, 10);
      expect(r.effectivePct).toBeCloseTo(51.107, 2);
    });

    it("fixed payment matches the annuity formula n = −ln(1 − B·r/P) / ln(1+r): ₹1L at 3.5% with ₹10,000 a month → 13 months", () => {
      const closedForm = -Math.log(1 - (100_000 * 0.035) / 10_000) / Math.log(1.035);
      expect(Math.ceil(closedForm)).toBe(13);
      const p = buildPayoff(NO_GST, 10_000);
      expect(p.rows).toHaveLength(13);
      // Interest = everything paid minus the debt; 12 full payments plus a smaller last one.
      expect(p.totalInterest).toBeCloseTo(p.totalPaid - 100_000, 6);
      expect(p.totalPaid).toBeGreaterThan(120_000);
      expect(p.totalPaid).toBeLessThan(130_000);
    });

    it("first month by hand with GST: interest ₹3,500, GST ₹630, minimum due 5% of ₹1,04,130 = ₹5,206.50", () => {
      const row = buildPayoff(WITH_GST).rows[0];
      expect(row.interest).toBeCloseTo(3_500, 6);
      expect(row.gst).toBeCloseTo(630, 6);
      expect(row.payment).toBeCloseTo(5_206.5, 6);
      expect(row.closing).toBeCloseTo(98_923.5, 6);
    });
  });

  it("minimum only takes far longer and costs far more than a fixed payment", () => {
    const min = buildPayoff(WITH_GST);
    const fixed = buildPayoff(WITH_GST, 10_000);
    expect(min.cleared).toBe(true);
    expect(min.rows.length).toBeGreaterThan(fixed.rows.length * 5);
    expect(min.totalInterest + min.totalGst).toBeGreaterThan((fixed.totalInterest + fixed.totalGst) * 3);
    expect(min.rows.at(-1)!.closing).toBe(0);
  });

  it("never pays less than the minimum due, and the floor finishes the tail", () => {
    const p = buildPayoff(NO_GST, 100);
    expect(p.rows[0].payment).toBeCloseTo(103_500 * 0.05, 6);
    const tail = buildPayoff({ ...NO_GST, outstanding: 1_000 });
    expect(tail.rows[0].payment).toBe(200);
  });

  it("flags a debt that never clears instead of looping", () => {
    const p = buildPayoff({ ...NO_GST, minimumDuePct: 1, minimumDueFloor: 0, monthlyRatePct: 5 });
    expect(p.cleared).toBe(false);
    expect(p.rows).toHaveLength(MAX_PAYOFF_MONTHS);
    expect(Number.isFinite(p.rows.at(-1)!.closing)).toBe(true);
  });

  it("zero rate: the fixed payment just divides the debt", () => {
    const p = buildPayoff({ ...NO_GST, monthlyRatePct: 0 }, 25_000);
    expect(p.rows).toHaveLength(4);
    expect(p.totalInterest).toBe(0);
  });
});

describe("credit card calculator (default path)", () => {
  it("defaults: ₹1L at 3.5% a month with ₹10,000 a month clears in 14 months including GST, within sane bounds", () => {
    const r = creditCard.compute({}, G);
    expect(item(r, "clearedIn").value).toBe("1 year 2 months");
    const cost = item(r, "interestPaid").value as number;
    expect(cost).toBeGreaterThan(20_000);
    expect(cost).toBeLessThan(40_000);
    expect(item(r, "totalPaid").value).toBeCloseTo(100_000 + cost, 4);
    const saved = item(r, "interestSaved").value as number;
    expect(saved).toBeCloseTo((item(r, "minimumInterest").value as number) - cost, 4);
    expect(saved).toBeGreaterThan(0);
    expect(item(r, "yearlyRate").value).toBe("42.0% (51.1% effective)");
  });

  it("is a liability: only money out and a negative timeline that reaches zero", () => {
    const r = creditCard.compute({}, G);
    expect(r.cashflows.every((c) => c.amount < 0)).toBe(true);
    expect(r.timeline[0].value).toBe(-100_000);
    expect(r.timeline[14].value).toBe(0);
    expect(r.timeline[13].value).toBeLessThan(0);
    expect(r.summary.totalInvested).toBeCloseTo(item(r, "totalPaid").value as number, 4);
  });

  it("minimum plan beyond the horizon is closed at the horizon with a warning", () => {
    const r = creditCard.compute({ plan: "minimum" }, { ...G, horizonMonths: 24 });
    const exit = r.cashflows.at(-1)!;
    expect(exit.kind).toBe("exit");
    expect(-exit.amount).toBeCloseTo(item(r, "outstandingAtHorizon").value as number, 6);
    expect(r.warnings.join(" ")).toMatch(/still unpaid after the 2 years/);
    expect(r.breakdown.some((b) => b.key === "interestSaved")).toBe(false);
  });

  it("GST can be switched off, which lowers the cost", () => {
    const on = creditCard.compute({}, G);
    const off = creditCard.compute({ gstOnInterest: false }, G);
    expect(item(off, "clearedIn").value).toBe("1 year 1 month");
    expect(item(off, "interestPaid").value as number).toBeLessThan(item(on, "interestPaid").value as number);
    expect(item(off, "interestPaid").label).toBe("Interest you pay");
  });

  it("handles nothing owed and rejects an out-of-range rate", () => {
    expect(creditCard.compute({ outstanding: 0 }, G).summary.totalInvested).toBe(0);
    expect(() => creditCard.compute({ monthlyRatePct: 50 }, G)).toThrow(/monthlyRatePct/);
  });
});
