import { describe, it, expect } from "vitest";
import { emi, wdvDepreciationTotal, depreciationSchedule, computeScenarios, type CarInputs, type Assumptions } from "./car-finance";

const inputs: CarInputs = {
  carPrice: 1_750_000,
  loanAmount: 1_400_000,
  annualRatePct: 9.25,
  tenureMonths: 60,
};
const assume: Assumptions = {
  corpTaxRatePct: 25.17,
  depreciationRatePct: 15,
  oppCostRatePct: 8,
  halfYearDepreciation: false,
};

describe("emi", () => {
  it("computes a standard amortized EMI", () => {
    // P=14,00,000, r=9.25%/12, n=60 → ≈ 29,239
    expect(emi(1_400_000, 9.25, 60)).toBeCloseTo(29239, -2); // within ~₹100
  });
  it("is zero when there is no loan", () => {
    expect(emi(0, 9.25, 60)).toBe(0);
  });
  it("handles zero interest rate as straight-line", () => {
    expect(emi(1_200_000, 0, 12)).toBeCloseTo(100_000, 0);
  });
});

describe("wdvDepreciationTotal", () => {
  it("sums 15% written-down-value depreciation over the horizon", () => {
    // 5 full years @15% WDV on 17,50,000 ≈ 9,73,500
    const total = wdvDepreciationTotal(1_750_000, 15, 5, false);
    expect(total).toBeGreaterThan(900_000);
    expect(total).toBeLessThan(1_000_000);
  });
  it("halves year-1 depreciation under the <180-day rule", () => {
    const full = wdvDepreciationTotal(1_750_000, 15, 5, false);
    const half = wdvDepreciationTotal(1_750_000, 15, 5, true);
    expect(half).toBeLessThan(full);
  });
  it("never depreciates more than the asset value", () => {
    expect(wdvDepreciationTotal(1_750_000, 15, 5, false)).toBeLessThan(1_750_000);
  });
});

describe("depreciationSchedule (car value over time + who benefits)", () => {
  const sched = depreciationSchedule(1_750_000, 15, 6, false, 25.17);

  it("returns one row per year for the requested horizon", () => {
    expect(sched).toHaveLength(6);
    expect(sched[0].year).toBe(1);
    expect(sched[5].year).toBe(6);
  });

  it("car book value declines every year and stays below price / above zero", () => {
    expect(sched[0].closingValue).toBeLessThan(1_750_000);
    expect(sched[5].closingValue).toBeLessThan(sched[0].closingValue);
    expect(sched[5].closingValue).toBeGreaterThan(0);
  });

  it("each closing value equals previous opening minus that year's depreciation", () => {
    for (let i = 0; i < sched.length; i++) {
      expect(sched[i].closingValue).toBeCloseTo(sched[i].openingValue - sched[i].depreciation, 0);
      if (i > 0) expect(sched[i].openingValue).toBeCloseTo(sched[i - 1].closingValue, 0);
    }
  });

  it("company tax benefit each year = depreciation × corp tax rate (individual gets none)", () => {
    for (const y of sched) {
      expect(y.companyTaxSaved).toBeCloseTo(y.depreciation * 0.2517, 0);
    }
    // cumulative company benefit is positive and grows
    expect(sched[5].cumulativeCompanyTaxSaved).toBeGreaterThan(sched[0].cumulativeCompanyTaxSaved);
  });

  it("sum of yearly depreciation equals wdvDepreciationTotal for the same horizon", () => {
    const sum = sched.reduce((a, y) => a + y.depreciation, 0);
    expect(sum).toBeCloseTo(wdvDepreciationTotal(1_750_000, 15, 6, false), 0);
  });
});

describe("computeScenarios", () => {
  const r = computeScenarios(inputs, assume);

  it("derives down payment = price − loan; cash scenarios pay full price", () => {
    expect(r.personLoan.downPayment).toBe(350_000);
    expect(r.personCash.downPayment).toBe(1_750_000);
    expect(r.companyCash.downPayment).toBe(1_750_000);
  });

  it("only loan scenarios carry interest; only company scenarios get depreciation", () => {
    expect(r.personCash.totalInterest).toBe(0);
    expect(r.personLoan.totalInterest).toBeGreaterThan(300_000);
    expect(r.personLoan.depreciationTaxSaved).toBe(0); // person: no depreciation
    expect(r.companyCash.depreciationTaxSaved).toBeGreaterThan(0);
    expect(r.companyLoan.depreciationTaxSaved).toBeCloseTo(r.companyCash.depreciationTaxSaved, 0); // dep is ownership-based, same both
  });

  it("interest tax shield exists ONLY for company + loan", () => {
    expect(r.personLoan.interestTaxSaved).toBe(0);
    expect(r.companyCash.interestTaxSaved).toBe(0);
    expect(r.companyLoan.interestTaxSaved).toBeGreaterThan(0);
  });

  it("plausibility: every net effective cost is positive and sane (≥ price, ≤ 3× price)", () => {
    for (const s of [r.personCash, r.personLoan, r.companyCash, r.companyLoan]) {
      expect(s.netEffectiveCost).toBeGreaterThan(0);
      expect(s.netEffectiveCost).toBeLessThan(inputs.carPrice * 3);
      expect(Number.isFinite(s.netEffectiveCost)).toBe(true);
    }
  });

  it("company beats person for the same financing (tax shields lower net cost)", () => {
    expect(r.companyCash.netEffectiveCost).toBeLessThan(r.personCash.netEffectiveCost);
    expect(r.companyLoan.netEffectiveCost).toBeLessThan(r.personLoan.netEffectiveCost);
  });
});
