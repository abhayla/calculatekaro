import { describe, expect, it } from "vitest";
import salary, { salaryParams } from "./index";
import { takeHome, taxLevers, type SalaryParams } from "./take-home";
import { standardResultViolations } from "../core/contract-check";
import { createOwnPageWorkspace, effectiveGlobals, runWorkspace } from "../core/workspace";
import { listCatalogue } from "../../lib/catalogue";
import type { GlobalAssumptions } from "../core/types";

const globals: GlobalAssumptions = { startDate: "2026-04-01", horizonMonths: 12, inflationPct: 6, taxSlabPct: 30 };
const defaults: SalaryParams = salaryParams({});

/**
 * Reference values are worked by hand from the published rules (new regime, Tax Year 2026-27:
 * slabs 0/5/10/15/20/25/30% in ₹4L steps, ₹75,000 standard deduction, rebate to ₹12L taxable,
 * 4% cess; PF 12% of basic; gratuity 15/26 of a month's basic a year).
 * https://cleartax.in/c/section-115bac-for-new-tax-regime
 */
describe("salary take-home: reference values", () => {
  it("default ₹18L CTC, basic 50%: ₹1,18,136 a month in hand", () => {
    const t = takeHome(defaults);
    expect(t.basic).toBe(900_000);
    expect(t.employerPf).toBeCloseTo(108_000, 6);
    expect(t.gratuity).toBeCloseTo(43_269.23, 2);
    expect(t.grossSalary).toBeCloseTo(1_648_730.77, 2);
    expect(t.tax.taxable).toBeCloseTo(1_573_730.77, 2);
    // 60,000 on the first ₹12L + 15% of 3,73,730.77 = 1,16,059.62; plus 4% cess.
    expect(t.tax.totalTax).toBeCloseTo(120_702.0, 1);
    expect(t.takeHomeYear).toBeCloseTo(1_417_628.77, 1);
    expect(t.takeHomeMonth).toBeCloseTo(118_135.73, 1);
  });

  it("₹12L CTC: no income tax (taxable income within ₹12L), in hand ₹10,24,754 a year", () => {
    const t = takeHome({ ...defaults, ctc: 1_200_000 });
    expect(t.tax.totalTax).toBe(0);
    expect(t.takeHomeYear).toBeCloseTo(1_024_753.85, 1);
  });

  it("PF on the ₹15,000 wage ceiling is ₹21,600 a year each; no PF is zero", () => {
    expect(takeHome({ ...defaults, pfMode: "ceiling" }).employerPf).toBe(21_600);
    expect(takeHome({ ...defaults, pfMode: "ceiling" }).employeePf).toBe(21_600);
    expect(takeHome({ ...defaults, pfMode: "none" }).employerPf).toBe(0);
  });

  it("employer PF and NPS above ₹7.5 lakh a year are taxed as salary", () => {
    const t = takeHome({ ...defaults, ctc: 12_000_000, employerNpsPct: 14 });
    // PF 7.2L + NPS 8.4L = 15.6L, so 8.1L is taxable.
    expect(t.retirementExcess).toBeCloseTo(810_000, 4);
    expect(salary.compute({ ctc: 12_000_000, employerNpsPct: 14 }, globals).warnings.join(" ")).toMatch(/7\.5 lakh/);
  });

  it("flags inputs that do not fit inside the CTC and never returns a negative gross", () => {
    const t = takeHome({ ...defaults, ctc: 300_000, carLeaseMonthly: 50_000 });
    expect(t.overAllocated).toBe(true);
    expect(t.grossSalary).toBe(0);
    expect(salary.compute({ ctc: 300_000, carLeaseMonthly: 50_000 }, globals).warnings.join(" ")).toMatch(/more than the CTC/);
  });

  it("warns when basic pay is under 50% of CTC (Code on Wages)", () => {
    expect(salary.compute({ basicPct: 40 }, globals).warnings.join(" ")).toMatch(/below 50%/);
    expect(salary.compute({}, globals).warnings).toEqual([]);
  });
});

