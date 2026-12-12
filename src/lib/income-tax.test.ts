import { describe, it, expect } from "vitest";
import { incomeTax, slabBreakdown } from "./income-tax";

// ----------------------------------------------------------------------------
// incomeTax: NEW regime slabs (Tax Year 2026-27): 0/5/10/15/20/25/30% at 4/8/12/16/20/24L
// ----------------------------------------------------------------------------
describe("incomeTax: new regime slabs (Tax Year 2026-27)", () => {
  // Slab-only tax (before rebate/cess) on TAXABLE income.
  const slab = (taxable: number) =>
    incomeTax(taxable).baseTax;

  it("zero tax up to the first slab (₹4L)", () => {
    expect(slab(400_000)).toBe(0);
  });
  it("5% on the ₹4–8L slab → ₹20,000 at ₹8L taxable", () => {
    // 4L @ 0 + 4L @ 5% = 20,000
    expect(slab(800_000)).toBeCloseTo(20_000, 0);
  });
  it("10% on the ₹8–12L slab → ₹60,000 at ₹12L taxable", () => {
    // 20,000 + 4L @ 10% = 60,000
    expect(slab(1_200_000)).toBeCloseTo(60_000, 0);
  });
  it("15% on the ₹12–16L slab → ₹1,20,000 at ₹16L taxable", () => {
    // 60,000 + 4L @ 15% = 1,20,000
    expect(slab(1_600_000)).toBeCloseTo(120_000, 0);
  });
  it("20% on the ₹16–20L slab → ₹2,00,000 at ₹20L taxable", () => {
    // 1,20,000 + 4L @ 20% = 2,00,000
    expect(slab(2_000_000)).toBeCloseTo(200_000, 0);
  });
  it("25% on the ₹20–24L slab → ₹3,00,000 at ₹24L taxable", () => {
    // 2,00,000 + 4L @ 25% = 3,00,000
    expect(slab(2_400_000)).toBeCloseTo(300_000, 0);
  });
  it("30% above ₹24L → adds 30% of the excess", () => {
    // 3,00,000 + 1L @ 30% = 3,30,000 at ₹25L
    expect(slab(2_500_000)).toBeCloseTo(330_000, 0);
  });
});

// ----------------------------------------------------------------------------
// incomeTax: NEW regime 87A rebate (₹60,000 → zero tax to ₹12L taxable)
// ----------------------------------------------------------------------------
describe("incomeTax: new regime 87A rebate (₹60,000, threshold ₹12L)", () => {
  it("zero tax at exactly ₹12L taxable (rebate cancels the ₹60,000 slab tax)", () => {
    const r = incomeTax(1_200_000);
    expect(r.rebate).toBeCloseTo(60_000, 0);
    expect(r.totalTax).toBe(0);
  });
  it("§87A marginal relief: ₹1 over ₹12L → tax capped at the ₹1 excess + cess (NOT the full slab)", () => {
    const r = incomeTax(1_200_001);
    expect(r.rebate).toBe(0);
    // Marginal relief caps tax-before-cess at the income over ₹12L (₹1 here).
    expect(r.marginalRelief).toBeCloseTo(60_000 - 1, 0); // ₹60,000 slab − ₹1 excess
    expect(r.totalTax).toBeCloseTo(1.04, 1); // ₹1 excess × 1.04 cess
  });
  it("§87A marginal relief at ₹12.5L: tax capped at the ₹50,000 excess × 1.04 cess = ₹52,000", () => {
    const r = incomeTax(1_250_000);
    expect(r.rebate).toBe(0);
    expect(r.totalTax).toBeCloseTo(52_000, 0); // excess ₹50,000 × 1.04
  });
  it("marginal relief ends ~₹12.7L: at ₹13L the normal slab+cess path resumes (not the capped one)", () => {
    const r = incomeTax(1_300_000);
    // Relief ends once baseTax ≤ excess. At ₹13L: excess ₹1L, baseTax ₹75k (< ₹1L) → no relief.
    expect(r.marginalRelief).toBe(0);
    // Normal slabs: 4L@0 + 4L@5%(20k) + 4L@10%(40k) + 1L@15%(15k) = 75,000 baseTax × 1.04 cess.
    expect(r.baseTax).toBeCloseTo(75_000, 0);
    expect(r.totalTax).toBeCloseTo(75_000 * 1.04, 0);
  });
  it("salaried zero-tax up to ₹12.75L GROSS via the ₹75k standard deduction", () => {
    // Gross 12.75L − 75k SD = 12L taxable → rebate → zero
    const r = incomeTax(1_275_000, { salaried: true });
    expect(r.taxable).toBeCloseTo(1_200_000, 0);
    expect(r.totalTax).toBe(0);
  });
  it("₹1 over ₹12.75L gross (salaried) tips past the cliff", () => {
    const r = incomeTax(1_275_001, { salaried: true });
    expect(r.totalTax).toBeGreaterThan(0);
  });
});

