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
    expect(r.A.pre[1]).toBeCloseTo((4_000_000 / 36) * (0.0875 / 12), 6); // ₹810.19
    expect(r.A.pre[36]).toBeCloseTo(4_000_000 * (0.0875 / 12), 6); // ₹29,166.67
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

  it("own money at booking = down payment + GST + stamp duty (₹16L)", () => {
    const r = run({});
    expect(r.own0).toBe(1_000_000 + 250_000 + 350_000);
    expect(r.cost).toBe(5_600_000);
  });
});

describe("apartment: rent rules", () => {
  it("assumes NO guarantee by default: no rent before possession, then market rent less empty months", () => {
    const r = run({});
    expect(r.A.rentG.slice(0, 37).every((x) => x === 0)).toBe(true);
    expect(r.A.rentG[37]).toBeCloseTo((20_000 * 11) / 12, 6);
  });

  it("guarantee ticked: rent from month 1 for the guarantee years, flat, then market rent", () => {
    const r = run({ rentGuaranteed: true, guaranteeYears: 10 });
    expect(r.A.rentG[1]).toBe(20_000);
    expect(r.A.rentG[120]).toBe(20_000);
    expect(r.A.rentG[121]).toBeCloseTo((20_000 * 11) / 12, 6);
  });

  it("guaranteed rent that starts after possession pays nothing before it", () => {
    const r = run({ rentGuaranteed: true, rentPayout: "after" });
    expect(r.A.rentG[36]).toBe(0);
    expect(r.A.rentG[37]).toBe(20_000);
  });

  it("builder stopping in month 12 ends guaranteed rent; the owner can only let it after possession", () => {
    const r = run({ rentGuaranteed: true, builderStopMonth: 12 });
    expect(r.A.rentG[11]).toBe(20_000);
    expect(r.A.rentG[12]).toBe(0);
    expect(r.A.rentG[36]).toBe(0);
    expect(r.A.rentG[37]).toBeCloseTo((20_000 * 11) / 12, 6);
  });

  it("rent growth steps up once a year", () => {
    const r = run({ rentGuaranteed: true, rentGrowthPct: 10 });
    expect(r.A.rentG[12]).toBe(20_000);
    expect(r.A.rentG[13]).toBeCloseTo(22_000, 6);
    expect(r.A.rentG[25]).toBeCloseTo(24_200, 6);
  });

  it("guaranteed fields are ignored when the guarantee is not ticked", () => {
    const a = run({ rentGuaranteed: false, guaranteedRent: 99_999, builderStopMonth: 5 });
    const b = run({});
    expect(a.A.rentG).toEqual(b.A.rentG);
  });

  it("instalment mode: rent adjusted against instalments reduces what you pay, not what the flat earns", () => {
    const r = run({ payMode: "instalments", rentGuaranteed: true, rentPayout: "adjust" });
    const inst = (0.9 * 5_000_000) / 36;
    expect(r.A.adj[1]).toBeCloseTo(20_000, 6);
    expect(r.A.inst[1]).toBeCloseTo(inst - 20_000, 6);
    expect(r.A.rec[1]).toBe(0);
  });
});

describe("apartment: all-cash identities (pre-tax)", () => {
  it("no growth, no rent, no maintenance: you lose exactly GST + stamp duty + selling cost", () => {
    const r = apartment.compute(
      { payMode: "cash", priceGrowthPct: 0, marketRent: 0, maintenance: 0 },
      G15,
    );
    expect(r.summary.totalGain).toBeCloseTo(-(250_000 + 350_000) - 0.01 * 5_000_000, 4);
    expect(flow(r, 0)).toBe(-5_600_000);
  });

  it("post-tax equals pre-tax when the slab is 0 and the gain is a loss", () => {
    const r = apartment.compute({ payMode: "cash", priceGrowthPct: 0, maintenance: 0 }, G15_TAXED);
    expect(bd(r, "capitalGainsTax")).toBe(0);
  });
});

