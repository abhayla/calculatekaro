import { describe, it, expect } from "vitest";
import {
  emi,
  wdvDepreciationTotal,
  wdvDepreciationSchedule,
  actorDepreciationSchedule,
  opexYear,
  opexTotal,
  computeScenario,
  actorTaxRate,
  actorLoanRatePct,
  actorBuyPrice,
  actorLoanAmount,
  actorBizFraction,
  ACTORS,
  DEFAULT_INPUTS,
  type Inputs,
} from "./car-finance";

const inp: Inputs = { ...DEFAULT_INPUTS };
const actor = (id: string) => {
  const a = ACTORS.find((x) => x.id === id);
  if (!a) throw new Error(`no actor ${id}`);
  return a;
};

describe("emi", () => {
  it("computes a standard amortized EMI", () => {
    expect(emi(1_500_000, 9.5, 72)).toBeCloseTo(27_390, -2); // ~₹27.4k
  });
  it("is zero with no principal or no months", () => {
    expect(emi(0, 9.5, 72)).toBe(0);
    expect(emi(1_500_000, 9.5, 0)).toBe(0);
  });
  it("treats zero rate as straight-line", () => {
    expect(emi(1_200_000, 0, 12)).toBeCloseTo(100_000, 0);
  });
});

describe("wdvDepreciationTotal (half-year in year 1)", () => {
  it("year 1 is half-rate", () => {
    // 1 year @ 15% half-rate on 20L = 7.5% = 1.5L
    expect(wdvDepreciationTotal(2_000_000, 15, 1)).toBeCloseTo(150_000, 0);
  });
  it("accumulates but never exceeds the base", () => {
    const t = wdvDepreciationTotal(2_000_000, 15, 6);
    expect(t).toBeGreaterThan(0);
    expect(t).toBeLessThan(2_000_000);
  });
});

describe("running costs", () => {
  it("by year 6 running cost exceeds year 1 (maintenance compounds past the insurance decline)", () => {
    expect(opexYear(inp, 6)).toBeGreaterThan(opexYear(inp, 1));
    expect(opexTotal(inp, 6)).toBeCloseTo([1, 2, 3, 4, 5, 6].reduce((a, y) => a + opexYear(inp, y), 0), 0);
  });
});

describe("actor registry", () => {
  it("has 9 distinct actors (Self-employed/HUF merged), each with at least one mode", () => {
    expect(ACTORS).toHaveLength(9);
    expect(new Set(ACTORS.map((a) => a.id)).size).toBe(9);
    for (const a of ACTORS) expect(a.modes.length).toBeGreaterThan(0);
    expect(ACTORS.find((a) => a.id === "huf")).toBeUndefined(); // merged into "se"
    expect(actor("se").name).toMatch(/Self-employed \/ HUF/);
  });
});

describe("computeScenario — CTC employer car", () => {
  it("nets only perquisite tax (5000×12×6×30% = ₹1,08,000; default car is 1462cc) at defaults", () => {
    const r = computeScenario(actor("ctc"), "ctc", inp, inp.years);
    expect(r.net).toBeCloseTo(108_000, 0);
    expect(r.acq).toBe(0);
  });
});

describe("computeScenario — cross-actor asymmetry (the product's value)", () => {
  const sal = computeScenario(actor("sal"), "loan", inp, inp.years);
  const co = computeScenario(actor("co"), "loan", inp, inp.years);
  const se = computeScenario(actor("se"), "loan", inp, inp.years);
  const hire = computeScenario(actor("hire"), "loan", inp, inp.years);
  const salCash = computeScenario(actor("sal"), "cash", inp, inp.years);

  it("more tax shields / ITC → cheaper: hire is cheapest; business beats salaried", () => {
    expect(hire.net).toBeLessThan(co.net); // hire recovers GST ITC + 30% depr
    expect(hire.net).toBeLessThan(se.net);
    expect(co.net).toBeLessThan(sal.net); // company shields beat salaried (no shields)
    expect(se.net).toBeLessThan(sal.net); // self-emp shields beat salaried
  });
  it("only hire recovers embedded GST as input credit", () => {
    expect(hire.itc).toBeGreaterThan(0);
    expect(sal.itc).toBe(0);
    expect(co.itc).toBe(0);
  });
  it("salaried carries the full GST as dead cost → costliest buy option", () => {
    expect(salCash.net).toBeGreaterThan(co.net);
    expect(salCash.net).toBeGreaterThan(hire.net);
  });
  it("effective interest = per-actor nominal·(1−taxRate) for a business loan; nominal for personal", () => {
    // self-emp nominal = 9.5 base + 1.0 premium = 10.5; slab 30% → 7.35
    expect(se.effRatePct).toBeCloseTo(10.5 * 0.7, 2);
    expect(sal.effRatePct).toBeCloseTo(9.5, 2); // salaried: no premium, no set-off
  });
});

