import { describe, expect, it } from "vitest";
import rentVsBuy from "./index";
import { emiFor } from "../core/loan-math";
import { buyingLeadWindow, simulate, type RentBuyParams } from "./paths";
import type { GlobalAssumptions } from "../core/types";

const G10: GlobalAssumptions = { startDate: "2026-04-01", horizonMonths: 120, inflationPct: 6, taxSlabPct: 30 };
const DEFAULTS: RentBuyParams = {
  homePrice: 8_000_000, downPaymentPct: 20, loanRatePct: 8.75, loanTenureMonths: 240, buyingCostPct: 7, upkeepPct: 0.5,
  sellingCostPct: 1, homeGrowthPct: 5, monthlyRent: 25_000, rentGrowthPct: 7, investReturnPct: 12,
};
const item = (r: ReturnType<typeof rentVsBuy.compute>, key: string) => r.breakdown.find((b) => b.key === key)!;

describe("rent vs buy paths", () => {
  describe("reference values worked by hand", () => {
    const run = simulate(DEFAULTS, 120);

    it("upfront = 20% down (₹16L) + 7% stamp duty and registration (₹5.6L) = ₹21.6L", () => {
      expect(run.upfront).toBeCloseTo(2_160_000, 6);
      expect(run.loanAmount).toBeCloseTo(6_400_000, 6);
    });

    it("EMI on ₹64L @ 8.75% for 20y is ₹56,557 (bank formula) and month 1 costs EMI + ₹3,333 upkeep", () => {
      expect(Math.round(run.emi)).toBe(56_557);
      expect(run.outflow[1]).toBeCloseTo(emiFor(6_400_000, 8.75, 240) + (8_000_000 * 0.005) / 12, 6);
    });

    it("home is worth ₹80L × 1.05^10 = ₹1.303Cr and the loan balance follows the closed form", () => {
      expect(run.homeValue).toBeCloseTo(8_000_000 * Math.pow(1.05, 10), 4);
      const r = 0.0875 / 12;
      const growth = Math.pow(1 + r, 120);
      expect(run.loanBalance).toBeCloseTo(6_400_000 * growth - (run.emi * (growth - 1)) / r, 2);
      expect(run.buyExit).toBeCloseTo(run.homeValue * 0.99 - run.loanBalance + run.buySideCorpus, 4);
    });

    it("rent in year 3 is ₹25,000 × 1.07² and total rent over 10 years is the growing-annuity sum", () => {
      const rentPaid = 25_000 * 12 * ((Math.pow(1.07, 10) - 1) / 0.07);
      expect(run.rentPaid).toBeCloseTo(rentPaid, 2);
    });
  });

  it("equal cash: with no growth, no interest and no costs, both paths end with exactly the money put in", () => {
    const flat: RentBuyParams = { ...DEFAULTS, loanRatePct: 0, buyingCostPct: 0, upkeepPct: 0, sellingCostPct: 0, homeGrowthPct: 0, monthlyRent: 0, rentGrowthPct: 0, investReturnPct: 0 };
    const run = simulate(flat, 240);
    const paidIn = run.outflow.reduce((sum, x) => sum + x, 0);
    expect(paidIn).toBeCloseTo(8_000_000, 4);
    expect(run.buyExit).toBeCloseTo(8_000_000, 4);
    expect(run.rentExit).toBeCloseTo(8_000_000, 4);
  });

  it("renter's corpus at zero return = upfront + every month's (budget − rent)", () => {
    const run = simulate({ ...DEFAULTS, investReturnPct: 0 }, 120);
    const paidIn = run.outflow.reduce((sum, x) => sum + x, 0);
    expect(run.rentExit).toBeCloseTo(paidIn - run.rentPaid, 2);
  });

  it("when rent overtakes the owner's monthly cost the buyer invests the difference", () => {
    const run = simulate({ ...DEFAULTS, monthlyRent: 55_000 }, 120);
    expect(run.buySideInvested).toBeGreaterThan(0);
    expect(run.outflow[120]).toBeCloseTo(55_000 * Math.pow(1.07, 9), 4);
  });

  it("lead window starts at the first whole year buying leaves more cash", () => {
    const p = { ...DEFAULTS, monthlyRent: 45_000, investReturnPct: 8 };
    const year = buyingLeadWindow(p).fromYear!;
    expect(year).toBeGreaterThan(1);
    const at = simulate(p, year * 12);
    const before = simulate(p, (year - 1) * 12);
    expect(at.buyExit).toBeGreaterThan(at.rentExit);
    expect(before.buyExit).toBeLessThanOrEqual(before.rentExit);
  });

  it("reports both ends when the lead flips back to renting after the loan is repaid", () => {
    const p = { ...DEFAULTS, homeGrowthPct: 3, monthlyRent: 60_000, rentGrowthPct: 0, investReturnPct: 10 };
    const { fromYear, toYear } = buyingLeadWindow(p);
    expect([fromYear, toYear]).toEqual([5, 17]);
    const after = simulate(p, 18 * 12);
    expect(after.buyExit).toBeLessThanOrEqual(after.rentExit);
  });

  it("a loan shorter than the stay: interest = EMI × n − principal, then the buyer invests rent − upkeep", () => {
    const run = simulate({ ...DEFAULTS, loanTenureMonths: 60 }, 120);
    expect(run.loanBalance).toBe(0);
    expect(run.interestPaid).toBeCloseTo(run.emi * 60 - 6_400_000, 2);
    expect(run.buySideInvested).toBeGreaterThan(0);
  });

  it("stays finite at the edges: no loan, zero price, zero horizon, loan shorter than the stay", () => {
    for (const p of [{ ...DEFAULTS, downPaymentPct: 100 }, { ...DEFAULTS, homePrice: 0 }, { ...DEFAULTS, loanTenureMonths: 12 }, { ...DEFAULTS, homeGrowthPct: -20 }]) {
      for (const months of [0, 1, 360]) {
        const run = simulate(p, months);
        expect(Number.isFinite(run.buyExit) && Number.isFinite(run.rentExit)).toBe(true);
        expect(run.outflow).toHaveLength(months + 1);
        expect(run.loanBalance).toBeGreaterThanOrEqual(0);
      }
    }
    expect(simulate({ ...DEFAULTS, loanTenureMonths: 12 }, 24).loanBalance).toBe(0);
  });
});