// ----------------------------------------------------------------------------
describe("incomeTax: 4% health & education cess", () => {
  it("adds 4% cess on top of base tax once rebate no longer applies", () => {
    // ₹16L taxable new regime: base 1,20,000, no rebate, cess 4% → 1,24,800
    const r = incomeTax(1_600_000);
    expect(r.baseTax).toBeCloseTo(120_000, 0);
    expect(r.cess).toBeCloseTo(4_800, 0);
    expect(r.totalTax).toBeCloseTo(124_800, 0);
  });
});

// ----------------------------------------------------------------------------
// incomeTax: surcharge 10/15/25% past 50L/1Cr/2Cr
// ----------------------------------------------------------------------------
describe("incomeTax: surcharge thresholds", () => {
  it("no surcharge at or below ₹50L taxable", () => {
    expect(incomeTax(5_000_000).surcharge).toBe(0);
  });
  it("10% surcharge in the ₹50L–1Cr band", () => {
    const r = incomeTax(7_500_000);
    expect(r.surcharge).toBeCloseTo(r.baseTax * 0.10, 0);
  });
  it("15% surcharge in the ₹1Cr–2Cr band", () => {
    const r = incomeTax(15_000_000);
    expect(r.surcharge).toBeCloseTo(r.baseTax * 0.15, 0);
  });
  it("25% surcharge in the ₹2Cr–5Cr band (both regimes cap here)", () => {
    const r = incomeTax(30_000_000);
    expect(r.surcharge).toBeCloseTo(r.baseTax * 0.25, 0);
  });
  it("new regime caps surcharge at 25% even above ₹5Cr", () => {
    const r = incomeTax(60_000_000);
    expect(r.surcharge).toBeCloseTo(r.baseTax * 0.25, 0);
  });
});

// ----------------------------------------------------------------------------
// incomeTax: SURCHARGE marginal relief at each band threshold (₹50L/1Cr/2Cr)
//
// Indian law caps the surcharge jump at a threshold: the incremental (tax+surcharge,
// pre-cess) on income just above a threshold T must not exceed the income above T.
// Without relief, ₹1,000 of income over ₹50L triggers ~₹1.08L of surcharge — the bug.
// With relief, the pre-cess increment over the ₹50L tax is capped at the ₹1,000 excess.
// ----------------------------------------------------------------------------
describe("incomeTax: surcharge marginal relief at thresholds", () => {
  it("no surcharge and no relief at exactly ₹50,00,000 (threshold not crossed)", () => {
    const r = incomeTax(5_000_000);
    expect(r.surcharge).toBe(0);
    expect(r.surchargeMarginalRelief).toBe(0);
    // 4L@0 + 4L@5% + 4L@10% + 4L@15% + 4L@20% + 4L@25% + 26L@30% = ₹10,80,000 base.
    expect(r.baseTax).toBeCloseTo(1_080_000, 0);
    expect(r.totalTax).toBeCloseTo(1_080_000 * 1.04, 0); // no surcharge → just cess
  });

  it("₹50,01,000: surcharge marginal relief caps the pre-cess increment over ₹50L at ₹1,000", () => {
    const at50L = incomeTax(5_000_000);
    const just = incomeTax(5_001_000);

    // Relief MUST fire (a large positive relief, not zero).
    expect(just.surchargeMarginalRelief).toBeGreaterThan(100_000);
    // Surcharge is slashed from ~₹1.08L (band rate × baseTax) to a tiny residue.
    expect(just.surcharge).toBeLessThan(1_000);

    // Pre-cess (afterRebate + surcharge) increment over the ₹50L figure ≤ the ₹1,000 excess.
    const preCessAt50L = at50L.totalTax / 1.04;
    const preCessJust = just.surcharge + (just.totalTax - just.cess - just.surcharge); // == afterRebate + surcharge
    expect(preCessJust - preCessAt50L).toBeLessThanOrEqual(1_000 + 1);

    // Total (incl. 4% cess) increment ≤ ₹1,000 × 1.04.
    expect(just.totalTax - at50L.totalTax).toBeLessThanOrEqual(1_000 * 1.04 + 1);
  });

  it("₹60,00,000: relief is exhausted — full 10% band surcharge applies", () => {
    const r = incomeTax(6_000_000);
    expect(r.surchargeMarginalRelief).toBe(0);
    expect(r.surcharge).toBeCloseTo(r.baseTax * 0.1, 0); // full band rate, no relief
  });

  it("relief composes with the existing band tests (relief is 0 well above each floor)", () => {
    // The pre-existing surcharge tests sit well above their band floors, so relief
    // must be 0 there — a regression guard that marginal relief did not alter them.
    expect(incomeTax(7_500_000).surchargeMarginalRelief).toBe(0);
    expect(incomeTax(15_000_000).surchargeMarginalRelief).toBe(0);
    expect(incomeTax(30_000_000).surchargeMarginalRelief).toBe(0);
    expect(incomeTax(60_000_000).surchargeMarginalRelief).toBe(0);
  });
});

