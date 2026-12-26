import { describe, expect, it } from "vitest";
import homeLoan from "./index";
import { emiFor } from "../core/loan-math";
import { buildSchedule, summarizeLoan, type LoanParams } from "./schedule";
import type { GlobalAssumptions } from "../core/types";

const G20: GlobalAssumptions = { startDate: "2026-04-01", horizonMonths: 240, inflationPct: 6, taxSlabPct: 30 };
const PLAIN: LoanParams = {
  loanAmount: 5_000_000, ratePct: 9, tenureMonths: 240, yearlyPrepayment: 0, mode: "tenure",
  oneTimePrepayment: 0, oneTimePrepaymentMonth: 0, newRatePct: 9, rateChangeAfterMonths: 0,
};
const item = (r: ReturnType<typeof homeLoan.compute>, key: string) => r.breakdown.find((b) => b.key === key)!;

describe("home loan schedule", () => {
  describe("external reference values", () => {
    it("matches emicalculator.net's default example: ₹50L @ 9% for 20y → EMI ₹44,986, total interest ₹57,96,711", () => {
      const s = buildSchedule(PLAIN);
      expect(Math.round(s.firstEmi)).toBe(44_986);
      expect(Math.abs(s.totalInterest - 5_796_711)).toBeLessThan(5);
      expect(s.rows).toHaveLength(240);
      expect(s.rows.at(-1)!.closing).toBe(0);
    });

    it("matches the standard bank formula P·r·(1+r)^n/((1+r)^n−1): ₹50L @ 8.5% for 20y → ₹43,391; ₹10L @ 10% for 10y → ₹13,215", () => {
      expect(Math.round(emiFor(5_000_000, 8.5, 240))).toBe(43_391);
      expect(Math.round(emiFor(1_000_000, 10, 120))).toBe(13_215);
    });
  });

  it("splits every EMI into interest on the opening balance plus principal", () => {
    const s = buildSchedule(PLAIN);
    expect(s.rows[0].interest).toBeCloseTo(5_000_000 * 0.09 / 12, 6);
    expect(s.rows[0].principal).toBeCloseTo(s.firstEmi - 37_500, 6);
    const principalPaid = s.rows.reduce((t, r) => t + r.principal + r.prepayment, 0);
    expect(principalPaid).toBeCloseTo(5_000_000, 2);
  });

  it("a zero-rate loan is repaid in equal parts with no interest", () => {
    const s = buildSchedule({ ...PLAIN, ratePct: 0, newRatePct: 0, tenureMonths: 100 });
    expect(s.firstEmi).toBeCloseTo(50_000, 6);
    expect(s.totalInterest).toBe(0);
    expect(s.rows).toHaveLength(100);
  });

  it("tenure mode: yearly prepayment keeps the EMI, ends the loan sooner and saves interest", () => {
    const base = buildSchedule(PLAIN);
    const s = buildSchedule({ ...PLAIN, yearlyPrepayment: 100_000 });
    expect(s.rows.length).toBeLessThan(base.rows.length);
    expect(s.totalInterest).toBeLessThan(base.totalInterest);
    expect(s.rows[12].emi).toBeCloseTo(s.firstEmi, 6);
    expect(s.rows[11].prepayment).toBe(100_000);
    expect(s.totalPrepaid).toBe(100_000 * Math.floor((s.rows.length - 1) / 12) + s.rows.at(-1)!.prepayment);
    // Balance after a prepayment is exactly the opening balance less principal less the prepayment.
    expect(s.rows[11].closing).toBeCloseTo(s.rows[10].closing - s.rows[11].principal - 100_000, 6);
  });

  it("emi mode: yearly prepayment keeps the end date and lowers the EMI", () => {
    const s = buildSchedule({ ...PLAIN, yearlyPrepayment: 100_000, mode: "emi" });
    expect(s.rows).toHaveLength(240);
    expect(s.rows[12].emi).toBeLessThan(s.firstEmi);
    expect(s.rows[12].emi).toBeCloseTo(emiFor(s.rows[11].closing, 9, 228), 6);
    expect(s.lastEmi).toBeLessThan(s.rows[12].emi);
  });

  it("never prepays more than the balance and stops when the loan is cleared", () => {
    const s = buildSchedule({ ...PLAIN, loanAmount: 500_000, tenureMonths: 60, yearlyPrepayment: 400_000 });
    expect(s.rows.at(-1)!.closing).toBe(0);
    expect(s.rows.every((r) => r.closing >= 0 && r.prepayment >= 0)).toBe(true);
    expect(s.totalPrepaid + s.rows.reduce((t, r) => t + r.principal, 0)).toBeCloseTo(500_000, 2);
  });

  it("a one-time prepayment lands in its month only", () => {
    const s = buildSchedule({ ...PLAIN, oneTimePrepayment: 500_000, oneTimePrepaymentMonth: 36 });
    expect(s.rows[35].prepayment).toBe(500_000);
    expect(s.totalPrepaid).toBe(500_000);
  });

  it("rate rise in tenure mode keeps the EMI and stretches the loan", () => {
    const s = buildSchedule({ ...PLAIN, ratePct: 8, newRatePct: 9, rateChangeAfterMonths: 24 });
    expect(s.rows[23].ratePct).toBe(8);
    expect(s.rows[24].ratePct).toBe(9);
    expect(s.rows[24].emi).toBeCloseTo(s.firstEmi, 6);
    expect(s.rows.length).toBeGreaterThan(240);
    expect(s.raisedEmi).toBeUndefined();
    expect(s.rows).toHaveLength(285); // hand check: balance ₹47.80L after 24 EMIs; ₹41,822 at 9% clears it in 261 more months
  });

  it("rate rise in emi mode recalculates the EMI over the remaining months", () => {
    const s = buildSchedule({ ...PLAIN, ratePct: 8, newRatePct: 9, rateChangeAfterMonths: 24, mode: "emi" });
    expect(s.rows).toHaveLength(240);
    expect(s.rows[24].emi).toBeCloseTo(emiFor(s.rows[23].closing, 9, 216), 6);
  });

  it("raises the EMI when the old one could never repay the loan after a big rate rise", () => {
    const s = buildSchedule({ ...PLAIN, ratePct: 7, newRatePct: 14, rateChangeAfterMonths: 12, tenureMonths: 360 });
    expect(s.raisedEmi).toBeGreaterThan(s.firstEmi);
    expect(s.rows).toHaveLength(480); // raised only as far as needed to finish at the 40-year cap
    expect(s.rows.at(-1)!.closing).toBe(0);
  });
});

