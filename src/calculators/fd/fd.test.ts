import { describe, expect, it } from "vitest";
import fd from "./index";
import type { GlobalAssumptions } from "../core/types";

const G10: GlobalAssumptions = { startDate: "2026-04-01", horizonMonths: 120, inflationPct: 6, taxSlabPct: 30 };

describe("FD calculator", () => {
  it("matches the bank formula: ₹10L @ 7.1% quarterly for 10y matures at P(1+r/4)^40", () => {
    const r = fd.compute({}, { ...G10, taxSlabPct: 0 });
    const expected = 1_000_000 * Math.pow(1 + 0.071 / 4, 40);
    expect(expected).toBeGreaterThan(2_020_000);
    expect(expected).toBeLessThan(2_030_000);
    expect(r.summary.moneyReceived).toBeCloseTo(expected, 4);
    expect(r.summary.finalValue).toBeCloseTo(expected, 4);
    expect(r.summary.xirrPct).toBeGreaterThan(7.1);
    expect(r.summary.xirrPct).toBeLessThan(7.4);
  });

  it("taxes interest at the slab, so after-tax gain = pre-tax interest × (1 − slab)", () => {
    const r = fd.compute({}, G10);
    const interest = 1_000_000 * Math.pow(1 + 0.071 / 4, 40) - 1_000_000;
    expect(r.summary.totalGain).toBeCloseTo(interest, 4); // core is pre-tax
    expect(r.afterTax.summary.totalGain).toBeCloseTo(interest * 0.7, 4);
    const tax = r.breakdown.find((b) => b.key === "incomeTax")!;
    expect(tax.value).toBeCloseTo(interest * 0.3, 4);
  });

  it("monthly payout pays P·r/12 every month and returns principal at the end", () => {
    const r = fd.compute({ payout: "monthly" }, { ...G10, taxSlabPct: 0 });
    const monthly = (1_000_000 * 0.071) / 12;
    const interestFlows = r.cashflows.filter((c) => c.label.startsWith("Monthly interest"));
    expect(interestFlows).toHaveLength(120);
    expect(interestFlows[0].amount).toBeCloseTo(monthly, 6);
    expect(r.cashflows.at(-1)!.amount).toBeCloseTo(1_000_000, 6);
    expect(r.summary.totalGain).toBeCloseTo(monthly * 120, 4);
  });

  it("monthly compounding beats quarterly", () => {
    const m = fd.compute({ compounding: "monthly" }, G10).summary.moneyReceived;
    const q = fd.compute({ compounding: "quarterly" }, G10).summary.moneyReceived;
    expect(m).toBeGreaterThan(q);
  });

  it("warns and holds cash when the FD matures before the horizon", () => {
    const r = fd.compute({ tenureYears: 5 }, G10);
    expect(r.warnings.join(" ")).toMatch(/matures at month 60/);
    expect(r.timeline[120].value).toBeCloseTo(r.timeline[60].value, 6);
    expect(r.cashflows.at(-1)!.month).toBe(60);
  });

  it("warns and values at accrued when tenure exceeds the horizon", () => {
    const r = fd.compute({ tenureYears: 20 }, G10);
    expect(r.warnings.join(" ")).toMatch(/longer than the horizon/);
    expect(r.cashflows.at(-1)!.month).toBe(120);
  });

  it("rejects an invalid rate", () => {
    expect(() => fd.compute({ ratePct: 99 }, G10)).toThrow(/ratePct/);
  });

  describe("external reference values", () => {
    it("matches a published bank-style calculator: ₹10L @ 7.1% quarterly, 5y → ₹14,21,747 (fincalculator.in, formula P(1+r/4)^4n, pre-tax)", () => {
      const r = fd.compute({ tenureYears: 5 }, { ...G10, horizonMonths: 60, taxSlabPct: 0 });
      expect(Math.abs(r.summary.moneyReceived - 1_421_747)).toBeLessThan(1);
    });

    it("10y value ₹20,21,364 follows from the same published convention", () => {
      const r = fd.compute({}, { ...G10, taxSlabPct: 0 });
      expect(Math.abs(r.summary.moneyReceived - 2_021_364)).toBeLessThan(1);
    });
  });

  it("applies TDS only above the FY 2025-26 ₹50,000/yr threshold (Budget 2025)", () => {
    const small = fd.compute({ principal: 100_000 }, G10).breakdown.find((b) => b.key === "tdsDeducted")!;
    expect(small.value).toBe(0);
    const big = fd.compute({}, G10);
    const interest = 1_000_000 * Math.pow(1 + 0.071 / 4, 40) - 1_000_000;
    expect(big.breakdown.find((b) => b.key === "tdsDeducted")!.value).toBeCloseTo(interest * 0.1, 4);
    const edge = fd.compute({ principal: 650_000, ratePct: 7.1, tenureYears: 1 }, { ...G10, horizonMonths: 12 });
    expect(edge.breakdown.find((b) => b.key === "tdsDeducted")!.value).toBe(0);
  });

  it("funded mode with one month-0 deposit reproduces the plain cumulative FD (same compounding maths)", () => {
    const funding = Array.from({ length: 121 }, (_, m) => (m === 0 ? -1_000_000 : 0));
    const funded = fd.compute({ funding }, G10);
    const plain = fd.compute({}, G10);
    expect(funded.summary.finalValue).toBeCloseTo(plain.summary.finalValue, 2);
    expect(funded.summary.xirrPct).toBeCloseTo(plain.summary.xirrPct, 2);
  });
});
