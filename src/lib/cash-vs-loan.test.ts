import { describe, it, expect } from "vitest";
import {
  emi,
  fvSip,
  fvLump,
  gainTax,
  gainTaxPct,
  deriveReturnDefault,
  computeCashVsLoan,
  breakEvenReturn,
  yearlyInterest,
  interestShield,
  resolveActor,
  compareTwo,
  CASH_LOAN_ACTORS,
  DEFAULT_INPUTS,
  RETURN_DEFAULT,
  EQUITY_EXEMPT,
  type Inputs,
  type ActorTax,
} from "./cash-vs-loan";

/** Resolve one of the 5 actors by id for the given slab (test helper). */
function actor(id: string, slabPct = DEFAULT_INPUTS.slabPct): ActorTax {
  return resolveActor(id, slabPct);
}

describe("cash-vs-loan primitives", () => {
  it("emi: 25L @ 9% for 5y ≈ ₹51,897/mo (hand-verified, matches mockup)", () => {
    expect(emi(2_500_000, 9, 60)).toBeCloseTo(51_897, -1);
  });
  it("emi: 10L @ 9% for 5y ≈ 20758/mo", () => {
    expect(emi(1_000_000, 9, 60)).toBeCloseTo(20758, -1);
  });
  it("emi: 0% rate → principal / months", () => {
    expect(emi(1_200_000, 0, 60)).toBeCloseTo(20000, 5);
  });
  it("emi: months floored to ≥1 (no divide-by-zero)", () => {
    expect(Number.isFinite(emi(1_000_000, 9, 0))).toBe(true);
  });
  it("fvLump: 25L @ 10% for 5y (monthly compounding) ≈ ₹41.13L (hand-verified)", () => {
    expect(fvLump(2_500_000, 10, 60)).toBeCloseTo(4_113_272, -2);
  });
  it("fvLump: 0% return → lump unchanged", () => {
    expect(fvLump(500_000, 0, 60)).toBeCloseTo(500_000, 5);
  });
  it("fvSip: 0% return → sum of contributions", () => {
    expect(fvSip(10_000, 0, 60)).toBeCloseTo(600_000, 5);
  });
});

describe("gain-tax derivation (DESIGN §4)", () => {
  it("deriveReturnDefault matches the per-class table", () => {
    expect(deriveReturnDefault("equity")).toBe(RETURN_DEFAULT.equity);
    expect(deriveReturnDefault("debt")).toBe(RETURN_DEFAULT.debt);
    expect(deriveReturnDefault("fd")).toBe(RETURN_DEFAULT.fd);
  });
  it("gainTaxPct: equity = 12.5%, debt/fd = rate", () => {
    expect(gainTaxPct("equity", 30)).toBe(12.5);
    expect(gainTaxPct("debt", 30)).toBe(30);
    expect(gainTaxPct("fd", 20)).toBe(20);
  });
  it("equity: gain under the ₹1.25L exemption is untaxed", () => {
    expect(gainTax(EQUITY_EXEMPT - 1, "equity", 30)).toBe(0);
  });
  it("equity: only the gain above the exemption is taxed at 12.5%", () => {
    expect(gainTax(EQUITY_EXEMPT + 100_000, "equity", 30)).toBeCloseTo(12_500, 5);
  });
  it("debt/fd: whole gain taxed at the actor's rate", () => {
    expect(gainTax(100_000, "debt", 30)).toBeCloseTo(30_000, 5);
    expect(gainTax(100_000, "fd", 20)).toBeCloseTo(20_000, 5);
  });
  it("non-positive gain is never taxed", () => {
    expect(gainTax(0, "equity", 30)).toBe(0);
    expect(gainTax(-50_000, "debt", 30)).toBe(0);
  });
});