describe("incomeTax: surcharge relief above ₹1 crore keeps the lower band's surcharge in the cap", () => {
  it("₹1,00,01,000: total tax rises by no more than the ₹1,000 extra income (plus cess) over the tax at ₹1 crore", () => {
    const at = incomeTax(10_000_000);
    const just = incomeTax(10_001_000);
    // At exactly ₹1 crore the 10% band applies: 25,80,000 slab tax + 10% surcharge.
    expect(at.baseTax).toBeCloseTo(2_580_000, 0);
    expect(at.surcharge).toBeCloseTo(258_000, 0);
    expect(just.surchargeMarginalRelief).toBeGreaterThan(0);
    expect(just.totalTax - at.totalTax).toBeGreaterThan(0);
    expect(just.totalTax - at.totalTax).toBeLessThanOrEqual(1_000 * 1.04 + 1);
  });
});

describe("incomeTax: surcharge relief above ₹2 crore and where each relief ends", () => {
  const gross = (taxable: number) => taxable + 75_000;
  it("₹2,00,01,000: total tax rises by no more than the ₹1,000 extra income (plus cess) over the tax at ₹2 crore", () => {
    const rise = incomeTax(gross(20_001_000), { salaried: true }).totalTax - incomeTax(gross(20_000_000), { salaried: true }).totalTax;
    expect(rise).toBeGreaterThan(0);
    expect(rise).toBeLessThanOrEqual(1_040);
  });

  it.each([
    [5_000_000, 161_194],
    [10_000_000, 196_947],
    [20_000_000, 892_800],
  ])("relief above ₹%i taxable still applies ₹1,000 before it ends and is gone ₹1,000 after (ends about ₹%i above)", (floor, width) => {
    expect(incomeTax(gross(floor + width - 1_000), { salaried: true }).surchargeMarginalRelief).toBeGreaterThan(0);
    expect(incomeTax(gross(floor + width + 1_000), { salaried: true }).surchargeMarginalRelief).toBe(0);
  });
});

describe("slabBreakdown and guards", () => {
  it("rows add up to the slab tax across a sweep of incomes", () => {
    for (const taxable of [0, 399_999, 400_000, 950_000, 1_200_000, 1_800_000, 2_400_000, 3_100_000, 12_000_000]) {
      const sum = slabBreakdown(taxable).reduce((t, r) => t + r.taxForSlab, 0);
      expect(sum).toBeCloseTo(incomeTax(taxable).baseTax, 6);
    }
  });
  it("a non-finite or negative income is taxed as zero, never NaN", () => {
    expect(incomeTax(Number.NaN).totalTax).toBe(0);
    expect(incomeTax(-5).totalTax).toBe(0);
  });
  it("tax never exceeds income and rises with income (plausibility)", () => {
    let previous = 0;
    for (let income = 0; income <= 60_000_000; income += 250_000) {
      const tax = incomeTax(income, { salaried: true }).totalTax;
      expect(tax).toBeLessThan(Math.max(1, income) * 0.4);
      expect(tax).toBeGreaterThanOrEqual(previous - 1e-6);
      previous = tax;
    }
  });
});