describe("prepaying never shows a loss (yardstick differs only by the prepayments)", () => {
  it("interest saved ≥ 0 and the loan never runs longer, across rate rises around the 40-year cap", () => {
    for (const mode of ["tenure", "emi"] as const) {
      for (let newRatePct = 8.75; newRatePct <= 14; newRatePct += 0.05) {
        for (const yearlyPrepayment of [10_000, 50_000, 100_000, 500_000]) {
          const s = summarizeLoan({ ...PLAIN, ratePct: 8.75, newRatePct, rateChangeAfterMonths: 12, yearlyPrepayment, mode });
          expect(s.interestSaved, `${mode} ${newRatePct} ${yearlyPrepayment}`).toBeGreaterThanOrEqual(0);
          expect(s.monthsSaved).toBeGreaterThanOrEqual(0);
          expect(s.plan.rows.at(-1)!.closing).toBe(0);
        }
      }
    }
  });

  it("ignores a one-time prepayment or rate change dated after the loan is over", () => {
    const s = summarizeLoan({ ...PLAIN, tenureMonths: 60, oneTimePrepayment: 100_000, oneTimePrepaymentMonth: 120, newRatePct: 12, rateChangeAfterMonths: 120 });
    expect(s.plan.totalPrepaid).toBe(0);
    expect(s.interestSaved).toBe(0);
    expect(s.plan.rows).toHaveLength(60);
  });

  it("clears exactly on time at extreme sizes (no float-residue month)", () => {
    const s = buildSchedule({ ...PLAIN, loanAmount: 1_000_000_000, ratePct: 0.01, newRatePct: 0.01 });
    expect(s.rows).toHaveLength(240);
    expect(s.rows.at(-1)!.closing).toBe(0);
    const capped = buildSchedule({ ...PLAIN, loanAmount: 1_000_000_000, ratePct: 30, newRatePct: 30, tenureMonths: 480 });
    expect(capped.rows).toHaveLength(480);
    expect(capped.rows.at(-1)!.closing).toBe(0);
  });
});

