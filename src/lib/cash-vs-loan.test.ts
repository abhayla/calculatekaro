import { describe, it, expect } from "vitest";
import {
  emi,
  fvSip,
  fvLump,
  gainTax,
  gainTaxPct,
  deriveReturnDefault,
  computeCashVsLoan,
  corpusByYear,
  breakEvenReturn,
  yearlyInterest,
  resolveActor,
  compareActors,
  CASH_LOAN_ACTORS,
  DEFAULT_INPUTS,
  RETURN_DEFAULT,
  EQUITY_EXEMPT,
  type Inputs,
  type ActorTax,
} from "./cash-vs-loan";

/** Resolve one of the 9 defined actors by id for the given slab (test helper). */
function actor(id: string, slabPct = DEFAULT_INPUTS.slabPct): ActorTax {
  const def = CASH_LOAN_ACTORS.find((a) => a.id === id);
  if (!def) throw new Error(`no actor ${id}`);
  return resolveActor(def, slabPct);
}

describe("cash-vs-loan primitives", () => {
  it("emi: 10L @ 9% for 5y ≈ 20758/mo", () => {
    expect(emi(1_000_000, 9, 60)).toBeCloseTo(20758, -1);
  });
  it("emi: 0% rate → principal / months", () => {
    expect(emi(1_200_000, 0, 60)).toBeCloseTo(20000, 5);
  });
  it("emi: months floored to ≥1 (no divide-by-zero)", () => {
    expect(Number.isFinite(emi(1_000_000, 9, 0))).toBe(true);
  });
  it("fvLump: 10L @ 12% for 5y ≈ 18.17L", () => {
    expect(fvLump(1_000_000, 12, 60)).toBeCloseTo(1_816_697, -2);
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
  it("gainTaxPct: equity = 12.5%, debt/fd = slab", () => {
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
  it("debt/fd: whole gain taxed at slab", () => {
    expect(gainTax(100_000, "debt", 30)).toBeCloseTo(30_000, 5);
    expect(gainTax(100_000, "fd", 20)).toBeCloseTo(20_000, 5);
  });
  it("non-positive gain is never taxed", () => {
    expect(gainTax(0, "equity", 30)).toBe(0);
    expect(gainTax(-50_000, "debt", 30)).toBe(0);
  });
});

describe("computeCashVsLoan — plausibility bounds (DESIGN §8)", () => {
  it("default path: winner is decided and every output is finite & sane", () => {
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
    ]) {
      expect(Number.isFinite(v)).toBe(true);
    }
    // No path can end below zero corpus; interest is non-negative.
    expect(r.corpusCashNet).toBeGreaterThan(0);
    expect(r.corpusLoanNet).toBeGreaterThan(0);
    expect(r.totalInterest).toBeGreaterThan(0);
    // Delta is a modest slice of the price, not an absurd multiple.
    expect(Math.abs(r.deltaAfterTax) / DEFAULT_INPUTS.price).toBeLessThan(1);
  });

  it("return >> rate → loan wins (positive delta)", () => {
    const r = computeCashVsLoan({ ...DEFAULT_INPUTS, expectedReturnPct: 20, loanRatePct: 9 });
    expect(r.winner).toBe("loan");
    expect(r.deltaAfterTax).toBeGreaterThan(0);
    expect(Number.isFinite(r.deltaAfterTax)).toBe(true);
  });

  it("return = 0 → cash wins (loan pays interest for nothing)", () => {
    const r = computeCashVsLoan({ ...DEFAULT_INPUTS, expectedReturnPct: 0 });
    expect(r.winner).toBe("cash");
    expect(r.deltaAfterTax).toBeLessThan(0);
  });

  it("down = 100% → both paths degenerate, delta ≈ 0", () => {
    const r = computeCashVsLoan({ ...DEFAULT_INPUTS, downPct: 100 });
    expect(r.loanPrincipal).toBe(0);
    expect(r.emi).toBe(0);
    expect(Math.abs(r.deltaAfterTax)).toBeLessThan(1);
  });

  it("deltaPctOfPrice equals delta / price × 100, and is 0 at price 0", () => {
    const r = computeCashVsLoan(DEFAULT_INPUTS);
    expect(r.deltaPctOfPrice).toBeCloseTo((r.deltaAfterTax / DEFAULT_INPUTS.price) * 100, 6);
    expect(computeCashVsLoan({ ...DEFAULT_INPUTS, price: 0 }).deltaPctOfPrice).toBe(0);
  });

  it("result.tenureYears floors a zero/fractional tenure to ≥1", () => {
    expect(computeCashVsLoan({ ...DEFAULT_INPUTS, tenureYears: 0 }).tenureYears).toBe(1);
    expect(computeCashVsLoan({ ...DEFAULT_INPUTS, tenureYears: 7 }).tenureYears).toBe(7);
  });

  it("guards divide-by-zero for zero tenure and zero rate together", () => {
    const r = computeCashVsLoan({ ...DEFAULT_INPUTS, tenureYears: 0, loanRatePct: 0, expectedReturnPct: 0 });
    expect(Number.isFinite(r.deltaAfterTax)).toBe(true);
    expect(r.months).toBe(12);
  });
});

describe("corpusByYear", () => {
  it("returns one finite row per year up to the tenure", () => {
    const rows = corpusByYear(DEFAULT_INPUTS);
    expect(rows).toHaveLength(DEFAULT_INPUTS.tenureYears);
    expect(rows[rows.length - 1].year).toBe(DEFAULT_INPUTS.tenureYears);
    for (const row of rows) {
      expect(Number.isFinite(row.cash)).toBe(true);
      expect(Number.isFinite(row.loan)).toBe(true);
      expect(row.delta).toBeCloseTo(row.loan - row.cash, 3);
    }
  });
  it("final-year rows agree with the headline after-tax corpuses", () => {
    const r = computeCashVsLoan(DEFAULT_INPUTS);
    const last = corpusByYear(DEFAULT_INPUTS).at(-1)!;
    expect(last.cash).toBeCloseTo(r.corpusCashNet, 2);
    expect(last.loan).toBeCloseTo(r.corpusLoanNet, 2);
  });
});

describe("breakEvenReturn (DESIGN §5)", () => {
  it("sits strictly between 0 and 100 and ties the two paths there", () => {
    const be = breakEvenReturn(DEFAULT_INPUTS);
    expect(be).toBeGreaterThan(0);
    expect(be).toBeLessThan(100);
    const atBe = computeCashVsLoan({ ...DEFAULT_INPUTS, expectedReturnPct: be });
    expect(Math.abs(atBe.deltaAfterTax) / DEFAULT_INPUTS.price).toBeLessThan(0.01);
  });
  it("returns NaN for the degenerate 100%-down case (no real break-even)", () => {
    expect(Number.isNaN(breakEvenReturn({ ...DEFAULT_INPUTS, downPct: 100 }))).toBe(true);
  });
  it("roughly tracks the loan rate for a tax-symmetric asset (debt)", () => {
    // With flat slab-rate tax applied to both paths, the tie is near the loan rate.
    const inp: Inputs = { ...DEFAULT_INPUTS, assetClass: "debt", loanRatePct: 10, slabPct: 30 };
    const be = breakEvenReturn(inp);
    expect(be).toBeGreaterThan(6);
    expect(be).toBeLessThan(14);
  });
});

describe("output-plausibility clamps (rate/return bounded to [0,100])", () => {
  it("clamps an absurd expected return to 100% — result stays finite and matches the clamp", () => {
    const absurd = computeCashVsLoan({ ...DEFAULT_INPUTS, expectedReturnPct: 999 });
    const clamped = computeCashVsLoan({ ...DEFAULT_INPUTS, expectedReturnPct: 100 });
    expect(Number.isFinite(absurd.deltaAfterTax)).toBe(true);
    expect(absurd.corpusLoanNet).toBeCloseTo(clamped.corpusLoanNet, 2);
  });
  it("clamps a negative loan rate to 0% (EMI = principal / months)", () => {
    const neg = computeCashVsLoan({ ...DEFAULT_INPUTS, loanRatePct: -5 });
    expect(neg.emi).toBeCloseTo(neg.loanPrincipal / neg.months, 2);
    expect(neg.totalInterest).toBeCloseTo(0, 2);
  });
});

describe("actor model (DESIGN §v2 — Actor dimension)", () => {
  it("resolveActor: slab-based actors take the user's slab; fixed-rate use their entity rate", () => {
    expect(actor("sal", 30).incomeRatePct).toBe(30);
    expect(actor("sal", 20).incomeRatePct).toBe(20); // slab-based tracks the input
    expect(actor("co").incomeRatePct).toBe(25.17); // fixed corp rate ignores slab
    expect(actor("llp").incomeRatePct).toBe(30);
    expect(actor("trust").incomeRatePct).toBe(0);
  });

  it("the 9 calc-1 actors are all present; only CTC is not applicable", () => {
    const ids = CASH_LOAN_ACTORS.map((a) => a.id);
    expect(ids).toEqual(["sal", "ctc", "se", "llp", "co", "hire", "driver", "trust", "dealer"]);
    expect(CASH_LOAN_ACTORS.find((a) => a.id === "ctc")!.applicable).toBe(false);
    expect(CASH_LOAN_ACTORS.filter((a) => !a.applicable)).toHaveLength(1);
  });

  it("salaried actor == v1 default (no actor passed) — backward compatible", () => {
    const v1 = computeCashVsLoan(DEFAULT_INPUTS);
    const sal = computeCashVsLoan(DEFAULT_INPUTS, actor("sal"));
    expect(sal.corpusLoanNet).toBeCloseTo(v1.corpusLoanNet, 6);
    expect(sal.corpusCashNet).toBeCloseTo(v1.corpusCashNet, 6);
    expect(sal.deltaAfterTax).toBeCloseTo(v1.deltaAfterTax, 6);
    expect(sal.interestShieldCorpus).toBe(0); // salaried gets no shield
  });

  it("company & LLP (deductible) loan-delta is STRICTLY greater than salaried's (same inputs)", () => {
    const sal = computeCashVsLoan(DEFAULT_INPUTS, actor("sal"));
    const co = computeCashVsLoan(DEFAULT_INPUTS, actor("co"));
    const llp = computeCashVsLoan(DEFAULT_INPUTS, actor("llp"));
    expect(co.interestShieldCorpus).toBeGreaterThan(0);
    expect(llp.interestShieldCorpus).toBeGreaterThan(0);
    expect(co.deltaAfterTax).toBeGreaterThan(sal.deltaAfterTax);
    expect(llp.deltaAfterTax).toBeGreaterThan(sal.deltaAfterTax);
  });

  it("a deductible high-rate actor's loan delta > a non-deductible actor's (same inputs)", () => {
    // hire (deductible, 30%) vs driver (non-deductible, slab) — identical everything else.
    const hire = computeCashVsLoan(DEFAULT_INPUTS, actor("hire"));
    const driver = computeCashVsLoan(DEFAULT_INPUTS, actor("driver"));
    expect(hire.deltaAfterTax).toBeGreaterThan(driver.deltaAfterTax);
  });

  it("trust (incomeRatePct 0) → Debt/FD gains are untaxed on BOTH paths", () => {
    const inp: Inputs = { ...DEFAULT_INPUTS, assetClass: "debt" };
    const trust = computeCashVsLoan(inp, actor("trust"));
    expect(trust.taxCash).toBe(0);
    expect(trust.taxLoan).toBe(0);
    // a slab actor on the same debt inputs IS taxed — proving the 0-rate is the cause.
    const sal = computeCashVsLoan(inp, actor("sal"));
    expect(sal.taxCash).toBeGreaterThan(0);
  });

  it("equity gain-tax == 12.5% LTCG regardless of actor (asset-based, not actor-rate)", () => {
    // Equity: the tax must NOT scale with the actor's income rate — company (25.17),
    // LLP (30) and salaried (30) all tax equity gains at 12.5% above the ₹1.25L exempt.
    for (const id of ["sal", "co", "llp", "trust", "hire"]) {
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
    // higher rate ⇒ higher cash-path tax on the same asset class.
    expect(llp.taxCash).toBeGreaterThan(co.taxCash);
  });

  it("yearlyInterest sums to the loan's total interest and is zero at 0% rate", () => {
    const r = computeCashVsLoan(DEFAULT_INPUTS);
    const yi = yearlyInterest(r.loanPrincipal, DEFAULT_INPUTS.loanRatePct, r.months);
    expect(yi).toHaveLength(DEFAULT_INPUTS.tenureYears);
    expect(yi.reduce((a, b) => a + b, 0)).toBeCloseTo(r.totalInterest, 0);
    expect(yearlyInterest(1_600_000, 0, 60).every((x) => x === 0)).toBe(true);
  });

  it("corpusByYear final row agrees with the actor's headline (shield included)", () => {
    const co = actor("co");
    const r = computeCashVsLoan(DEFAULT_INPUTS, co);
    const last = corpusByYear(DEFAULT_INPUTS, co).at(-1)!;
    expect(last.loan).toBeCloseTo(r.corpusLoanNet, 2);
    expect(last.cash).toBeCloseTo(r.corpusCashNet, 2);
  });
});

describe("compareActors (per-actor ranked comparison)", () => {
  it("returns one row per selected actor, applicable ranked by delta desc, CTC last & not applicable", () => {
    const rows = compareActors(DEFAULT_INPUTS, ["sal", "ctc", "se", "co"]);
    expect(rows).toHaveLength(4);
    // CTC sinks to the bottom and carries no result.
    expect(rows.at(-1)!.actor.id).toBe("ctc");
    expect(rows.at(-1)!.applicable).toBe(false);
    expect(rows.at(-1)!.result).toBeNull();
    // Applicable rows are sorted by after-tax delta descending.
    const applicable = rows.filter((r) => r.applicable);
    for (let i = 1; i < applicable.length; i++) {
      expect(applicable[i - 1].result!.deltaAfterTax).toBeGreaterThanOrEqual(
        applicable[i].result!.deltaAfterTax,
      );
    }
    // The deductible company should out-rank the non-deductible salaried.
    const ids = applicable.map((r) => r.actor.id);
    expect(ids.indexOf("co")).toBeLessThan(ids.indexOf("sal"));
  });

  it("ranking is independent of the input id order", () => {
    const a = compareActors(DEFAULT_INPUTS, ["sal", "co", "se"]).map((r) => r.actor.id);
    const b = compareActors(DEFAULT_INPUTS, ["se", "sal", "co"]).map((r) => r.actor.id);
    expect(a).toEqual(b);
  });
});
