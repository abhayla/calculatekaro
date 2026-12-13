import { describe, expect, it } from "vitest";
import apartment from "./index";
import { runApartment } from "./engine";
import { toParams } from "./params";
import { stressCases } from "./stress";
import { defaultsFor } from "../core/schema-validation";
import { standardResultViolations } from "../core/contract-check";
import type { GlobalAssumptions, InputValues } from "../core/types";

/** Start in April so financial years line up with months 0, 12, 24… */
const G15: GlobalAssumptions = { startDate: "2026-04-01", horizonMonths: 180, inflationPct: 6, taxSlabPct: 0 };
const G15_TAXED: GlobalAssumptions = { ...G15, taxSlabPct: 30 };

const run = (over: InputValues, g: GlobalAssumptions = G15) =>
  runApartment(toParams({ ...defaultsFor(apartment.schema), ...over }), g);
const flow = (r: ReturnType<typeof apartment.compute>, month: number) =>
  r.cashflows.filter((c) => c.month === month).reduce((s, c) => s + c.amount, 0);
const taxedFlow = (r: ReturnType<typeof apartment.compute>, month: number) =>
  r.afterTax.cashflows.filter((c) => c.month === month).reduce((s, c) => s + c.amount, 0);
const bd = (r: ReturnType<typeof apartment.compute>, key: string) => r.breakdown.find((b) => b.key === key)!.value as number;

describe("apartment: loan reference values", () => {
  it("EMI on ₹40L at 8.75% for 20 years is ₹35,348 (standard EMI formula, bank calculators)", () => {
    const r = run({});
    const i = 0.0875 / 12;
    const expected = (4_000_000 * i * Math.pow(1 + i, 240)) / (Math.pow(1 + i, 240) - 1);
    expect(r.emi).toBeCloseTo(expected, 6);
    expect(Math.round(r.emi)).toBe(35_348);
  });

  it("pre-EMI is interest only on the amount the bank has paid out so far", () => {
    const r = run({});
    expect(r.A.pre[1]).toBeCloseTo((4_000_000 / 36) * (0.0875 / 12), 6);
    expect(r.A.pre[36]).toBeCloseTo(4_000_000 * (0.0875 / 12), 6);
    expect(r.A.emi[36]).toBe(0);
    expect(r.A.emi[37]).toBeCloseTo(r.emi, 6);
  });

  it("loan balance after 144 EMIs matches the closed-form amortisation (~₹24.34L)", () => {
    const r = run({});
    const i = 0.0875 / 12;
    const closed = 4_000_000 * Math.pow(1 + i, 144) - r.emi * ((Math.pow(1 + i, 144) - 1) / i);
    expect(r.A.bal[180]).toBeCloseTo(closed, 2);
    expect(Math.round(r.A.bal[180] / 1000)).toBe(2434);
  });

  it("own money at booking is the total price less the loan (₹16L)", () => {
    const r = run({});
    expect(r.own0).toBe(1_600_000);
    expect(r.cost).toBe(5_600_000);
  });

  it("a loan larger than the price is capped at the price", () => {
    const r = run({ loanAmount: 99_000_000 });
    expect(r.loan).toBe(5_600_000);
    expect(r.own0).toBe(0);
  });
});

describe("apartment: rent rules (the user's number is used as typed)", () => {
  it("assumes NO guarantee by default: no rent before possession, then exactly the typed rent", () => {
    const r = run({});
    expect(r.A.rentG.slice(0, 37).every((x) => x === 0)).toBe(true);
    expect(r.A.rentG[37]).toBe(20_000);
  });

  it("guarantee ticked: rent from month 1 and the same rent carries on after the guarantee ends", () => {
    const r = run({ rentGuaranteed: true, guaranteeYears: 10 });
    expect(r.A.rentG[1]).toBe(20_000);
    expect(r.A.rentG[120]).toBe(20_000);
    expect(r.A.guaranteed[120]).toBe(1);
    expect(r.A.rentG[121]).toBe(20_000);
    expect(r.A.guaranteed[121]).toBe(0);
  });

  it("the stress-only rentAfterPct field scales rent after the guarantee ends", () => {
    const r = run({ rentGuaranteed: true, guaranteeYears: 10, rentAfterPct: 50 });
    expect(r.A.rentG[120]).toBe(20_000);
    expect(r.A.rentG[121]).toBe(10_000);
  });

  it("rent starting after possession pays nothing before it", () => {
    const r = run({ rentGuaranteed: true, rentStart: "possession" });
    expect(r.A.rentG[36]).toBe(0);
    expect(r.A.rentG[37]).toBe(20_000);
  });

  it("rent growth steps up once a year", () => {
    const r = run({ rentGuaranteed: true, rentGrowthPct: 10 });
    expect(r.A.rentG[12]).toBe(20_000);
    expect(r.A.rentG[13]).toBeCloseTo(22_000, 6);
    expect(r.A.rentG[25]).toBeCloseTo(24_200, 6);
  });

  it("guarantee fields are ignored when the guarantee is not ticked", () => {
    const a = run({ rentGuaranteed: false, rentStart: "possession", guaranteeYears: 2, rentAfterPct: 10 });
    expect(a.A.rentG).toEqual(run({}).A.rentG);
  });
});

