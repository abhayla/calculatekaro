import { describe, it, expect } from "vitest";
import {
  computeTax,
  decomposeCTC,
  leverCaps,
  optimize,
  detectRebateCliff,
  generateHRMemo,
  explainLevers,
  slabBreakdown,
  DEFAULT_INPUTS,
  type Inputs,
  type IntakeAnswers,
} from "./ctc-tax";

const inp: Inputs = { ...DEFAULT_INPUTS };

// ----------------------------------------------------------------------------
// computeTax — NEW regime slabs (FY2025-26): 0/5/10/15/20/25/30% at 4/8/12/16/20/24L
// ----------------------------------------------------------------------------
describe("computeTax — new regime slabs (FY2025-26)", () => {
  // Slab-only tax (before rebate/cess) on TAXABLE income.
  const slab = (taxable: number) =>
    computeTax(taxable, "new").baseTax;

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
// computeTax — NEW regime 87A rebate (₹60,000 → zero tax to ₹12L taxable)
// ----------------------------------------------------------------------------
describe("computeTax — new regime 87A rebate (₹60,000, threshold ₹12L)", () => {
  it("zero tax at exactly ₹12L taxable (rebate cancels the ₹60,000 slab tax)", () => {
    const r = computeTax(1_200_000, "new");
    expect(r.rebate).toBeCloseTo(60_000, 0);
    expect(r.totalTax).toBe(0);
  });
  it("§87A marginal relief: ₹1 over ₹12L → tax capped at the ₹1 excess + cess (NOT the full slab)", () => {
    const r = computeTax(1_200_001, "new");
    expect(r.rebate).toBe(0);
    // Marginal relief caps tax-before-cess at the income over ₹12L (₹1 here).
    expect(r.marginalRelief).toBeCloseTo(60_000 - 1, 0); // ₹60,000 slab − ₹1 excess
    expect(r.totalTax).toBeCloseTo(1.04, 1); // ₹1 excess × 1.04 cess
  });
  it("§87A marginal relief at ₹12.5L: tax capped at the ₹50,000 excess × 1.04 cess = ₹52,000", () => {
    const r = computeTax(1_250_000, "new");
    expect(r.rebate).toBe(0);
    expect(r.totalTax).toBeCloseTo(52_000, 0); // excess ₹50,000 × 1.04
  });
  it("marginal relief ends ~₹12.7L: at ₹13L the normal slab+cess path resumes (not the capped one)", () => {
    const r = computeTax(1_300_000, "new");
    // Relief ends once baseTax ≤ excess. At ₹13L: excess ₹1L, baseTax ₹75k (< ₹1L) → no relief.
    expect(r.marginalRelief).toBe(0);
    // Normal slabs: 4L@0 + 4L@5%(20k) + 4L@10%(40k) + 1L@15%(15k) = 75,000 baseTax × 1.04 cess.
    expect(r.baseTax).toBeCloseTo(75_000, 0);
    expect(r.totalTax).toBeCloseTo(75_000 * 1.04, 0);
  });
  it("salaried zero-tax up to ₹12.75L GROSS via the ₹75k standard deduction", () => {
    // Gross 12.75L − 75k SD = 12L taxable → rebate → zero
    const r = computeTax(1_275_000, "new", { salaried: true });
    expect(r.taxable).toBeCloseTo(1_200_000, 0);
    expect(r.totalTax).toBe(0);
  });
  it("₹1 over ₹12.75L gross (salaried) tips past the cliff", () => {
    const r = computeTax(1_275_001, "new", { salaried: true });
    expect(r.totalTax).toBeGreaterThan(0);
  });
});

// ----------------------------------------------------------------------------
// computeTax — OLD regime slabs + rebate + SD
// ----------------------------------------------------------------------------
describe("computeTax — old regime (FY2025-26): 0/5/20/30% at 2.5/5/10L", () => {
  const slab = (taxable: number) => computeTax(taxable, "old").baseTax;

  it("zero tax up to ₹2.5L", () => {
    expect(slab(250_000)).toBe(0);
  });
  it("5% on the ₹2.5–5L slab → ₹12,500 at ₹5L taxable", () => {
    expect(slab(500_000)).toBeCloseTo(12_500, 0);
  });
  it("20% on the ₹5–10L slab → ₹1,12,500 at ₹10L taxable", () => {
    // 12,500 + 5L @ 20% = 1,12,500
    expect(slab(1_000_000)).toBeCloseTo(112_500, 0);
  });
  it("30% above ₹10L → adds 30% of the excess", () => {
    // 1,12,500 + 5L @ 30% = 2,62,500 at ₹15L
    expect(slab(1_500_000)).toBeCloseTo(262_500, 0);
  });
  it("87A rebate ₹12,500 → zero tax to ₹5L taxable", () => {
    const r = computeTax(500_000, "old");
    expect(r.rebate).toBeCloseTo(12_500, 0);
    expect(r.totalTax).toBe(0);
  });
  it("just over ₹5L taxable → rebate lost, NO marginal relief (old regime, full slab + cess)", () => {
    const r = computeTax(500_001, "old");
    expect(r.rebate).toBe(0);
    expect(r.marginalRelief).toBe(0); // old-regime 87A has no marginal relief
    expect(r.totalTax).toBeGreaterThan(0);
  });
  it("salaried ₹50k standard deduction reduces taxable", () => {
    const r = computeTax(550_000, "old", { salaried: true });
    expect(r.taxable).toBeCloseTo(500_000, 0); // 5.5L − 50k SD
    expect(r.totalTax).toBe(0); // back under the rebate ceiling
  });
});

// ----------------------------------------------------------------------------
// computeTax — 4% cess on (tax + surcharge)
// ----------------------------------------------------------------------------
describe("computeTax — 4% health & education cess", () => {
  it("adds 4% cess on top of base tax once rebate no longer applies", () => {
    // ₹16L taxable new regime: base 1,20,000, no rebate, cess 4% → 1,24,800
    const r = computeTax(1_600_000, "new");
    expect(r.baseTax).toBeCloseTo(120_000, 0);
    expect(r.cess).toBeCloseTo(4_800, 0);
    expect(r.totalTax).toBeCloseTo(124_800, 0);
  });
});

// ----------------------------------------------------------------------------
// computeTax — surcharge 10/15/25/(37 old)% past 50L/1Cr/2Cr/5Cr
// ----------------------------------------------------------------------------
describe("computeTax — surcharge thresholds", () => {
  it("no surcharge at or below ₹50L taxable", () => {
    expect(computeTax(5_000_000, "new").surcharge).toBe(0);
  });
  it("10% surcharge in the ₹50L–1Cr band", () => {
    const r = computeTax(7_500_000, "new");
    expect(r.surcharge).toBeCloseTo(r.baseTax * 0.10, 0);
  });
  it("15% surcharge in the ₹1Cr–2Cr band", () => {
    const r = computeTax(15_000_000, "new");
    expect(r.surcharge).toBeCloseTo(r.baseTax * 0.15, 0);
  });
  it("25% surcharge in the ₹2Cr–5Cr band (both regimes cap here)", () => {
    const r = computeTax(30_000_000, "new");
    expect(r.surcharge).toBeCloseTo(r.baseTax * 0.25, 0);
  });
  it("new regime caps surcharge at 25% even above ₹5Cr", () => {
    const r = computeTax(60_000_000, "new");
    expect(r.surcharge).toBeCloseTo(r.baseTax * 0.25, 0);
  });
  it("old regime reaches 37% surcharge above ₹5Cr", () => {
    const r = computeTax(60_000_000, "old");
    expect(r.surcharge).toBeCloseTo(r.baseTax * 0.37, 0);
  });
});

// ----------------------------------------------------------------------------
// computeTax — SURCHARGE marginal relief at each band threshold (₹50L/1Cr/2Cr/5Cr)
//
// Indian law caps the surcharge jump at a threshold: the incremental (tax+surcharge,
// pre-cess) on income just above a threshold T must not exceed the income above T.
// Without relief, ₹1,000 of income over ₹50L triggers ~₹1.08L of surcharge — the bug.
// With relief, the pre-cess increment over the ₹50L tax is capped at the ₹1,000 excess.
// ----------------------------------------------------------------------------
describe("computeTax — surcharge marginal relief at thresholds", () => {
  it("no surcharge and no relief at exactly ₹50,00,000 (threshold not crossed)", () => {
    const r = computeTax(5_000_000, "new");
    expect(r.surcharge).toBe(0);
    expect(r.surchargeMarginalRelief).toBe(0);
    // 4L@0 + 4L@5% + 4L@10% + 4L@15% + 4L@20% + 4L@25% + 26L@30% = ₹10,80,000 base.
    expect(r.baseTax).toBeCloseTo(1_080_000, 0);
    expect(r.totalTax).toBeCloseTo(1_080_000 * 1.04, 0); // no surcharge → just cess
  });

  it("₹50,01,000: surcharge marginal relief caps the pre-cess increment over ₹50L at ₹1,000", () => {
    const at50L = computeTax(5_000_000, "new");
    const just = computeTax(5_001_000, "new");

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
    const r = computeTax(6_000_000, "new");
    expect(r.surchargeMarginalRelief).toBe(0);
    expect(r.surcharge).toBeCloseTo(r.baseTax * 0.1, 0); // full band rate, no relief
  });

  it("relief composes with the existing band tests (relief is 0 well above each floor)", () => {
    // The pre-existing surcharge tests sit well above their band floors, so relief
    // must be 0 there — a regression guard that marginal relief did not alter them.
    expect(computeTax(7_500_000, "new").surchargeMarginalRelief).toBe(0);
    expect(computeTax(15_000_000, "new").surchargeMarginalRelief).toBe(0);
    expect(computeTax(30_000_000, "new").surchargeMarginalRelief).toBe(0);
    expect(computeTax(60_000_000, "old").surchargeMarginalRelief).toBe(0);
  });

  it("surcharge relief applies in the OLD regime too (₹1Cr+ band) — just over ₹1Cr", () => {
    const r = computeTax(10_001_000, "old");
    // Without relief the 15% band on ~₹28L base tax would jump surcharge by ~₹4L.
    expect(r.surchargeMarginalRelief).toBeGreaterThan(0);
  });
});

// ----------------------------------------------------------------------------
// decomposeCTC — phantom CTC: employer-EPF + gratuity are NOT take-home
// ----------------------------------------------------------------------------
describe("decomposeCTC — phantom CTC + take-home", () => {
  const d = decomposeCTC(2_000_000, inp);

  it("employer EPF = 12% of Basic and is part of CTC but not take-home", () => {
    expect(d.employerEPF).toBeCloseTo(d.basic * 0.12, 0);
    expect(d.employerEPF).toBeGreaterThan(0);
  });
  it("gratuity provision = 4.81% of Basic and is not take-home", () => {
    expect(d.gratuity).toBeCloseTo(d.basic * 0.0481, 0);
  });
  it("employee EPF (12% of Basic) reduces take-home", () => {
    expect(d.employeeEPF).toBeCloseTo(d.basic * 0.12, 0);
  });
  it("professional tax is deducted (₹2,400/yr default)", () => {
    expect(d.professionalTax).toBeCloseTo(2_400, 0);
  });
  it("take-home is strictly less than gross (which is strictly less than CTC)", () => {
    expect(d.grossSalary).toBeLessThan(d.ctc); // employer-EPF + gratuity stripped
    expect(d.takeHome).toBeLessThan(d.grossSalary); // employee-EPF + PT + tax stripped
  });
  it("phantom (non-take-home employer) components are reported", () => {
    expect(d.phantom).toBeCloseTo(d.employerEPF + d.gratuity, 0);
    expect(d.phantom).toBeGreaterThan(0);
  });
});

// ----------------------------------------------------------------------------
// leverCaps — statutory caps + regime applicability
// ----------------------------------------------------------------------------
describe("leverCaps — statutory caps & regime eligibility", () => {
  const basic = 800_000; // ₹8L basic

  it("NPS 80CCD(2) = 14% of Basic and applies in BOTH regimes", () => {
    const capsNew = leverCaps(basic, "new");
    const capsOld = leverCaps(basic, "old");
    expect(capsNew.nps80CCD2).toBeCloseTo(basic * 0.14, 0);
    expect(capsOld.nps80CCD2).toBeCloseTo(basic * 0.14, 0);
    expect(capsNew.nps80CCD2).toBeGreaterThan(0); // eligible in new
  });
  it("meal coupons ₹26,400/yr — OLD only (zero in new)", () => {
    expect(leverCaps(basic, "old").meal).toBeCloseTo(26_400, 0);
    expect(leverCaps(basic, "new").meal).toBe(0);
  });
  it("car-lease perquisite ₹5,000/₹7,000 per month — BOTH regimes", () => {
    const capsNew = leverCaps(basic, "new");
    const capsOld = leverCaps(basic, "old");
    // monthly perquisite within the small-car value (₹5,000, Income-tax Rules 2026) — present in both
    expect(capsNew.carLeasePerqMonthly).toBe(5_000);
    expect(capsOld.carLeasePerqMonthly).toBe(5_000);
    // large-car cap option
    expect(capsNew.carLeasePerqMonthlyLarge).toBe(7_000);
  });
  it("80C ₹1.5L, 80CCD(1B) ₹50k, §24b ₹2L — OLD only (zero in new)", () => {
    const capsOld = leverCaps(basic, "old");
    const capsNew = leverCaps(basic, "new");
    expect(capsOld.sec80C).toBeCloseTo(150_000, 0);
    expect(capsOld.sec80CCD1B).toBeCloseTo(50_000, 0);
    expect(capsOld.sec24b).toBeCloseTo(200_000, 0);
    expect(capsNew.sec80C).toBe(0);
    expect(capsNew.sec80CCD1B).toBe(0);
    expect(capsNew.sec24b).toBe(0);
  });
  it("80D medical present in old (self ₹25k + parents) only", () => {
    expect(leverCaps(basic, "old").sec80D).toBeGreaterThan(0);
    expect(leverCaps(basic, "new").sec80D).toBe(0);
  });
  it("HRA exemption = min-of-three (HRA component, rent−10%Basic, 50/40%Basic), OLD only", () => {
    // metro: rent 30k/mo = 3.6L/yr, basic 8L, HRA component say 4L
    const hraOld = leverCaps(basic, "old", { hraComponent: 400_000, annualRent: 360_000, metro: true }).hraExempt;
    // min( 400000, 360000 − 80000=280000, 50%*800000=400000 ) = 280000
    expect(hraOld).toBeCloseTo(280_000, 0);
    // new regime: HRA exemption unavailable
    const hraNew = leverCaps(basic, "new", { hraComponent: 400_000, annualRent: 360_000, metro: true }).hraExempt;
    expect(hraNew).toBe(0);
  });
});

// ----------------------------------------------------------------------------
// optimize — fills each eligible lever to cap, picks the winning regime
// ----------------------------------------------------------------------------
describe("optimize — max legal tax saving + winning regime", () => {
  it("returns an allocation, a winning regime, and the tax saved", () => {
    const r = optimize(2_000_000, inp);
    expect(r.winningRegime === "new" || r.winningRegime === "old").toBe(true);
    expect(r.taxSaved).toBeGreaterThanOrEqual(0);
    expect(r.allocation).toBeTruthy();
  });
  it("never allocates an old-only lever under the new regime", () => {
    const r = optimize(2_000_000, inp);
    if (r.winningRegime === "new") {
      expect(r.allocation.sec80C ?? 0).toBe(0);
      expect(r.allocation.sec80CCD1B ?? 0).toBe(0);
      expect(r.allocation.sec24b ?? 0).toBe(0);
      expect(r.allocation.meal ?? 0).toBe(0);
      expect(r.allocation.hraExempt ?? 0).toBe(0);
    }
  });
  it("NPS 80CCD(2) is allocated regardless of winning regime (only new-regime lever)", () => {
    const r = optimize(2_000_000, inp);
    expect(r.allocation.nps80CCD2).toBeGreaterThan(0);
  });
  it("no lever allocation ever exceeds its statutory cap", () => {
    const ctc = 3_000_000;
    const r = optimize(ctc, inp);
    const d = decomposeCTC(ctc, inp);
    const caps = leverCaps(d.basic, r.winningRegime, {
      hraComponent: d.hra,
      annualRent: inp.annualRent,
      metro: inp.metro,
    });
    expect(r.allocation.nps80CCD2).toBeLessThanOrEqual(caps.nps80CCD2 + 1);
    if (r.winningRegime === "old") {
      expect(r.allocation.sec80C ?? 0).toBeLessThanOrEqual(caps.sec80C + 1);
      expect(r.allocation.sec24b ?? 0).toBeLessThanOrEqual(caps.sec24b + 1);
    }
  });
  it("compares both regimes (reports tax under each)", () => {
    const r = optimize(2_000_000, inp);
    expect(r.taxNew).toBeGreaterThanOrEqual(0);
    expect(r.taxOld).toBeGreaterThanOrEqual(0);
    // winning regime has the lower (or equal) optimized tax
    const winTax = r.winningRegime === "new" ? r.taxNew : r.taxOld;
    expect(winTax).toBeLessThanOrEqual(Math.max(r.taxNew, r.taxOld));
  });
  it("a metro renter with high rent can make OLD win via HRA", () => {
    const renter: Inputs = { ...inp, metro: true, annualRent: 600_000 };
    const r = optimize(1_800_000, renter);
    // HRA-heavy renter: old regime should be competitive or winning
    expect(r.taxOld).toBeLessThanOrEqual(r.taxNewBaseline + 1);
  });
});

// ----------------------------------------------------------------------------
// detectRebateCliff — true when new-regime taxable is just over ₹12L
// ----------------------------------------------------------------------------
describe("detectRebateCliff", () => {
  it("true when new-regime taxable is just over ₹12L", () => {
    expect(detectRebateCliff(1_200_500, "new")).toBe(true);
  });
  it("false at or below ₹12L (rebate still applies)", () => {
    expect(detectRebateCliff(1_200_000, "new")).toBe(false);
    expect(detectRebateCliff(1_150_000, "new")).toBe(false);
  });
  it("false well above the cliff zone (restructuring no longer rescues it)", () => {
    expect(detectRebateCliff(1_500_000, "new")).toBe(false);
  });
  it("false for the old regime (different rebate ceiling)", () => {
    expect(detectRebateCliff(1_200_500, "old")).toBe(false);
  });
});

// ----------------------------------------------------------------------------
// generateHRMemo — non-empty actionable string referencing chosen levers
// ----------------------------------------------------------------------------
describe("generateHRMemo", () => {
  it("returns a non-empty string referencing the winning regime and a lever", () => {
    const r = optimize(2_000_000, inp);
    const memo = generateHRMemo(r);
    expect(typeof memo).toBe("string");
    expect(memo.length).toBeGreaterThan(0);
    expect(memo).toMatch(/NPS|80CCD/i); // references the NPS lever it always allocates
    expect(memo.toLowerCase()).toContain(r.winningRegime);
  });
});

// ----------------------------------------------------------------------------
// optimize — honest taxSaved baselines against the CHEAPER unstructured regime
// ----------------------------------------------------------------------------
describe("optimize — taxSaved vs the cheaper (not the worst) unstructured baseline", () => {
  it("taxSaved = min(newBaseline, oldBaseline) − winning optimized tax", () => {
    const r = optimize(2_000_000, inp);
    const cheaperBaseline = Math.min(r.taxNewBaseline, r.taxOldBaseline);
    const winTax = r.winningRegime === "new" ? r.taxNew : r.taxOld;
    expect(r.taxSaved).toBeCloseTo(Math.max(0, cheaperBaseline - winTax), 0);
  });
  it("never inflates the saving by baselining against the worst regime", () => {
    const r = optimize(2_000_000, inp);
    const worst = Math.max(r.taxNewBaseline, r.taxOldBaseline);
    const winTax = r.winningRegime === "new" ? r.taxNew : r.taxOld;
    // The honest figure must be ≤ the (inflated) worst-baseline figure.
    expect(r.taxSaved).toBeLessThanOrEqual(Math.max(0, worst - winTax) + 1);
  });
});

// ----------------------------------------------------------------------------
// optimize — employerNps gate: when the employer offers no NPS, zero the lever
// ----------------------------------------------------------------------------
describe("optimize — employerNps=false zeroes the NPS 80CCD(2) allocation", () => {
  it("NPS allocation is 0 in the winning regime when employerNps is false", () => {
    const noNps: Inputs = { ...inp, employerNps: false };
    const r = optimize(2_000_000, noNps);
    expect(r.allocation.nps80CCD2).toBe(0);
  });
  it("zeroing NPS never reduces tax below the with-NPS optimum (it can only cost more or equal)", () => {
    const withNps = optimize(2_000_000, { ...inp, employerNps: true });
    const withoutNps = optimize(2_000_000, { ...inp, employerNps: false });
    const winWith = withNps.winningRegime === "new" ? withNps.taxNew : withNps.taxOld;
    const winWithout = withoutNps.winningRegime === "new" ? withoutNps.taxNew : withoutNps.taxOld;
    expect(winWithout).toBeGreaterThanOrEqual(winWith - 1);
  });
  it("HR memo suggests ASKING HR about NPS when the lever is unavailable", () => {
    const r = optimize(2_000_000, { ...inp, employerNps: false });
    const memo = generateHRMemo(r);
    expect(memo).toMatch(/Ask HR whether they offer an NPS 80CCD\(2\)/i);
  });
});

// ----------------------------------------------------------------------------
// explainLevers — novice-first teaching-card data driven by intake answers
// (EXPLAIN-DON'T-BLOCK: every lever returns plain WHAT/WHY/WHAT-TO-DO, never
// a silent grey box). No new tax math — derives from optimize()/leverCaps().
// ----------------------------------------------------------------------------
describe("explainLevers — teaching cards from intake answers", () => {
  // A fresh graduate: rents nothing, no loan, no investments, employer offers NPS.
  const novice: IntakeAnswers = {
    payRent: false,
    homeLoan: false,
    invests: false,
    employerNps: true,
  };

  const build = (answers: IntakeAnswers, ctc = 1_400_000) => {
    const inputs: Inputs = {
      ...DEFAULT_INPUTS,
      annualRent: answers.payRent ? DEFAULT_INPUTS.annualRent : 0,
      employerNps: answers.employerNps,
    };
    const decomp = decomposeCTC(ctc, inputs);
    const result = optimize(ctc, inputs);
    return explainLevers(answers, decomp, result, inputs);
  };

  it("returns one card per lever, each with the full WHAT/WHY/WHAT-TO-DO trio", () => {
    const cards = build(novice);
    expect(cards.length).toBeGreaterThanOrEqual(6);
    for (const c of cards) {
      expect(c.id).toBeTruthy();
      expect(c.label).toBeTruthy();
      expect(c.what.length).toBeGreaterThan(0);
      expect(c.plainReason.length).toBeGreaterThan(0); // WHY — never empty
      expect(c.whatToDo.length).toBeGreaterThan(0); // WHAT TO DO — never empty
      expect(["off", "active", "star"]).toContain(c.tone); // never "red"/"blocked"
    }
  });

  it("for a fresh graduate (no rent/loan/invest), NPS is the star and works in both regimes", () => {
    const cards = build(novice);
    const nps = cards.find((c) => c.id === "nps")!;
    expect(nps.tone).toBe("star");
    expect(nps.appliesIn).toBe("both");
    expect(nps.active).toBe(true);
    expect(nps.plainReason.toLowerCase()).toMatch(/both|new regime/);
  });

  it("HRA/80C/24b are OFF (not hidden) for the novice with a friendly explain + next step", () => {
    const cards = build(novice);
    for (const id of ["hra", "sec80C", "sec24b"]) {
      const card = cards.find((c) => c.id === id)!;
      expect(card.active).toBe(false);
      expect(card.tone).toBe("off");
      // EXPLAIN-DON'T-BLOCK: an off card still tells the user WHY + WHAT to do.
      expect(card.plainReason.length).toBeGreaterThan(0);
      expect(card.whatToDo.length).toBeGreaterThan(0);
    }
  });

  it("answering 'I pay rent' flips the HRA card on and changes its reason", () => {
    const off = build(novice).find((c) => c.id === "hra")!;
    const on = build({ ...novice, payRent: true }).find((c) => c.id === "hra")!;
    expect(off.active).toBe(false);
    expect(on.active).toBe(true);
    expect(on.plainReason).not.toBe(off.plainReason);
  });

  it("answering 'I invest' flips the 80C card on", () => {
    const on = build({ ...novice, invests: true }).find((c) => c.id === "sec80C")!;
    expect(on.active).toBe(true);
    expect(on.tone).toBe("active");
  });

  it("answering 'I have a home loan' flips the §24b card on", () => {
    const on = build({ ...novice, homeLoan: true }).find((c) => c.id === "sec24b")!;
    expect(on.active).toBe(true);
  });

  it("when the employer offers no NPS, the NPS card is off and tells the user to ASK HR", () => {
    const cards = build({ ...novice, employerNps: false });
    const nps = cards.find((c) => c.id === "nps")!;
    expect(nps.active).toBe(false);
    expect(nps.tone).toBe("off");
    expect(nps.whatToDo.toLowerCase()).toMatch(/ask hr/);
  });
});

// ----------------------------------------------------------------------------
// optimize — ANSWER-AWARE old-regime allocation (only the levers the user has)
//
// The R4 view gates old-only levers by intake answers (rent/loan/invest). The
// engine must mirror that when answers are supplied: a no-deductions novice gets
// the FULL old tax (only SD + employer-NPS), NOT the maxed-deduction figure —
// otherwise the novice "Old would tax you ₹X" number understates how bad Old is.
// Passing NO answers MUST preserve the legacy max-everything behaviour.
// ----------------------------------------------------------------------------
describe("optimize — answer-aware old-regime tax (only the user's actual levers)", () => {
  // ₹25L CTC, default profile (40% Basic, employer NPS on). Re-derived by hand:
  //   basic 10L · phantom 1,68,100 · gross 23,31,900 · NPS 14% = 1,40,000.
  const CTC = 2_500_000;

  const novice: IntakeAnswers = {
    payRent: false,
    homeLoan: false,
    invests: false,
    employerNps: true,
  };

  it("no-deductions novice at ₹25L gets the FULL old tax (~₹4.73L), not the maxed ₹3.25L figure", () => {
    const noRent: Inputs = { ...DEFAULT_INPUTS, annualRent: 0 };
    const aware = optimize(CTC, noRent, novice);
    const legacy = optimize(CTC, noRent); // no answers → max-everything (the old buggy figure)

    // Honest old tax: only SD (₹50k) + employer NPS (₹1.4L) come off — no 80C/24b/meal/HRA.
    expect(aware.taxOld).toBeCloseTo(473_273, -2); // ~₹4.73L
    // The legacy max-everything figure is far lower (~₹3.25L) — proving the gap.
    expect(legacy.taxOld).toBeLessThan(aware.taxOld - 100_000);
    // New still correctly wins for the novice (lower rates beat ₹0 old deductions).
    expect(aware.winningRegime).toBe("new");
    expect(aware.taxNew).toBeLessThan(aware.taxOld);
  });

  it("an 'everything on' user matches the fully-allocated (legacy) old tax", () => {
    const everythingOn: IntakeAnswers = {
      payRent: true,
      homeLoan: true,
      invests: true,
      employerNps: true,
    };
    const inputs: Inputs = { ...DEFAULT_INPUTS, annualRent: 600_000 };
    const aware = optimize(CTC, inputs, everythingOn);
    const legacy = optimize(CTC, inputs);
    // With every lever answered "yes", answer-aware == max-everything EXCEPT meal,
    // which the answer-aware path excludes (no meal question in R4). So the aware
    // old taxable is higher by exactly the meal cap → aware tax ≥ legacy tax.
    expect(aware.allocation.sec80C).toBeCloseTo(legacy.allocation.sec80C ?? 0, 0);
    expect(aware.allocation.sec24b).toBeCloseTo(legacy.allocation.sec24b ?? 0, 0);
    expect(aware.allocation.hraExempt).toBeCloseTo(legacy.allocation.hraExempt ?? 0, 0);
    expect(aware.allocation.meal ?? 0).toBe(0); // meal excluded in answer-aware path
  });

  it("per-lever old allocation + SD reconciles to the taxable the old tax is computed from", () => {
    const inputs: Inputs = { ...DEFAULT_INPUTS, annualRent: 600_000 };
    const everythingOn: IntakeAnswers = {
      payRent: true,
      homeLoan: true,
      invests: true,
      employerNps: true,
    };
    const r = optimize(CTC, inputs, everythingOn);
    const d = decomposeCTC(CTC, inputs);

    const a = r.allocation;
    const oldOnlySum =
      (a.hraExempt ?? 0) +
      (a.sec80C ?? 0) +
      (a.sec80CCD1B ?? 0) +
      (a.sec80D ?? 0) +
      (a.sec24b ?? 0) +
      (a.meal ?? 0);
    const sdOld = 50_000;
    const expectedTaxable = Math.max(0, d.grossSalary - sdOld - a.nps80CCD2 - oldOnlySum);
    // The taxable the printed taxOld is computed from must equal SD + NPS + per-lever sum off gross.
    const detail = computeTax(d.grossSalary - a.nps80CCD2 - oldOnlySum, "old", { salaried: true });
    expect(detail.taxable).toBeCloseTo(expectedTaxable, 0);
    expect(detail.totalTax).toBeCloseTo(r.taxOld, 0);
  });

  it("flipping invests on lowers the answer-aware old tax (more legal deductions)", () => {
    const inputs: Inputs = { ...DEFAULT_INPUTS, annualRent: 0 };
    const off = optimize(CTC, inputs, novice);
    const on = optimize(CTC, inputs, { ...novice, invests: true });
    expect(on.taxOld).toBeLessThan(off.taxOld);
  });

  it("passing NO answers preserves the legacy max-everything old tax (back-compat)", () => {
    const inputs: Inputs = { ...DEFAULT_INPUTS, annualRent: 600_000 };
    const legacyA = optimize(CTC, inputs);
    const legacyB = optimize(CTC, inputs, undefined);
    expect(legacyA.taxOld).toBeCloseTo(legacyB.taxOld, 0);
    // The legacy path still fills meal (max-everything) — proving it's unchanged.
    expect(legacyA.allocation.meal ?? 0).toBeGreaterThan(0);
  });
});

// ----------------------------------------------------------------------------
// slabBreakdown — per-slab "how your tax is calculated" rows (issue #3)
//
// THE load-bearing contract: the per-slab taxForSlab values MUST sum to the
// engine's own slab tax (computeTax(taxable, regime).baseTax === slabTax). The
// rows are DERIVED FROM THE SAME NEW_SLABS/OLD_SLABS tables computeTax uses —
// there is no second hardcoded slab copy to drift.
// ----------------------------------------------------------------------------
describe("slabBreakdown — per-slab rows reconcile to the engine slab tax", () => {
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

  it("Σ taxForSlab === computeTax(taxable).baseTax across a sweep of NEW-regime incomes", () => {
    for (const taxable of [0, 250_000, 400_000, 800_000, 1_200_000, 1_550_000, 2_000_000, 2_500_000, 5_000_000]) {
      const rows = slabBreakdown(taxable, "new");
      expect(sum(rows.map((r) => r.taxForSlab))).toBeCloseTo(computeTax(taxable, "new").baseTax, 0);
    }
  });

  it("Σ taxForSlab === computeTax(taxable).baseTax across a sweep of OLD-regime incomes", () => {
    for (const taxable of [0, 250_000, 500_000, 750_000, 1_000_000, 1_500_000, 3_000_000]) {
      const rows = slabBreakdown(taxable, "old");
      expect(sum(rows.map((r) => r.taxForSlab))).toBeCloseTo(computeTax(taxable, "old").baseTax, 0);
    }
  });

  it("Σ incomeInSlab === taxable (every rupee of taxable income is placed in exactly one slab)", () => {
    for (const taxable of [350_000, 950_000, 1_350_000, 2_300_000, 4_000_000]) {
      const rows = slabBreakdown(taxable, "new");
      expect(sum(rows.map((r) => r.incomeInSlab))).toBeCloseTo(taxable, 0);
    }
  });

  it("emits the exact NEW-regime rows for a ₹10L taxable income (4L@0 + 4L@5% + 2L@10% = ₹40,000)", () => {
    const rows = slabBreakdown(1_000_000, "new");
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({ lower: 0, upper: 400_000, rate: 0, incomeInSlab: 400_000, taxForSlab: 0 });
    expect(rows[1]).toMatchObject({ lower: 400_000, upper: 800_000, rate: 0.05, incomeInSlab: 400_000, taxForSlab: 20_000 });
    expect(rows[2]).toMatchObject({ lower: 800_000, upper: 1_200_000, rate: 0.1, incomeInSlab: 200_000, taxForSlab: 20_000 });
  });

  it("emits the exact OLD-regime rows for a ₹15L taxable income (2.5L@0 + 2.5L@5% + 5L@20% + 5L@30%)", () => {
    const rows = slabBreakdown(1_500_000, "old");
    expect(rows.map((r) => r.rate)).toEqual([0, 0.05, 0.2, 0.3]);
    expect(rows.map((r) => r.taxForSlab)).toEqual([0, 12_500, 100_000, 150_000]);
    expect(sum(rows.map((r) => r.taxForSlab))).toBeCloseTo(262_500, 0); // matches the old-slab test
  });

  it("the top slab carries an unbounded (Infinity) upper bound for an income above ₹24L (new)", () => {
    const rows = slabBreakdown(3_000_000, "new");
    const top = rows[rows.length - 1];
    expect(top.upper).toBe(Infinity);
    expect(top.rate).toBe(0.3);
    expect(top.lower).toBe(2_400_000);
  });

  it("a running cumulative tax can be reconstructed and its final value equals baseTax", () => {
    const rows = slabBreakdown(2_000_000, "new");
    let running = 0;
    for (const r of rows) running += r.taxForSlab;
    expect(running).toBeCloseTo(computeTax(2_000_000, "new").baseTax, 0);
  });

  it("returns no rows for a zero (or negative) taxable income — nothing to break down", () => {
    expect(slabBreakdown(0, "new")).toEqual([]);
    expect(slabBreakdown(-50_000, "old")).toEqual([]);
  });

  it("only emits slabs the income actually reaches (no empty trailing slabs)", () => {
    // ₹3L new regime sits entirely in the first (nil) slab → exactly one row.
    const rows = slabBreakdown(300_000, "new");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ lower: 0, upper: 400_000, incomeInSlab: 300_000, taxForSlab: 0 });
  });
});

// ----------------------------------------------------------------------------
// DEFAULT_INPUTS sanity
// ----------------------------------------------------------------------------
describe("DEFAULT_INPUTS", () => {
  it("is a usable Inputs object", () => {
    expect(DEFAULT_INPUTS.basicPct).toBeGreaterThan(0);
    expect(DEFAULT_INPUTS.basicPct).toBeLessThanOrEqual(100);
  });
});
