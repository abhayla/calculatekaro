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
  DEFAULT_INPUTS,
  RETURN_DEFAULT,
  EQUITY_EXEMPT,
  type Inputs,
} from "./cash-vs-loan";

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