describe("apartment: exit price", () => {
  it("cash, no rent, no maintenance, exit at the price paid: you end exactly where you started", () => {
    const r = apartment.compute({ payMode: "cash", exitPrice: 5_600_000, rent: 0, maintenance: 0 }, G15);
    expect(r.summary.totalGain).toBeCloseTo(0, 6);
    expect(flow(r, 0)).toBe(-5_600_000);
    expect(flow(r, 180)).toBe(5_600_000);
  });

  it("the exit price is received in full, less only the loan still owed", () => {
    const r = run({ exitPrice: 9_000_000 });
    expect(r.saleNet).toBe(9_000_000);
    expect(r.proceedsNet).toBeCloseTo(9_000_000 - r.A.bal[180], 6);
  });

  it("the yearly growth it implies is shown against the total price", () => {
    expect(run({ exitPrice: 5_600_000 }).impliedGrowthPct).toBeCloseTo(0, 9);
    expect(run({}).impliedGrowthPct).toBeCloseTo((Math.pow(9_000_000 / 5_600_000, 1 / 15) - 1) * 100, 9);
  });

  it("the value timeline ends on the exit price less the loan owed", () => {
    const r = apartment.compute({}, G15);
    expect(r.timeline[180].value).toBeCloseTo(9_000_000 - run({}).A.bal[180], 4);
  });
});

describe("apartment: tax layer (new regime, slab + 4% cess)", () => {
  it("long-term capital gains tax is 12.5% (+ cess) of exit price minus the total price, no indexation", () => {
    const r = apartment.compute({ payMode: "cash", maintenance: 0, rent: 0 }, G15_TAXED);
    expect(bd(r, "capitalGainsTax")).toBeCloseTo(0.125 * 1.04 * (9_000_000 - 5_600_000), 2);
  });

  it("no capital gains tax on a loss", () => {
    const r = apartment.compute({ payMode: "cash", exitPrice: 4_000_000, maintenance: 0 }, G15_TAXED);
    expect(bd(r, "capitalGainsTax")).toBe(0);
  });

  it("let-out rent: 30% standard deduction, taxed at slab + cess once the financial year ends", () => {
    const r = apartment.compute({ payMode: "cash", possessionMonths: 23, maintenance: 0, exitPrice: 5_600_000 }, G15_TAXED);
    const taxForYear = 240_000 * 0.7 * 0.3 * 1.04;
    expect(taxedFlow(r, 35)).toBeCloseTo(20_000 - taxForYear, 4);
    expect(taxedFlow(r, 24)).toBeCloseTo(20_000, 6);
    expect(flow(r, 35)).toBeCloseTo(20_000, 6);
  });

  it("guaranteed rent before possession is taxed in full at the slab (no standard deduction)", () => {
    const r = apartment.compute({ payMode: "cash", rentGuaranteed: true, maintenance: 0, exitPrice: 5_600_000 }, G15_TAXED);
    expect(taxedFlow(r, 11)).toBeCloseTo(20_000 - 11 * 20_000 * 0.3 * 1.04, 4);
  });

  it("a house-property loss is not set off against other income in the new regime", () => {
    const r = apartment.compute({ rent: 5_000 }, G15_TAXED);
    expect(bd(r, "incomeTaxOnRent")).toBeGreaterThanOrEqual(0);
    expect(r.cashflows.every((c) => Number.isFinite(c.amount))).toBe(true);
  });
});