describe("the 5 v3 actors", () => {
  it("are exactly sal, se, llp, co, trust", () => {
    expect(CASH_LOAN_ACTORS.map((a) => a.id)).toEqual(["sal", "se", "llp", "co", "trust"]);
  });
  it("resolveActor: slab-based actors take the buyer's slab; fixed-rate use their entity rate", () => {
    expect(actor("sal", 30).incomeRatePct).toBe(30);
    expect(actor("sal", 20).incomeRatePct).toBe(20); // slab-based tracks the input
    expect(actor("se", 15).incomeRatePct).toBe(15);
    expect(actor("llp").incomeRatePct).toBe(30); // fixed, ignores slab
    expect(actor("co").incomeRatePct).toBe(25.17);
    expect(actor("trust").incomeRatePct).toBe(0);
  });
  it("only se/llp/co are interest-deductible; sal & trust are not", () => {
    expect(actor("sal").interestDeductible).toBe(false);
    expect(actor("trust").interestDeductible).toBe(false);
    expect(actor("se").interestDeductible).toBe(true);
    expect(actor("llp").interestDeductible).toBe(true);
    expect(actor("co").interestDeductible).toBe(true);
  });
});

describe("computeCashVsLoan — plausibility & finite guards (DESIGN §8)", () => {
  it("default path: winner decided and every output finite & sane", () => {
    const r = computeCashVsLoan(DEFAULT_INPUTS);
    expect(["cash", "loan"]).toContain(r.winner);
    for (const v of [
      r.emi,
      r.totalInterest,
      r.corpusCashNet,
      r.corpusLoanNet,
      r.deltaAfterTax,
      r.taxCash,
      r.taxLoan,
      r.interestShieldCorpus,
      r.corpusLoanNoShieldNet,
    ]) {
      expect(Number.isFinite(v)).toBe(true);
    }
    expect(r.corpusCashNet).toBeGreaterThan(0);
    expect(r.corpusLoanNet).toBeGreaterThan(0);
    expect(r.totalInterest).toBeGreaterThan(0);
    // Delta is a modest slice of the loan amount, not an absurd multiple.
    expect(Math.abs(r.deltaAfterTax) / DEFAULT_INPUTS.loanAmount).toBeLessThan(1);
  });

  it("return >> rate → loan wins (positive delta)", () => {
    const r = computeCashVsLoan({ ...DEFAULT_INPUTS, expectedReturnPct: 20, loanRatePct: 9 });
    expect(r.winner).toBe("loan");
    expect(r.deltaAfterTax).toBeGreaterThan(0);
  });

  it("return = 0 → cash wins (the SIP of the EMI beats the smaller lump)", () => {
    const r = computeCashVsLoan({ ...DEFAULT_INPUTS, expectedReturnPct: 0 });
    expect(r.winner).toBe("cash");
    expect(r.deltaAfterTax).toBeLessThan(0);
  });

  it("deltaPctOfLoan equals delta / loanAmount × 100, and is 0 at loanAmount 0", () => {
    const r = computeCashVsLoan(DEFAULT_INPUTS);
    expect(r.deltaPctOfLoan).toBeCloseTo((r.deltaAfterTax / DEFAULT_INPUTS.loanAmount) * 100, 6);
    expect(computeCashVsLoan({ ...DEFAULT_INPUTS, loanAmount: 0 }).deltaPctOfLoan).toBe(0);
  });

  it("tenureYears floors a zero/fractional tenure to ≥1", () => {
    expect(computeCashVsLoan({ ...DEFAULT_INPUTS, tenureYears: 0 }).tenureYears).toBe(1);
    expect(computeCashVsLoan({ ...DEFAULT_INPUTS, tenureYears: 7 }).tenureYears).toBe(7);
  });

  it("guards divide-by-zero for zero tenure and zero rate together", () => {
    const r = computeCashVsLoan({ ...DEFAULT_INPUTS, tenureYears: 0, loanRatePct: 0, expectedReturnPct: 0 });
    expect(Number.isFinite(r.deltaAfterTax)).toBe(true);
    expect(r.months).toBe(12);
  });
});