describe("per-actor tax rate (dedicated, not global)", () => {
  const inp2: Inputs = { ...DEFAULT_INPUTS, slabPct: 30, corpPct: 25.17 };
  const a = (id: string) => actor(id);
  it("company uses the corporate rate; salaried/self-emp/HUF use the slab; LLP & hire flat 30%; trust exempt", () => {
    expect(actorTaxRate(a("co"), inp2)).toBeCloseTo(0.2517, 4);
    expect(actorTaxRate(a("sal"), inp2)).toBeCloseTo(0.3, 4);
    expect(actorTaxRate(a("se"), inp2)).toBeCloseTo(0.3, 4);
    expect(actorTaxRate(a("llp"), inp2)).toBeCloseTo(0.3, 4);
    expect(actorTaxRate(a("hire"), inp2)).toBeCloseTo(0.3, 4);
    expect(actorTaxRate(a("trust"), inp2)).toBe(0);
  });
  it("editing the global slab moves only slab-based actors, not the company", () => {
    const lower: Inputs = { ...inp2, slabPct: 20 };
    expect(actorTaxRate(a("sal"), lower)).toBeCloseTo(0.2, 4);
    expect(actorTaxRate(a("co"), lower)).toBeCloseTo(0.2517, 4); // unchanged
  });
});

describe("per-actor car-loan interest premium (risk tier, not entity)", () => {
  const inp2: Inputs = { ...DEFAULT_INPUTS, ratePct: 9.5 };
  it("salaried = base; business actors carry a premium; owner-driver highest", () => {
    expect(actorLoanRatePct(actor("sal"), inp2)).toBeCloseTo(9.5, 2);
    expect(actorLoanRatePct(actor("se"), inp2)).toBeCloseTo(10.5, 2);
    expect(actorLoanRatePct(actor("co"), inp2)).toBeCloseTo(10.0, 2);
    expect(actorLoanRatePct(actor("driver"), inp2)).toBeCloseTo(11.0, 2);
  });
});

describe("per-actor overrides (user edits one actor's tax/rate)", () => {
  it("actorTaxRate uses the per-actor override when present", () => {
    const inp2: Inputs = { ...DEFAULT_INPUTS, actorTaxPct: { co: 22 } };
    expect(actorTaxRate(actor("co"), inp2)).toBeCloseTo(0.22, 4); // override, not 25.17
    expect(actorTaxRate(actor("sal"), inp2)).toBeCloseTo(0.3, 4); // untouched actor → basis
  });
  it("actorLoanRatePct uses the per-actor override when present", () => {
    const inp2: Inputs = { ...DEFAULT_INPUTS, ratePct: 9.5, actorRatePct: { se: 12.5 } };
    expect(actorLoanRatePct(actor("se"), inp2)).toBeCloseTo(12.5, 2); // override
    expect(actorLoanRatePct(actor("co"), inp2)).toBeCloseTo(10.0, 2); // default base+premium
  });
});

describe("per-actor loan & business-use (default common, override per actor)", () => {
  it("actorLoanAmount defaults to the common loan; override applies per actor", () => {
    expect(actorLoanAmount(actor("co"), inp)).toBe(inp.loan);
    const o: Inputs = { ...inp, actorLoan: { co: 800_000 } };
    expect(actorLoanAmount(actor("co"), o)).toBe(800_000);
    expect(actorLoanAmount(actor("se"), o)).toBe(inp.loan); // untouched
  });
  it("actorBizFraction is 1 for non-business actors, the biz % for business actors", () => {
    expect(actorBizFraction(actor("sal"), inp)).toBe(1); // not a business actor
    expect(actorBizFraction(actor("co"), inp)).toBeCloseTo(inp.bizPct / 100, 4);
    const o: Inputs = { ...inp, actorBizPct: { co: 60 } };
    expect(actorBizFraction(actor("co"), o)).toBeCloseTo(0.6, 4);
    expect(actorBizFraction(actor("se"), o)).toBeCloseTo(inp.bizPct / 100, 4); // untouched
  });
  it("a per-actor business-use override changes only that actor's shields", () => {
    const lo: Inputs = { ...inp, actorBizPct: { co: 40 } };
    const coLo = computeScenario(actor("co"), "loan", lo, lo.years);
    const coHi = computeScenario(actor("co"), "loan", inp, inp.years);
    expect(coLo.depSaved).toBeLessThan(coHi.depSaved); // less business use → smaller shield
  });
});