describe("apartment: horizons and validation", () => {
  it("a flat not yet handed over at the horizon still returns a valid result with a warning", () => {
    const r = apartment.compute({}, { ...G15, horizonMonths: 24 });
    expect(standardResultViolations(r)).toEqual([]);
    expect(r.warnings.join(" ")).toMatch(/possession/i);
  });

  it("works for 1-year and 25-year horizons", () => {
    for (const horizonMonths of [12, 300]) {
      const r = apartment.compute({}, { ...G15, horizonMonths });
      expect(standardResultViolations(r)).toEqual([]);
    }
  });

  it("rejects invalid input with the key named, and the retired keys", () => {
    expect(() => apartment.compute({ price: -5 }, G15)).toThrow(/price/);
    expect(() => apartment.compute({ payMode: "barter" }, G15)).toThrow(/payMode/);
    expect(() => apartment.compute({ gstPct: 5 }, G15)).toThrow(/gstPct/);
  });
});

describe("apartment: money in and out are consistent", () => {
  it("pre-tax gain = sum of monthly nets + exit proceeds, and total paid − rent = net out of pocket", () => {
    const r = run({ rentGuaranteed: true });
    const sumNet = r.A.net.reduce((a, b) => a + b, 0);
    expect(r.gainPreTax).toBeCloseTo(sumNet + r.proceedsNet, 4);
    expect(r.totals.paidIn - r.totals.backIn).toBeCloseTo(r.totals.pay - r.totals.rent, 4);
  });

  it("core totalGain is the pre-tax gain; the after-tax layer is that gain minus all taxes", () => {
    const r = apartment.compute({ rentGuaranteed: true }, G15_TAXED);
    expect(r.summary.totalGain).toBeCloseTo(bd(r, "gainPreTax"), 2);
    expect(r.afterTax.summary.totalGain).toBeCloseTo(bd(r, "gainPreTax") - bd(r, "incomeTaxOnRent") - bd(r, "capitalGainsTax"), 2);
  });

  it("the core result does not change with the tax slab", () => {
    const a = apartment.compute({ rentGuaranteed: true }, G15);
    const b = apartment.compute({ rentGuaranteed: true }, G15_TAXED);
    expect(b.summary).toEqual(a.summary);
    expect(b.cashflows).toEqual(a.cashflows);
  });

  it("default sample: plausible bounds on the default path (not a shape lock)", () => {
    const r = apartment.compute({}, G15);
    expect(r.summary.xirrPct).toBeGreaterThan(0);
    expect(r.summary.xirrPct).toBeLessThan(12);
    expect(r.summary.totalInvested).toBeGreaterThan(1_600_000);
    expect(r.summary.totalInvested).toBeLessThan(12_000_000);
  });
});

describe("apartment: stress cases", () => {
  it("lists the generic cases without the guarantee and adds builder-stop cases with it", () => {
    const plain = stressCases({}, G15).map((c) => c.id);
    expect(plain).toEqual(expect.arrayContaining(["base", "late", "paidPrice", "lowExit", "lowRent", "worst"]));
    expect(plain).not.toContain("stop12");
    const guar = stressCases({ rentGuaranteed: true }, G15).map((c) => c.id);
    expect(guar).toEqual(expect.arrayContaining(["stop12", "stop36"]));
    expect(guar).not.toContain("lowRent");
  });

  it("every bad case is no better than the base case, and the worst mix is the worst", () => {
    for (const inputs of [{}, { rentGuaranteed: true }] as InputValues[]) {
      const cases = stressCases(inputs, G15);
      const base = cases.find((c) => c.id === "base")!.totalGain;
      for (const c of cases) expect(c.totalGain).toBeLessThanOrEqual(base + 1e-6);
      const worst = cases.find((c) => c.id === "worst")!.totalGain;
      for (const c of cases) expect(worst).toBeLessThanOrEqual(c.totalGain + 1e-6);
    }
  });

  it("selling for what you paid loses money on the default loan path", () => {
    expect(stressCases({}, G15).find((c) => c.id === "paidPrice")!.totalGain).toBeLessThan(0);
  });
});

describe("apartment: schema stays simple", () => {
  const visible = (over: InputValues) => {
    const v = { ...defaultsFor(apartment.schema), ...over };
    return apartment.schema.filter((f) => !f.hidden && f.type !== "series" && (!f.showWhen || [f.showWhen.equals].flat().includes(v[f.showWhen.key] as string | boolean)));
  };
  it("shows at most 14 fields in any combination of choices", () => {
    for (const over of [{}, { rentGuaranteed: true }, { payMode: "cash" }, { payMode: "instalments", rentGuaranteed: true }] as InputValues[]) {
      expect(visible(over).length).toBeLessThanOrEqual(14);
    }
  });
  it("shows 12 fields at the defaults (loan, no guarantee), the limit in the simplicity rules", () => {
    expect(visible({}).length).toBe(12);
  });
});
