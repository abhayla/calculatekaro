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

    it("first month by hand with GST: interest ₹3,500, GST ₹630, minimum due = both in full + 5% of ₹1L = ₹9,130, leaving ₹95,000", () => {
      const row = buildPayoff(WITH_GST).rows[0];
      expect(row.interest).toBeCloseTo(3_500, 6);
      expect(row.gst).toBeCloseTo(630, 6);
      expect(row.minimumDue).toBeCloseTo(9_130, 6);
      expect(row.payment).toBeCloseTo(9_130, 6);
      expect(row.closing).toBeCloseTo(95_000, 6);
    });

    it("minimum only shrinks the debt by exactly the minimum-due share each month: ₹1L × 0.95^12 after a year", () => {
      const p = buildPayoff(WITH_GST);
      expect(p.rows[11].closing).toBeCloseTo(100_000 * Math.pow(0.95, 12), 4);
    });
  });

  it("pinned default yardstick: minimum only takes 90 months and costs ₹81,576 in interest and GST", () => {
    const min = buildPayoff(WITH_GST);
    expect(min.cleared).toBe(true);
    expect(min.rows).toHaveLength(90);
    expect(Math.round(min.totalInterest + min.totalGst)).toBe(81_576);
    expect(min.totalPaid).toBeCloseTo(100_000 + min.totalInterest + min.totalGst, 4);
    expect(min.rows.at(-1)!.closing).toBe(0);
  });

  it("the debt falls every month whatever the inputs, so figures stay sane (RBI: no negative amortisation)", () => {
    for (const monthlyRatePct of [0, 3.5, 10]) {
      for (const minimumDuePct of [1, 5, 100]) {
        for (const minimumDueFloor of [0, 200]) {
          for (const fixed of [undefined, 0, 4_000]) {
            const p = buildPayoff({ outstanding: 100_000, monthlyRatePct, minimumDuePct, minimumDueFloor, gstOnInterestPct: 18 }, fixed);
            let previous = 100_000;
            for (const row of p.rows) {
              expect(row.closing).toBeLessThan(previous);
              previous = row.closing;
            }
            expect(p.totalPaid).toBeLessThan(100_000 * 30);
          }
        }
      }
    }
  });

  it("a fixed payment below the minimum due pays the minimum due and is counted", () => {
    const p = buildPayoff(WITH_GST, 100);
    expect(p.rows[0].payment).toBeCloseTo(9_130, 6);
    expect(p.rows).toHaveLength(90);
    expect(p.monthsBelowMinimum).toBe(89);
    expect(buildPayoff(WITH_GST, 10_000).monthsBelowMinimum).toBe(0);
  });

  it("the floor finishes a small balance and 100% minimum due clears in one month", () => {
    expect(buildPayoff({ ...NO_GST, outstanding: 1_000 }).rows[0].payment).toBe(200);
    expect(buildPayoff({ ...NO_GST, minimumDuePct: 100 }).rows).toHaveLength(1);
  });

  it("stops at 50 years with the balance left reported, never looping or dropping the debt", () => {
    const p = buildPayoff({ ...WITH_GST, outstanding: 100_000_000, minimumDuePct: 1, monthlyRatePct: 10 });
    expect(p.cleared).toBe(false);
    expect(p.rows).toHaveLength(MAX_PAYOFF_MONTHS);
    expect(p.closing).toBeCloseTo(100_000_000 * Math.pow(0.99, 600), 2);
    expect(p.closing).toBe(p.rows.at(-1)!.closing);
  });

  it("zero rate: the fixed payment just divides the debt; a sub-rupee debt counts as settled", () => {
    const p = buildPayoff({ ...NO_GST, monthlyRatePct: 0 }, 25_000);
    expect(p.rows).toHaveLength(4);
    expect(p.totalInterest).toBe(0);
    expect(buildPayoff({ ...NO_GST, outstanding: 0.004 }).cleared).toBe(true);
  });
});

describe("credit card calculator (default path)", () => {
  it("defaults: ₹1L at 3.5% a month with ₹10,000 a month clears in 14 months including GST, within sane bounds", () => {
    const r = creditCard.compute({}, G);
    expect(item(r, "clearedIn").value).toBe("1 year 2 months");
    const cost = item(r, "interestPaid").value as number;
    expect(Math.round(cost)).toBe(31_664);
    expect(item(r, "totalPaid").value).toBeCloseTo(100_000 + cost, 4);
    const saved = item(r, "interestSaved").value as number;
    expect(saved).toBeCloseTo((item(r, "minimumInterest").value as number) - cost, 4);
    expect(Math.round(saved)).toBe(81_576 - 31_664);
    expect(item(r, "minimumClearedIn").value).toBe("7 years 6 months");
    expect(r.warnings).toEqual([]);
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
    expect(r.warnings.join(" ")).toMatch(/still unpaid after the 2 years.*whole payoff/);
    expect(r.timeline).toHaveLength(25);
    expect(item(r, "clearedIn").value).toBe("7 years 6 months");
    expect(r.breakdown.some((b) => b.key === "interestSaved")).toBe(false);
  });

  it("GST can be switched off, which lowers the cost", () => {
    const on = creditCard.compute({}, G);
    const off = creditCard.compute({ gstOnInterest: false }, G);
    expect(item(off, "clearedIn").value).toBe("1 year 1 month");
    expect(item(off, "interestPaid").value as number).toBeLessThan(item(on, "interestPaid").value as number);
    expect(item(off, "interestPaid").label).toBe("Interest you pay");
  });

  it("fixed plan shorter horizon: the balance left is closed with an exit payment", () => {
    const r = creditCard.compute({}, { ...G, horizonMonths: 6 });
    const exit = r.cashflows.at(-1)!;
    expect(exit.kind).toBe("exit");
    expect(exit.amount).toBeCloseTo(r.timeline[6].value, 6);
    expect(r.cashflows).toHaveLength(7);
  });

  it("warns when the fixed payment is below the minimum due", () => {
    const r = creditCard.compute({ fixedPayment: 100 }, G);
    expect(r.warnings.join(" ")).toMatch(/below the minimum due in 89 months/);
    expect(item(r, "interestSaved").value).toBeCloseTo(0, 6);
  });

  it("a payoff longer than 50 years keeps its debt on the books past the cap", () => {
    const slow = { outstanding: 100_000_000, minimumDuePct: 1, monthlyRatePct: 10, plan: "minimum" };
    const r = creditCard.compute(slow, { ...G, horizonMonths: 720 });
    const left = 100_000_000 * Math.pow(0.99, 600);
    expect(r.timeline[720].value).toBeCloseTo(-left, 2);
    expect(r.cashflows.at(-1)!.kind).toBe("exit");
    expect(r.cashflows.at(-1)!.amount).toBeCloseTo(-left, 2);
    expect(item(r, "clearedIn").value).toBe("More than 50 years");
    expect(r.warnings.join(" ")).toMatch(/still not cleared after 50 years/);
  });

  it("handles nothing owed and rejects an out-of-range rate", () => {
    expect(creditCard.compute({ outstanding: 0 }, G).summary.totalInvested).toBe(0);
    expect(() => creditCard.compute({ monthlyRatePct: 50 }, G)).toThrow(/monthlyRatePct/);
  });
});