describe("output-plausibility clamps (rate/return bounded to [0,100])", () => {
  it("clamps an absurd expected return to 100% — result stays finite and matches the clamp", () => {
    const absurd = computeCashVsLoan({ ...DEFAULT_INPUTS, expectedReturnPct: 999 });
    const clamped = computeCashVsLoan({ ...DEFAULT_INPUTS, expectedReturnPct: 100 });
    expect(Number.isFinite(absurd.deltaAfterTax)).toBe(true);
    expect(absurd.corpusLoanNet).toBeCloseTo(clamped.corpusLoanNet, 2);
  });
  it("clamps a negative loan rate to 0% (EMI = loanAmount / months, no interest)", () => {
    const neg = computeCashVsLoan({ ...DEFAULT_INPUTS, loanRatePct: -5 });
    expect(neg.emi).toBeCloseTo(neg.loanAmount / neg.months, 2);
    expect(neg.totalInterest).toBeCloseTo(0, 2);
  });
});

describe("actor model — the interest tax shield is the whole story (DESIGN v3)", () => {
  it("salaried gets NO shield (non-deductible)", () => {
    const sal = computeCashVsLoan(DEFAULT_INPUTS, actor("sal"));
    expect(sal.interestShieldCorpus).toBe(0);
    expect(sal.corpusLoanNet).toBeCloseTo(sal.corpusLoanNoShieldNet, 6);
  });

  it("company shield > 0 AND its loan-delta is STRICTLY greater than salaried's (same inputs)", () => {
    const sal = computeCashVsLoan(DEFAULT_INPUTS, actor("sal"));
    const co = computeCashVsLoan(DEFAULT_INPUTS, actor("co"));
    expect(co.interestShieldCorpus).toBeGreaterThan(0);
    expect(co.deltaAfterTax).toBeGreaterThan(sal.deltaAfterTax);
  });

  it("se & llp (deductible) also out-gain salaried on the loan", () => {
    const sal = computeCashVsLoan(DEFAULT_INPUTS, actor("sal"));
    for (const id of ["se", "llp", "co"]) {
      const r = computeCashVsLoan(DEFAULT_INPUTS, actor(id));
      expect(r.interestShieldCorpus).toBeGreaterThan(0);
      expect(r.deltaAfterTax).toBeGreaterThan(sal.deltaAfterTax);
    }
  });

  it("THE FLIP: on defaults (₹25L, 9%, 5y, 10% equity) salaried → cash, company → loan", () => {
    const sal = computeCashVsLoan(DEFAULT_INPUTS, actor("sal"));
    const co = computeCashVsLoan(DEFAULT_INPUTS, actor("co"));
    expect(sal.winner).toBe("cash");
    expect(co.winner).toBe("loan");
    // Salaried loses the loan by a small margin; company wins it by a bigger one.
    expect(sal.deltaAfterTax).toBeLessThan(0);
    expect(co.deltaAfterTax).toBeGreaterThan(0);
    expect(co.deltaAfterTax).toBeGreaterThan(Math.abs(sal.deltaAfterTax));
  });

  it("equity gain-tax == 12.5% LTCG regardless of actor (asset-based, not actor-rate)", () => {
    for (const id of ["sal", "se", "llp", "co", "trust"]) {
      const r = computeCashVsLoan(DEFAULT_INPUTS, actor(id));
      const gainCash = r.corpusCashGross - r.contributedCash;
      const expected = Math.max(0, gainCash - EQUITY_EXEMPT) * 0.125;
      expect(r.taxCash).toBeCloseTo(expected, 2);
    }
  });

  it("Debt/FD gain-tax scales with the actor's incomeRatePct", () => {
    const inp: Inputs = { ...DEFAULT_INPUTS, assetClass: "debt" };
    const co = computeCashVsLoan(inp, actor("co")); // 25.17%
    const llp = computeCashVsLoan(inp, actor("llp")); // 30%
    const gainCo = co.corpusCashGross - co.contributedCash;
    expect(co.taxCash).toBeCloseTo(gainCo * 0.2517, 2);
    expect(llp.taxCash).toBeGreaterThan(co.taxCash); // higher rate ⇒ higher tax
  });

  it("trust (incomeRatePct 0) → Debt/FD gains are untaxed on BOTH paths", () => {
    const inp: Inputs = { ...DEFAULT_INPUTS, assetClass: "debt" };
    const trust = computeCashVsLoan(inp, actor("trust"));
    expect(trust.taxCash).toBe(0);
    expect(trust.taxLoan).toBe(0);
    // a slab actor on the same debt inputs IS taxed — proving the 0-rate is the cause.
    expect(computeCashVsLoan(inp, actor("sal")).taxCash).toBeGreaterThan(0);
  });

  it("yearlyInterest sums to the loan's total interest and is zero at 0% rate", () => {
    const r = computeCashVsLoan(DEFAULT_INPUTS);
    const yi = yearlyInterest(r.loanAmount, DEFAULT_INPUTS.loanRatePct, r.months);
    expect(yi).toHaveLength(DEFAULT_INPUTS.tenureYears);
    expect(yi.reduce((a, b) => a + b, 0)).toBeCloseTo(r.totalInterest, 0);
    expect(yearlyInterest(2_500_000, 0, 60).every((x) => x === 0)).toBe(true);
  });

  it("interestShield refund total = Σ(yearly interest) × rate; grows with the return", () => {
    const yi = yearlyInterest(2_500_000, 9, 60);
    const total = yi.reduce((a, b) => a + b, 0);
    const s = interestShield(yi, 25.17, 10, 5);
    expect(s.contributed).toBeCloseTo(total * 0.2517, 2);
    expect(s.corpus).toBeGreaterThan(s.contributed); // reinvested at a positive return
  });
});