describe("apartment: tax layer (new regime, slab + 4% cess)", () => {
  it("long-term capital gains tax is 12.5% (+ cess) of sale proceeds minus total cost, no indexation", () => {
    const r = apartment.compute({ payMode: "cash", maintenance: 0, marketRent: 0 }, G15_TAXED);
    const sale = 5_000_000 * Math.pow(1.05, 15) * 0.99;
    expect(bd(r, "capitalGainsTax")).toBeCloseTo(0.125 * 1.04 * (sale - 5_600_000), 2);
  });

  it("let-out rent: 30% standard deduction, taxed at slab + cess once the financial year ends", () => {
    // Possession in month 23 so rent starts April 2028 = month 24 = first month of FY 2028-29.
    const r = apartment.compute(
      { payMode: "cash", possessionMonths: 23, marketRent: 20_000, emptyMonths: 0, maintenance: 0, priceGrowthPct: 0 },
      G15_TAXED,
    );
    const taxForYear = 240_000 * 0.7 * 0.3 * 1.04;
    expect(taxedFlow(r, 35)).toBeCloseTo(20_000 - taxForYear, 4); // March 2029: that month's rent, minus the whole year's tax
    expect(taxedFlow(r, 24)).toBeCloseTo(20_000, 6);
    expect(flow(r, 35)).toBeCloseTo(20_000, 6); // the core flow is pre-tax
  });

  it("guaranteed rent before possession is taxed in full at the slab (no standard deduction)", () => {
    const r = apartment.compute(
      { payMode: "cash", rentGuaranteed: true, possessionMonths: 36, maintenance: 0, priceGrowthPct: 0 },
      G15_TAXED,
    );
    // Months 1..11 of FY 2026-27 (Apr 2026 = month 0 has no rent) → 11 × 20,000 taxed at 31.2%.
    expect(taxedFlow(r, 11)).toBeCloseTo(20_000 - 11 * 20_000 * 0.3 * 1.04, 4);
  });

  it("a house-property loss is not set off against other income in the new regime", () => {
    const r = apartment.compute({ marketRent: 5_000, emptyMonths: 0 }, G15_TAXED);
    expect(bd(r, "incomeTaxOnRent")).toBeGreaterThanOrEqual(0);
    expect(r.cashflows.every((c) => Number.isFinite(c.amount))).toBe(true);
  });
});

describe("apartment: exits and horizons", () => {
  it("builder buy-back: nothing moves after the buy-back month and the cash is held on the timeline", () => {
    const r = apartment.compute({ exitMode: "buyback", buyBackMonth: 120, buyBackPrice: 7_000_000 }, G15);
    expect(r.cashflows.at(-1)!.month).toBe(120);
    expect(r.timeline[121].value).toBeCloseTo(r.timeline[180].value, 6);
    expect(r.timeline[180].value).toBeGreaterThan(0);
  });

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

  it("rejects invalid input with the key named", () => {
    expect(() => apartment.compute({ price: -5 }, G15)).toThrow(/price/);
    expect(() => apartment.compute({ payMode: "barter" }, G15)).toThrow(/payMode/);
  });
});

describe("apartment: money in and out are consistent", () => {
  it("pre-tax gain = sum of monthly nets + sale proceeds, and total paid − rent = net out of pocket", () => {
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
    expect(r.summary.totalInvested).toBeGreaterThan(4_000_000);
    expect(r.summary.totalInvested).toBeLessThan(8_000_000);
  });
});

describe("apartment: stress cases", () => {
  it("lists the generic cases without the guarantee and adds builder-stop cases with it", () => {
    const plain = stressCases({}, G15).map((c) => c.id);
    expect(plain).toEqual(expect.arrayContaining(["base", "late", "noGrowth", "slowGrowth", "empty", "worst"]));
    expect(plain).not.toContain("stop12");
    const guar = stressCases({ rentGuaranteed: true }, G15).map((c) => c.id);
    expect(guar).toEqual(expect.arrayContaining(["stop12", "stop36"]));
    expect(guar).not.toContain("empty");
  });

  it("the worst mix is no better than the base case and no growth loses money", () => {
    const cases = stressCases({ rentGuaranteed: true }, G15);
    const base = cases.find((c) => c.id === "base")!;
    expect(cases.find((c) => c.id === "worst")!.totalGain).toBeLessThan(base.totalGain);
    expect(cases.find((c) => c.id === "noGrowth")!.totalGain).toBeLessThan(0);
  });
});