describe("per-actor buy price (default identical, override per actor)", () => {
  it("defaults to the common price (every buyer same sticker = the honest finding)", () => {
    expect(actorBuyPrice(actor("co"), inp)).toBe(inp.price);
    expect(actorBuyPrice(actor("sal"), inp)).toBe(inp.price);
  });
  it("a per-actor override changes only that actor's net cost", () => {
    const base = computeScenario(actor("co"), "cash", inp, inp.years);
    const bumped: Inputs = { ...inp, actorPrice: { co: inp.price + 200_000 } };
    const co2 = computeScenario(actor("co"), "cash", bumped, bumped.years);
    const sal2 = computeScenario(actor("sal"), "cash", bumped, bumped.years);
    expect(actorBuyPrice(actor("co"), bumped)).toBe(inp.price + 200_000);
    expect(co2.net).toBeGreaterThan(base.net); // company costs more with a higher sticker
    expect(sal2.net).toBeCloseTo(computeScenario(actor("sal"), "cash", inp, inp.years).net, 0); // sal untouched
  });
});

describe("depreciation half-year rule is CONDITIONAL (180-day rule)", () => {
  it("full year-1 rate when used ≥180 days; half otherwise", () => {
    const half = wdvDepreciationSchedule(2_000_000, 15, 1); // default: half
    const full = wdvDepreciationSchedule(2_000_000, 15, 1, true); // ≥180 days
    expect(half[0]).toBeCloseTo(150_000, 0); // 7.5%
    expect(full[0]).toBeCloseTo(300_000, 0); // 15%
    expect(full[0]).toBeCloseTo(half[0] * 2, 0);
  });
  it("firstYearFullDep flows into the actor depreciation + a bigger year-1 shield", () => {
    const halfInp: Inputs = { ...inp, firstYearFullDep: false };
    const fullInp: Inputs = { ...inp, firstYearFullDep: true };
    const dHalf = actorDepreciationSchedule(actor("co"), halfInp, 6);
    const dFull = actorDepreciationSchedule(actor("co"), fullInp, 6);
    expect(dFull.perYear[0]).toBeGreaterThan(dHalf.perYear[0]);
    expect(dFull.total).toBeGreaterThan(dHalf.total);
  });
});

describe("GST-ITC on running costs for ITC actors", () => {
  it("hire/transport recovers GST on insurance + maintenance; salaried does not", () => {
    const hire = computeScenario(actor("hire"), "loan", inp, inp.years);
    const sal = computeScenario(actor("sal"), "loan", inp, inp.years);
    expect(hire.itcOpex).toBeGreaterThan(0);
    expect(sal.itcOpex).toBe(0);
  });
});

describe("depreciation schedule (15% WDV per year, half-year yr1)", () => {
  it("returns one entry per held year, year 1 at half-rate", () => {
    const s = wdvDepreciationSchedule(2_000_000, 15, 6);
    expect(s).toHaveLength(6);
    expect(s[0]).toBeCloseTo(150_000, 0); // 7.5% of 20L
    expect(s[1]).toBeCloseTo(277_500, 0); // 15% of remaining 18.5L
    expect(s.reduce((a, b) => a + b, 0)).toBeCloseTo(wdvDepreciationTotal(2_000_000, 15, 6), 0);
  });
  it("actorDepreciationSchedule: company depreciates ~59% over 6yrs; tax saved = total×rate", () => {
    const inp2: Inputs = { ...DEFAULT_INPUTS, price: 2_000_000, gstPct: 40, bizPct: 100 };
    const d = actorDepreciationSchedule(actor("co"), inp2, 6);
    expect(d.base).toBeCloseTo(2_000_000, 0); // no ITC → full price capitalised
    expect(d.total / d.base).toBeCloseTo(0.59, 1);
    expect(d.taxSaved).toBeCloseTo(d.total * 0.2517, 0); // company rate
    expect(d.perYear).toHaveLength(6);
  });
  it("non-depreciating actors (salaried) return an empty schedule", () => {
    const d = actorDepreciationSchedule(actor("sal"), DEFAULT_INPUTS, 6);
    expect(d.total).toBe(0);
    expect(d.perYear).toHaveLength(0);
  });
});

describe("commercial-registration delta — honest 'company pays more' model", () => {
  it("commercial (yellow-board) actors carry an insurance + registration delta", () => {
    const hire = computeScenario(actor("hire"), "loan", inp, inp.years);
    expect(hire.commercial).toBeGreaterThan(0);
  });
  it("a normal company office car is white-board — NO purchase/registration premium", () => {
    const co = computeScenario(actor("co"), "loan", inp, inp.years);
    const sal = computeScenario(actor("sal"), "cash", inp, inp.years);
    expect(co.commercial).toBe(0); // the 'company pays more for the same car' myth
    expect(sal.commercial).toBe(0);
  });
  it("lease does not apply a commercial delta (the lessor registers, not the lessee)", () => {
    const hireLease = computeScenario(actor("hire"), "lease", inp, inp.years);
    expect(hireLease.commercial).toBe(0);
  });
});