describe("home loan calculator (default path)", () => {
  it("defaults: ₹50L @ 8.75% for 20y → EMI ₹44,186, and ₹1L a year extra saves time and interest within sane bounds", () => {
    const r = homeLoan.compute({}, G20);
    expect(Math.round(item(r, "emi").value as number)).toBe(44_186);
    const without = item(r, "interestWithout").value as number;
    const withPre = item(r, "interestWith").value as number;
    const saved = item(r, "interestSaved").value as number;
    expect(Math.abs(without - ((item(r, "emi").value as number) * 240 - 5_000_000))).toBeLessThan(200);
    expect(saved).toBeCloseTo(without - withPre, 4);
    // Plausibility: prepaying ₹1L a year on ₹50L saves a meaningful part of the interest, never all of it.
    expect(saved).toBeGreaterThan(1_000_000);
    expect(saved).toBeLessThan(without * 0.5);
    expect(item(r, "loanEnds").value).toBe("13 years 11 months (6 years 1 month early)");
    expect(r.breakdown.some((b) => b.key === "outstandingAtHorizon")).toBe(false);
  });

  it("is a liability: only money out, a negative timeline that rises to zero, and total paid = principal + interest", () => {
    const r = homeLoan.compute({ yearlyPrepayment: 0 }, G20);
    expect(r.cashflows.every((c) => c.amount < 0)).toBe(true);
    expect(r.timeline[0].value).toBe(-5_000_000);
    expect(r.timeline[240].value).toBe(0);
    expect(r.timeline[120].value).toBeLessThan(0);
    expect(r.timeline[120].value).toBeGreaterThan(r.timeline[60].value);
    expect(r.summary.totalInvested).toBeCloseTo(5_000_000 + (item(r, "totalInterest").value as number), 2);
    expect(r.summary.moneyReceived).toBe(0);
    expect(r.breakdown.some((b) => /prepa/i.test(b.label))).toBe(false);
  });

  it("closes the balance at a shorter horizon so cards settle on the same date", () => {
    const r = homeLoan.compute({ yearlyPrepayment: 0 }, { ...G20, horizonMonths: 120 });
    const exit = r.cashflows.at(-1)!;
    expect(exit.kind).toBe("exit");
    expect(exit.amount).toBeCloseTo(r.timeline[120].value, 6);
    expect(item(r, "outstandingAtHorizon").value).toBeCloseTo(-exit.amount, 6);
    expect(r.warnings.join(" ")).toMatch(/longer than the 10 years compared here/);
    // Paid in by the horizon = the 120 EMIs; the balance still owed is not money paid in, but it lowers the gain.
    const paid10y = buildSchedule({ ...PLAIN, ratePct: 8.75, newRatePct: 8.75 }).rows.slice(0, 120).reduce((t, x) => t + x.emi, 0);
    expect(r.summary.totalInvested).toBeCloseTo(paid10y, 2);
    expect(r.summary.totalGain).toBeCloseTo(-(paid10y - exit.amount), 2);
  });

  it("has no tax effect under the new regime: the after-tax layer equals the core", () => {
    const r = homeLoan.compute({}, G20);
    expect(r.afterTax.summary.totalGain).toBeCloseTo(r.summary.totalGain, 6);
  });

  it("a loan that ends before the horizon leaves a zero tail and no exit payment", () => {
    const r = homeLoan.compute({}, { ...G20, horizonMonths: 300 });
    expect(r.timeline[167].value).toBe(0);
    expect(r.timeline[300].value).toBe(0);
    expect(r.cashflows.some((c) => c.kind === "exit")).toBe(false);
    expect(r.cashflows.at(-1)!.month).toBe(167);
  });

  it("handles a zero loan and rejects an out-of-range rate", () => {
    const r = homeLoan.compute({ loanAmount: 0 }, G20);
    expect(r.summary.totalInvested).toBe(0);
    expect(() => homeLoan.compute({ ratePct: 99 }, G20)).toThrow(/ratePct/);
  });
});