describe("breakEvenReturn (DESIGN §5) — the ordering IS the value", () => {
  it("sits strictly in (0,100) and ties the two paths there", () => {
    const be = breakEvenReturn(DEFAULT_INPUTS, actor("sal"));
    expect(be).toBeGreaterThan(0);
    expect(be).toBeLessThan(100);
    const atBe = computeCashVsLoan({ ...DEFAULT_INPUTS, expectedReturnPct: be }, actor("sal"));
    expect(Math.abs(atBe.deltaAfterTax) / DEFAULT_INPUTS.loanAmount).toBeLessThan(0.01);
  });

  it("a deductible actor's break-even is BELOW a non-deductible actor's (shield pulls it down)", () => {
    const beSal = breakEvenReturn(DEFAULT_INPUTS, actor("sal")); // non-deductible
    const beCo = breakEvenReturn(DEFAULT_INPUTS, actor("co")); // deductible
    expect(beCo).toBeLessThan(beSal);
  });

  it("on defaults the flip straddles 10%: salaried break-even above 10, company below", () => {
    expect(breakEvenReturn(DEFAULT_INPUTS, actor("sal"))).toBeGreaterThan(10);
    expect(breakEvenReturn(DEFAULT_INPUTS, actor("co"))).toBeLessThan(10);
  });
});

describe("compareTwo (the 4-column grid data)", () => {
  it("builds both buyers, each with its own slab, result and break-even", () => {
    const { a, b } = compareTwo(DEFAULT_INPUTS, "sal", "co", 30, 30);
    expect(a.actor.id).toBe("sal");
    expect(b.actor.id).toBe("co");
    expect(a.result.winner).toBe("cash");
    expect(b.result.winner).toBe("loan");
    expect(Number.isFinite(a.breakEven)).toBe(true);
    expect(Number.isFinite(b.breakEven)).toBe(true);
  });

  it("a slab-based buyer's own slab drives its result (per-column slab)", () => {
    // Two self-employed buyers at different slabs on debt: the higher slab is taxed more.
    const inp: Inputs = { ...DEFAULT_INPUTS, assetClass: "debt" };
    const { a, b } = compareTwo(inp, "se", "se", 30, 10);
    expect(a.result.incomeRatePct).toBe(30);
    expect(b.result.incomeRatePct).toBe(10);
    expect(a.result.taxCash).toBeGreaterThan(b.result.taxCash);
  });

  it("a fixed-rate buyer (company) ignores the slab it is handed", () => {
    const { b } = compareTwo(DEFAULT_INPUTS, "sal", "co", 30, 5);
    expect(b.result.incomeRatePct).toBe(25.17);
  });
});