describe("computeScenario — presumptive (44AE owner-driver) claims no separate deductions", () => {
  const d = computeScenario(actor("driver"), "loan", inp, inp.years);
  it("no depreciation / interest / opex shields", () => {
    expect(d.depSaved).toBe(0);
    expect(d.intSaved).toBe(0);
    expect(d.opexSaved).toBe(0);
  });
});

describe("computeScenario — lease mode", () => {
  const coLease = computeScenario(actor("co"), "lease", inp, inp.years);
  const salLease = computeScenario(actor("sal"), "lease", inp, inp.years);
  it("has rental but no acquisition / resale / opportunity cost", () => {
    expect(coLease.rental).toBeGreaterThan(0);
    expect(coLease.acq).toBe(0);
    expect(coLease.resale).toBe(0);
    expect(coLease.opp).toBe(0);
  });
  it("business lessee deducts the rental; personal lessee does not", () => {
    expect(coLease.opexSaved).toBeGreaterThan(0);
    expect(salLease.opexSaved).toBe(0);
  });
});

describe("computeScenario — Sec 50 resale clawback", () => {
  it("applies only to depreciating actors (sale above WDV is taxed)", () => {
    const co = computeScenario(actor("co"), "loan", inp, inp.years);
    const sal = computeScenario(actor("sal"), "loan", inp, inp.years);
    expect(co.clawback).toBeGreaterThanOrEqual(0);
    expect(sal.clawback).toBe(0); // salaried never depreciated
  });
});

describe("computeScenario — TCS (Sec 206C(1F))", () => {
  it("1% on cars over ₹10L, fully credited back on the return (nets out)", () => {
    const r = computeScenario(actor("se"), "cash", inp, inp.years);
    expect(r.tcs).toBeCloseTo(20_000, 0); // 1% of 20L
    expect(r.tcsCredit).toBeCloseTo(r.tcs, 0);
  });
  it("no TCS on a car at or below ₹10L", () => {
    const cheap: Inputs = { ...inp, price: 900_000, loan: 600_000 };
    const r = computeScenario(actor("se"), "cash", cheap, cheap.years);
    expect(r.tcs).toBe(0);
  });
});

describe("computeScenario — dealer", () => {
  it("recovers full GST and lands far below a salaried buyer", () => {
    const dealer = computeScenario(actor("dealer"), "stock", inp, inp.years);
    const salCash = computeScenario(actor("sal"), "cash", inp, inp.years);
    expect(dealer.itc).toBeGreaterThan(0);
    expect(dealer.net).toBeLessThan(salCash.net);
  });
});

describe("input edge cases (review hardening — must never ship NaN or a phantom gain)", () => {
  it("zero tenure does not produce NaN (tenure floored to 1)", () => {
    const bad: Inputs = { ...inp, tenureMonths: 0 };
    const r = computeScenario(actor("se"), "loan", bad, bad.years);
    expect(Number.isFinite(r.net)).toBe(true);
    expect(Number.isFinite(r.interest)).toBe(true);
  });
  it("loan exceeding price is clamped — opportunity cost never goes negative", () => {
    const over: Inputs = { ...inp, loan: inp.price + 500_000 };
    const r = computeScenario(actor("se"), "loan", over, over.years);
    expect(r.opp).toBeGreaterThanOrEqual(0);
    expect(r.net).toBeGreaterThan(0);
    expect(Number.isFinite(r.net)).toBe(true);
  });
  it("zero hold years is floored to 1 (no zero-year division)", () => {
    const r = computeScenario(actor("se"), "loan", { ...inp, years: 0 }, 0);
    expect(Number.isFinite(r.net)).toBe(true);
    expect(r.net).toBeGreaterThan(0);
  });
});

describe("plausibility — every scenario nets a finite, domain-sane number", () => {
  it("all actor×mode nets are finite; buy-mode nets within (0, 4×price)", () => {
    for (const a of ACTORS) {
      for (const m of a.modes) {
        const r = computeScenario(a, m.key, inp, inp.years);
        expect(Number.isFinite(r.net)).toBe(true);
        if (m.key === "loan" || m.key === "cash") {
          expect(r.net).toBeGreaterThan(0);
          expect(r.net).toBeLessThan(inp.price * 4);
        }
      }
    }
  });
});