describe("salary take-home: ways to pay less tax", () => {
  it("employer NPS at 14% on the default: saves ₹19,656 of tax, moves ₹1,26,000, in hand falls ₹1,06,344", () => {
    const nps = taxLevers(defaults).find((l) => l.key === "nps")!;
    expect(nps.moved).toBeCloseTo(126_000, 4);
    expect(nps.taxSaved).toBeCloseTo(19_656, 0);
    expect(nps.takeHomeChange).toBeCloseTo(-106_344, 0);
  });

  it("a ₹30,000 a month car lease on the default: tax falls to ₹73,902, a saving of ₹46,800", () => {
    const withCar = takeHome({ ...defaults, carLeaseMonthly: 30_000 });
    expect(withCar.carPerquisite).toBe(60_000);
    expect(withCar.tax.totalTax).toBeCloseTo(73_902, 0);
    expect(taxLevers(defaults).find((l) => l.key === "car")!.taxSaved).toBeCloseTo(46_800, 0);
  });

  it("a lever already in full use is not offered again", () => {
    expect(taxLevers({ ...defaults, employerNpsPct: 14, carLeaseMonthly: 25_000 })).toEqual([]);
  });

  it("no lever ever raises tax, and each one's in-hand change equals tax saved minus money moved", () => {
    for (const ctc of [600_000, 1_300_000, 1_800_000, 4_000_000, 9_000_000]) {
      for (const lever of taxLevers({ ...defaults, ctc })) {
        expect(lever.taxSaved, `${ctc}:${lever.key}`).toBeGreaterThanOrEqual(-1e-6);
        expect(lever.takeHomeChange, `${ctc}:${lever.key}`).toBeCloseTo(lever.taxSaved - lever.moved, 4);
        if (lever.key === "car") expect(lever.moved).toBe(360_000);
      }
    }
  });

  it("inputs that do not fit together never give a negative in-hand figure", () => {
    const t = takeHome({ ...defaults, ctc: 100_000, carLeaseMonthly: 1_000_000 });
    expect(t.overAllocated).toBe(true);
    expect(t.takeHomeYear).toBe(0);
    expect(t.employeePf).toBe(0);
    expect(t.professionalTax).toBe(0);
    for (const ctc of [0, 1_000, 50_000, 100_000, 400_000]) {
      for (const carLeaseMonthly of [0, 5_000, 40_000, 1_000_000]) {
        expect(takeHome({ ...defaults, ctc, carLeaseMonthly }).takeHomeYear, `${ctc}:${carLeaseMonthly}`).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("professional tax deducted is capped at ₹2,500 and returned, so the path lines add up", () => {
    const t = takeHome({ ...defaults, professionalTax: 9_999 });
    expect(t.professionalTax).toBe(2_500);
    expect(t.takeHomeYear).toBeCloseTo(t.grossSalary - t.employeePf - t.professionalTax - t.tax.totalTax, 6);
  });
});

describe("salary take-home: plausibility across salaries (default structure)", () => {
  it("in hand is between 45% (top slab, surcharge and 12% PF both ways) and 95% of CTC, rises with CTC outside the surcharge relief bands, and tax is never negative", () => {
    let previous = 0;
    for (let ctc = 300_000; ctc <= 60_000_000; ctc += 150_000) {
      const t = takeHome({ ...defaults, ctc });
      expect(t.tax.totalTax).toBeGreaterThanOrEqual(0);
      expect(t.takeHomeYear / ctc, String(ctc)).toBeGreaterThan(0.45);
      expect(t.takeHomeYear / ctc, String(ctc)).toBeLessThan(0.95);
      // Just above a surcharge threshold the law taxes the extra income at about 100% (marginal relief, plus cess), so in hand can stall there.
      if (t.tax.surchargeMarginalRelief === 0) expect(t.takeHomeYear, String(ctc)).toBeGreaterThan(previous);
      previous = t.takeHomeYear;
    }
  });
});

describe("salary module: contract and standalone listing", () => {
  it("returns a valid StandardResult: twelve equal in-hand credits on its own page, same before and after tax", () => {
    const ws = createOwnPageWorkspace("salary", new Date("2026-04-01"));
    const g = effectiveGlobals(ws, ws.instances[0]);
    expect(g.horizonMonths).toBe(12);
    const r = runWorkspace(ws)[0].result!;
    expect(standardResultViolations(r)).toEqual([]);
    expect(r.cashflows).toHaveLength(12);
    expect(r.cashflows.every((c) => Math.abs(c.amount - 118_135.73) < 0.01)).toBe(true);
    expect(r.summary.finalValue).toBeCloseTo(1_417_628.77, 1);
    expect(r.afterTax.summary.totalGain).toBeCloseTo(r.summary.totalGain, 6);
    expect(r.breakdown.find((b) => b.key === "takeHomeMonth")!.value).toBeCloseTo(118_135.73, 1);
  });

  it("is listed on the home page but not offered for comparison", () => {
    expect(salary.manifest.standalone).toBe(true);
    expect(listCatalogue().find((e) => e.id === "salary")).toMatchObject({ name: "Salary Take-home", comparable: false });
  });

  it("rejects out-of-range inputs with a clear error", () => {
    expect(() => salary.compute({ employerNpsPct: 20 }, globals)).toThrow(/employerNpsPct/);
    expect(() => salary.compute({ professionalTax: 5_000 }, globals)).toThrow(/professionalTax/);
  });
});