describe("rent vs buy calculator (default path)", () => {
  const buy = rentVsBuy.compute({}, G10);
  const rent = rentVsBuy.compute({ path: "rent" }, G10);

  it("defaults (₹80L home, ₹25,000 rent, 10 years): renting ahead by ₹45.62L, within sane bounds", () => {
    expect(item(buy, "verdict").value).toBe("Renting is ahead by ₹45.62L after 10 years");
    expect(Math.round(item(buy, "buyExit").value as number)).toBe(8_388_043); // reproduced by an independent loop in review
    expect(Math.round(item(buy, "rentExit").value as number)).toBe(12_949_616);
    expect(item(buy, "verdictAfterTax").value).toBe("Renting is ahead by ₹41.64L after 10 years");
    expect(item(buy, "buyingAheadFrom").label).toBe("Buying is ahead if you stay (at 12% investment return)");
    expect(item(rent, "verdict").value).toBe(item(buy, "verdict").value);
    const buyExit = item(buy, "buyExit").value as number;
    const rentExit = item(buy, "rentExit").value as number;
    // Plausibility: the buyer walks away with more than the down payment and less than the home's value;
    // the renter's corpus is below what the total cash would make at 12% from day one.
    expect(buyExit).toBeGreaterThan(1_600_000);
    expect(buyExit).toBeLessThan(8_000_000 * Math.pow(1.05, 10));
    expect(rentExit).toBeGreaterThan(buy.summary.totalInvested - (item(rent, "rentPaid").value as number));
    expect(rentExit).toBeLessThan(buy.summary.totalInvested * Math.pow(1.12, 10));
    expect(item(buy, "buyingAheadFrom").value).toBe("Not within 30 years");
  });

  it("both paths pay out exactly the same cash each month", () => {
    const outflows = (r: typeof buy) => r.cashflows.filter((c) => c.kind !== "exit").map((c) => [c.month, c.amount]);
    expect(outflows(buy)).toEqual(outflows(rent));
    expect(buy.summary.totalInvested).toBeCloseTo(rent.summary.totalInvested, 6);
  });

  it("each card reports its own path: exit cash, timeline, risk and liquidity", () => {
    expect(buy.summary.moneyReceived).toBeCloseTo(item(buy, "buyExit").value as number, 4);
    expect(rent.summary.moneyReceived).toBeCloseTo(item(buy, "rentExit").value as number, 4);
    expect(buy.timeline[0].value).toBeCloseTo(1_600_000, 6);
    expect(rent.timeline[0].value).toBeCloseTo(2_160_000, 6);
    expect([buy.summary.risk, buy.summary.liquidityDays]).toEqual(["medium", 90]);
    expect([rent.summary.risk, rent.summary.liquidityDays]).toEqual(["high", 3]);
  });

  it("tax layer: 12.5% on the home's gain for the buyer, 12.5% above ₹1.25L on equity gains for the renter", () => {
    const run = simulate(DEFAULTS, 120);
    const homeGain = run.homeValue * 0.99 - 8_000_000 * 1.07;
    expect(item(buy, "exitTax").value).toBeCloseTo(homeGain * 0.125, 2);
    expect(item(rent, "exitTax").value).toBeCloseTo((run.rentCorpus - run.rentInvested - 125_000) * 0.125, 2);
    expect(buy.afterTax.summary.moneyReceived).toBeCloseTo(buy.summary.moneyReceived - (item(buy, "exitTax").value as number), 4);
  });

  it("high rent flips the verdict to buying", () => {
    const r = rentVsBuy.compute({ monthlyRent: 60_000, investReturnPct: 7 }, { ...G10, horizonMonths: 180 });
    expect(item(r, "verdict").value).toMatch(/^Buying is ahead by ₹.* after 15 years$/);
    expect(item(r, "buyingAheadFrom").value).toMatch(/years? or more$|^Only between/);
  });

  it("says so when the lead is only a window", () => {
    const r = rentVsBuy.compute({ homeGrowthPct: 3, monthlyRent: 60_000, rentGrowthPct: 0, investReturnPct: 10 }, G10);
    expect(item(r, "buyingAheadFrom").value).toBe("Only between 5 and 17 years");
  });

  it("short stays are taxed as short-term: home gain at the slab under 2 years, equity at 20% within a year", () => {
    const g = { ...G10, horizonMonths: 12 };
    const run = simulate({ ...DEFAULTS, homeGrowthPct: 20 }, 12);
    const buyShort = rentVsBuy.compute({ homeGrowthPct: 20 }, g);
    const homeGain = run.homeValue * 0.99 - 8_000_000 * 1.07;
    expect(homeGain).toBeGreaterThan(0);
    expect(item(buyShort, "exitTax").value).toBeCloseTo(homeGain * 0.3, 2);
    const rentShort = rentVsBuy.compute({ path: "rent" }, g);
    const base = simulate(DEFAULTS, 12);
    expect(item(rentShort, "exitTax").value).toBeCloseTo((base.rentCorpus - base.rentInvested) * 0.2, 2);
    // The slab only touches the tax layer.
    expect(rentVsBuy.compute({ homeGrowthPct: 20 }, { ...g, taxSlabPct: 5 }).summary).toEqual(buyShort.summary);
  });

  it("warns when the sale does not cover the loan", () => {
    const r = rentVsBuy.compute({ homeGrowthPct: -20 }, G10);
    expect(r.warnings.join(" ")).toMatch(/sale does not cover the loan: you pay ₹/);
    expect(r.cashflows.at(-1)!.label).toBe("Paid to close the loan after the sale");
  });

  it("taxes the buyer's side investments too", () => {
    const run = simulate({ ...DEFAULTS, monthlyRent: 80_000 }, 120);
    const r = rentVsBuy.compute({ monthlyRent: 80_000 }, G10);
    const homeGain = run.homeValue * 0.99 - 8_000_000 * 1.07;
    const sideGain = run.buySideCorpus - run.buySideInvested;
    expect(sideGain).toBeGreaterThan(125_000);
    expect(item(r, "exitTax").value).toBeCloseTo(homeGain * 0.125 + (sideGain - 125_000) * 0.125, 2);
  });

  it("stays valid at 1-year and 25-year horizons on both paths", () => {
    for (const horizonMonths of [12, 300]) {
      for (const path of ["buy", "rent"]) {
        const r = rentVsBuy.compute({ path }, { ...G10, horizonMonths });
        expect(r.timeline).toHaveLength(horizonMonths + 1);
        expect(r.afterTax.summary.totalGain).toBeLessThanOrEqual(r.summary.totalGain + 1);
      }
    }
  });

  it("rejects an out-of-range input", () => {
    expect(() => rentVsBuy.compute({ downPaymentPct: 150 }, G10)).toThrow(/downPaymentPct/);
    expect(() => rentVsBuy.compute({ homePrice: 0 }, G10)).toThrow(/homePrice/);
  });
});
