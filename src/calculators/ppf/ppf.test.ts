import { createElement } from "react";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import fd from "../fd";
import sip from "../sip";
import swp from "../swp";
import cagr from "../cagr";
import { compareResults } from "../core/comparison";
import { addInstance, createWorkspace, parseWorkspace, runWorkspace, serializeWorkspace, updateInstance } from "../core/workspace";
import { InputValidationError, type GlobalAssumptions, type InputValues, type StandardResult } from "../core/types";
import { SMALL_SAVINGS_RATES, smallSavingsRate } from "../core/small-savings-constants";
import constantsText from "../core/small-savings-constants.ts?raw";
import ppf, { headlineFor, ppfRun } from "./index";
import PpfView from "./view";

afterEach(cleanup);

const G = (horizonMonths: number, over: Partial<GlobalAssumptions> = {}): GlobalAssumptions => ({ startDate: "2026-04-01", horizonMonths, inflationPct: 6, taxSlabPct: 30, ...over });
const G192 = G(192);
const RATE = { ratePct: 7.1 };
const run = (inputs: InputValues = {}, globals = G192): StandardResult => ppf.compute({ ...RATE, ...inputs }, globals);
const near = (actual: number, expected: number, tolerance = 1): void => expect(Math.abs(actual - expected)).toBeLessThan(tolerance);
const item = (r: StandardResult, key: string) => r.breakdown.find((b) => b.key === key)!;
const exitFlow = (r: StandardResult) => r.cashflows.find((c) => c.kind === "exit")!;
const deposits = (r: StandardResult) => r.cashflows.filter((c) => c.kind !== "exit");
const valueAt = (r: StandardResult, month: number) => r.timeline[month].value;
const rejection = (inputs: InputValues, globals = G192): string[] => {
  try {
    ppf.compute(inputs, globals);
  } catch (error) {
    if (error instanceof InputValidationError) return error.errors.map((e) => `${e.key}: ${e.message}`);
    throw error;
  }
  return [];
};

function renderView(inputs: InputValues = {}, globals = G192) {
  const full = { ...RATE, ...inputs };
  const result = ppf.compute(full, globals);
  return render(createElement(PpfView, { instanceName: "PPF 1", inputs: full, globals, result, peers: [], showTax: false, whatIf: () => [] }));
}

describe("PPF reference cases", () => {
  it("S2 reference A: ₹1,50,000 a year at 7.1% is ₹40,68,209 after 15 deposits (month 180), ₹1,60,650 after one year", () => {
    const ref = { source: "live run 2026-12-23: Groww maturity 40,68,209 (15 years, 1,50,000 a year, 7.1%); Calxo printed 40,68,209; CalculatorLib printed 40,68,209.23 on 31 March 2041" };
    expect(ref.source).toBeTruthy();
    const r = run();
    near(valueAt(r, 180), 4_068_209.22);
    near(valueAt(r, 12), 160_650);
    near(valueAt(r, 24), 332_706.15);
  });

  it("S3 reference B: ₹50,000 a year is ₹13,56,070 at month 180 and ₹15,05,901 at the payout", () => {
    const ref = { source: "live run 2026-12-23: Groww 13,56,070 (15 years, 50,000 a year, 7.1%)" };
    expect(ref.source).toBeTruthy();
    const r = run({ depositPerYear: 50_000 });
    near(valueAt(r, 180), 1_356_069.74);
    near(exitFlow(r).amount, 1_505_900.69);
  });

  it("S4 reference C: ₹1,00,000 a year with a 20-year term is ₹44,38,859 at month 240 and ₹48,61,118 at month 252 after 21 deposits; ₹1,50,000 gives ₹66,58,288 (Calxo)", () => {
    const ref = { source: "live run 2026-12-23: Groww 44,38,859 (20 years, 1,00,000 a year); Calxo printed 66,58,288 (20 years, 1,50,000 a year)" };
    expect(ref.source).toBeTruthy();
    const r = run({ depositPerYear: 100_000, termYears: "20" }, G(480));
    near(valueAt(r, 240), 4_438_858.78);
    near(exitFlow(r).amount, 4_861_117.75);
    expect(exitFlow(r).month).toBe(252);
    expect(deposits(r)).toHaveLength(21);
    near(item(r, "totalDeposited").value as number, 2_100_000);
    near(valueAt(run({ termYears: "20" }, G(480)), 240), 6_658_288.17);
  });

  it("S5 terms 25 and 30 at ₹1,50,000 a year: month 300 and 360 values match Calxo's printed figures; payout months 312 and 372", () => {
    const ref = { source: "Calxo printed 1,03,08,015 (25 years) and 1,54,50,910 (30 years) for 1,50,000 a year at 7.1%, read 2026-12-23" };
    expect(ref.source).toBeTruthy();
    near(valueAt(run({ termYears: "25" }, G(480)), 300), 10_308_014.97);
    near(valueAt(run({ termYears: "30" }, G(480)), 360), 15_450_910.59);
    expect(exitFlow(run({ termYears: "25" }, G(480))).month).toBe(312);
    expect(exitFlow(run({ termYears: "30" }, G(480))).month).toBe(372);
  });

  it("S1 defaults with an April start set explicitly: payout ₹45,17,702 on 1 April 2042 after 16 deposits of ₹1,50,000", () => {
    const ref = { source: "CalculatorLib printed 2026-12-23: after 16 deposits (24,00,000) the balance on 1 April 2042 is 45,17,702.09; Groww live 16 years 45,17,702" };
    expect(ref.source).toBeTruthy();
    const r = run();
    const plan = ppfRun(RATE, "2026-04-01");
    expect(plan.maturityMonth).toBe(192);
    expect(plan.payoutDate).toBe("1 April 2042");
    near(plan.payout, 4_517_702.07);
    near(exitFlow(r).amount, 4_517_702.07);
    expect(exitFlow(r).month).toBe(192);
    expect(deposits(r)).toHaveLength(16);
    near(item(r, "totalDeposited").value as number, 2_400_000);
    near(item(r, "interestEarned").value as number, 2_117_702.07);
    expect(r.warnings).toEqual([]);
    expect(headlineFor(RATE, "2026-04-01")).toBe("Your PPF pays ₹45,17,702 on 1 April 2042, all tax-free.");
  });

  it("S6 monthly deposits of ₹12,500 for 15 years: ₹39,44,599 at month 180, ₹43,80,435 at the payout, ₹1,37,268 less than once a year; closed-form month-12 check", () => {
    const ref = { source: "hand-derived: month 12 = 150000 + 12500 x (1+2+...+12) x 7.1 / 1200 = 155768.75 (twelve monthly interests on balances 12500, 25000, ... 150000); month 180 from an independent script" };
    expect(ref.source).toBeTruthy();
    const monthly = run({ payMode: "monthly" });
    near(valueAt(monthly, 12), 155_768.75);
    near(valueAt(monthly, 180), 3_944_599.22);
    near(exitFlow(monthly).amount, 4_380_434.52);
    expect(deposits(monthly)).toHaveLength(192);
    expect(new Set(deposits(monthly).map((c) => c.amount))).toEqual(new Set([-12_500]));
    near(exitFlow(run()).amount - exitFlow(monthly).amount, 137_267.56);
    expect(headlineFor({ ...RATE, payMode: "monthly" }, "2026-04-01")).toBe("Your PPF pays ₹43,80,435 on 1 April 2042, all tax-free.");
  });

  it("S38 the XIRR of the default result is 7.0952% (flows dated on the 1st of each month, actual days over 365)", () => {
    const ref = { source: "hand-derived: bisection of the net present value of 16 deposits of 150000 on 1 April each year and 4517702.07 on 1 April 2042" };
    expect(ref.source).toBeTruthy();
    expect(Math.abs(run().summary.xirrPct - 7.0952)).toBeLessThan(0.01);
  });
});

describe("PPF start month, calendar and terms", () => {
  it("S7 a start on 15 December 2026 (yearly): payout month 184 on 1 April 2042, 16 deposits, December interest on the lowest balance", () => {
    const g = G(192, { startDate: "2026-12-15" });
    const r = run({}, g);
    expect(ppfRun(RATE, "2026-12-15").maturityMonth).toBe(184);
    near(exitFlow(r).amount, 4_497_836.53);
    expect(exitFlow(r).month).toBe(184);
    expect(deposits(r)).toHaveLength(16);
    near(item(r, "totalDeposited").value as number, 2_400_000);
    near(valueAt(r, 1), 150_887.5);
    near(valueAt(r, 4), 153_550);
    expect(r.warnings).toEqual([]);
  });

  it("S8 a start on 10 March 2026 (yearly): payout on 1 April 2041 at month 181; the day of the start date changes nothing", () => {
    const march = ppfRun(RATE, "2026-03-10");
    expect(march.maturityMonth).toBe(181);
    expect(march.payoutDate).toBe("1 April 2041");
    near(march.payout, 4_490_386.96);
    expect(march.depositCount).toBe(16);
    near(ppfRun(RATE, "2026-12-01").payout, ppfRun(RATE, "2026-12-28").payout, 1e-9);
  });

  it("S9 a start on 15 December 2026 (monthly): 4 deposits in the first financial year, payout ₹40,86,567 at month 184 after 184 deposits", () => {
    const r = run({ payMode: "monthly" }, G(192, { startDate: "2026-12-15" }));
    near(valueAt(r, 1), 12_573.96);
    near(valueAt(r, 4), 50_739.58);
    near(exitFlow(r).amount, 4_086_566.73);
    expect(deposits(r)).toHaveLength(184);
    near(item(r, "totalDeposited").value as number, 2_300_000);
  });

  it("S10 rate 0: the payout equals the deposits, interest 0, XIRR 0, no NaN", () => {
    const r = run({ ratePct: 0 });
    near(exitFlow(r).amount, 2_400_000);
    near(item(r, "interestEarned").value as number, 0);
    expect(Math.abs(r.summary.xirrPct)).toBeLessThan(1e-6);
    expect(r.timeline.every((p) => Number.isFinite(p.value))).toBe(true);
    expect(headlineFor({ ratePct: 0 }, "2026-04-01")).toBe("Your PPF pays ₹24,00,000 on 1 April 2042, all tax-free.");
  });

  it("S13 every term: payout months 192, 252, 312, 372, 432 and the payouts and deposit totals of the hand model", () => {
    const expected: [string, number, number, number][] = [
      ["15", 192, 4_517_702.07, 2_400_000],
      ["20", 252, 7_291_676.63, 3_150_000],
      ["25", 312, 11_200_534.03, 3_900_000],
      ["30", 372, 16_708_575.25, 4_650_000],
      ["35", 432, 24_470_055.12, 5_400_000],
    ];
    for (const [term, month, payout, total] of expected) {
      const r = run({ termYears: term }, G(480));
      expect(exitFlow(r).month).toBe(month);
      near(exitFlow(r).amount, payout);
      near(valueAt(r, month), payout);
      near(item(r, "totalDeposited").value as number, total);
    }
  });

  it("S37 January and February 2027 starts: payout months 183 and 182, 16 deposits each", () => {
    const jan = ppfRun(RATE, "2027-01-10");
    const feb = ppfRun(RATE, "2027-02-10");
    expect(jan.maturityMonth).toBe(183);
    near(jan.payout, 4_495_353.34);
    expect(feb.maturityMonth).toBe(182);
    near(feb.payout, 4_492_870.15);
    expect(jan.depositCount).toBe(16);
    expect(feb.depositCount).toBe(16);
  });

  it("S41 monthly mode with a March start: one deposit in the first financial year, payout month 181, 181 deposits", () => {
    const plan = ppfRun({ ...RATE, payMode: "monthly" }, "2026-03-10");
    expect(plan.maturityMonth).toBe(181);
    expect(plan.depositCount).toBe(181);
    near(plan.totalDeposited, 2_262_500);
    near(plan.payout, 3_979_780.7);
    near(plan.values[1], 12_573.96);
  });

  it("S34 and S40 monthly mode with the other terms and a horizon cut", () => {
    near(run({ payMode: "monthly", termYears: "20" }, G(480)).cashflows.find((c) => c.kind === "exit")!.amount, 7_070_123.59);
    near(item(run({ payMode: "monthly", termYears: "20" }, G(480)), "totalDeposited").value as number, 3_150_000);
    near(exitFlow(run({ payMode: "monthly", termYears: "35" }, G(480))).amount, 23_726_547.76);
    near(exitFlow(run({ payMode: "monthly", termYears: "25" }, G(480))).amount, 10_860_212.79);
    near(exitFlow(run({ payMode: "monthly", termYears: "30" }, G(480))).amount, 16_200_895.61);
    near(item(run({ payMode: "monthly", termYears: "30" }, G(480)), "totalDeposited").value as number, 4_650_000);
    const cut = run({ payMode: "monthly" }, G(120));
    expect(exitFlow(cut).month).toBe(120);
    near(exitFlow(cut).amount, 2_162_363.05);
  });

  it("S36 rate 15 with monthly deposits and the minimum deposit of ₹500 in monthly mode (₹41.67 a month, not rounded)", () => {
    near(exitFlow(run({ payMode: "monthly", ratePct: 15 })).amount, 9_036_677.57);
    const small = run({ payMode: "monthly", depositPerYear: 500 });
    near(exitFlow(small).amount, 14_601.45);
    near(item(small, "totalDeposited").value as number, 8_000);
    expect(Math.abs(deposits(small)[0].amount + 500 / 12)).toBeLessThan(1e-9);
  });

  it("S43 rate 0 in monthly mode: the payout equals the deposits, no NaN", () => {
    const r = run({ payMode: "monthly", ratePct: 0 });
    near(exitFlow(r).amount, 2_400_000);
    expect(r.timeline.every((p) => Number.isFinite(p.value))).toBe(true);
  });

  it("S29 a start on 31 January 2027 gives the same figures as 1 January 2027 and every date is valid", () => {
    const a = run({}, G(192, { startDate: "2027-01-31" }));
    const b = run({}, G(192, { startDate: "2027-01-01" }));
    expect(a.cashflows.map((c) => c.amount)).toEqual(b.cashflows.map((c) => c.amount));
    expect(a.cashflows.every((c) => !Number.isNaN(Date.parse(c.date)))).toBe(true);
    expect(a.timeline.every((p) => !Number.isNaN(Date.parse(p.date)))).toBe(true);
  });

  it("S42 a leap-day start on 29 February 2028 pays like a February start (month 182, ₹44,92,870)", () => {
    const r = run({}, G(192, { startDate: "2028-02-29" }));
    expect(exitFlow(r).month).toBe(182);
    near(exitFlow(r).amount, 4_492_870.15);
    expect(r.cashflows.every((c) => !Number.isNaN(Date.parse(c.date)))).toBe(true);
  });

  it("S45 a start on 30 April 2026 gives the same figures as 1 April 2026 and every date is valid", () => {
    const a = run({}, G(192, { startDate: "2026-04-30" }));
    const b = run({});
    expect(a.cashflows.map((c) => c.amount)).toEqual(b.cashflows.map((c) => c.amount));
    expect(a.timeline.map((p) => p.value)).toEqual(b.timeline.map((p) => p.value));
    expect(a.timeline.every((p) => !Number.isNaN(Date.parse(p.date)))).toBe(true);
  });
});

describe("PPF fields and validation", () => {
  it("S11 deposit boundaries: 500 and 1,50,000 accepted; 499.99, 1,50,000.01, 0, blank and negative rejected with the shared messages", () => {
    near(exitFlow(run({ depositPerYear: 500 })).amount, 15_059.01);
    near(item(run({ depositPerYear: 500 }), "totalDeposited").value as number, 8_000);
    expect(rejection({ depositPerYear: 499.99 })).toEqual(["depositPerYear: must be at least 500"]);
    expect(rejection({ depositPerYear: 150_000.01 })).toEqual(["depositPerYear: must be at most 150000"]);
    expect(rejection({ depositPerYear: 0 })).toEqual(["depositPerYear: must be at least 500"]);
    expect(rejection({ depositPerYear: -1 })).toEqual(["depositPerYear: must be at least 500"]);
    expect(rejection({ depositPerYear: null })).toEqual(["depositPerYear: must be a finite number"]);
    expect(rejection({ depositPerYear: 150_000 })).toEqual([]);
  });

  it("S12 rate boundaries: 0 and 15 accepted; −0.01, 15.01 and blank rejected; a rate of 7.5 pays ₹46,88,705", () => {
    expect(rejection({ ratePct: 0 })).toEqual([]);
    expect(rejection({ ratePct: 15 })).toEqual([]);
    expect(rejection({ ratePct: -0.01 })).toEqual(["ratePct: must be at least 0"]);
    expect(rejection({ ratePct: 15.01 })).toEqual(["ratePct: must be at most 15"]);
    expect(rejection({ ratePct: null })).toEqual(["ratePct: must be a finite number"]);
    near(exitFlow(run({ ratePct: 7.5 })).amount, 4_688_705.28);
  });

  it("S30 select values outside the list are rejected: term 16, pay mode weekly", () => {
    expect(rejection({ termYears: "16" })).toEqual(["termYears: must be one of 15, 20, 25, 30, 35"]);
    expect(rejection({ payMode: "weekly" })).toEqual(["payMode: must be one of yearly, monthly"]);
  });

  it("S44 a term typed as a number (15, not the string 15) is rejected", () => {
    expect(rejection({ termYears: 15 })).toEqual(["termYears: must be one of 15, 20, 25, 30, 35"]);
  });

  it("S47 the help names the limit from the schema maximum, the rates entry is flat and found by the stale-rule check, and the default rate is the file's", () => {
    const byKey = Object.fromEntries(ppf.schema.map((f) => [f.key, f]));
    expect(byKey.depositPerYear.help).toContain("₹1.5 lakh");
    expect((byKey.depositPerYear as { max: number }).max).toBe(150_000);
    expect(byKey.ratePct.help).not.toMatch(/\d/);
    expect((byKey.ratePct as { default: number }).default).toBe(smallSavingsRate("ppf").ratePct);
    expect(constantsText).toMatch(/id:\s*"ppf"[^}]*?checkedOn:\s*"\d{4}-\d\d-\d\d"/s);
    expect(ppf.schema).toHaveLength(4);
    expect(ppf.schema.some((f) => "advanced" in f && f.advanced)).toBe(false);
  });
});

describe("PPF term against the horizon", () => {
  it("S14 horizon 10 years: the exit is at month 120 and equals the timeline (₹22,30,124), 10 deposits, the closing warning; the headline stays for the payout", () => {
    const r = run({}, G(120));
    expect(exitFlow(r).month).toBe(120);
    near(exitFlow(r).amount, 2_230_123.98);
    near(valueAt(r, 120), exitFlow(r).amount, 1e-6);
    expect(deposits(r)).toHaveLength(10);
    expect(r.warnings).toEqual(["PPF cannot normally be closed before it matures on 1 April 2042 (month 192 of the comparison). The figures stop at month 120 and show what the account is worth then. Set Years to look ahead to 16 or more to see the payout."]);
    near(item(r, "payout").value as number, 4_517_702.07);
    near(item(r, "totalDeposited").value as number, 2_400_000);
  });

  it("S15 horizon 20 years: the exit stays at month 192, the line is flat to month 240 and the held-as-cash warning shows", () => {
    const r = run({}, G(240));
    expect(exitFlow(r).month).toBe(192);
    near(valueAt(r, 240), 4_517_702.07);
    near(valueAt(r, 200), 4_517_702.07);
    expect(r.warnings).toEqual(["Your PPF pays out on 1 April 2042 (month 192 of the comparison), but you are comparing over 240 months. The money is held as cash and not invested again."]);
  });

  it("S16 horizon equal to the payout: no warning, the exit at month 192", () => {
    const r = run({}, G(192));
    expect(r.warnings).toEqual([]);
    expect(exitFlow(r).month).toBe(192);
  });

  it("S31 horizon of 1 year: one deposit, the exit at month 12 equals the timeline (₹1,60,650), the closing warning shows", () => {
    const r = run({}, G(12));
    expect(deposits(r)).toHaveLength(1);
    expect(exitFlow(r).month).toBe(12);
    near(exitFlow(r).amount, 160_650);
    near(valueAt(r, 12), 160_650, 1e-6);
    expect(r.warnings[0]).toContain("The figures stop at month 12");
    expect(r.warnings[0]).toContain("cannot normally be closed before it matures");
  });

  it("S32 a December start with a 10-year horizon: 11 deposits, the exit at month 120 equals the timeline (₹24,78,997 with uncredited interest), the warning names month 184", () => {
    const r = run({}, G(120, { startDate: "2026-12-15" }));
    expect(deposits(r)).toHaveLength(11);
    near(item(r, "totalDeposited").value as number, 2_400_000);
    near(exitFlow(r).amount, 2_478_996.86);
    near(valueAt(r, 120), exitFlow(r).amount, 1e-6);
    expect(r.warnings).toEqual(["PPF cannot normally be closed before it matures on 1 April 2042 (month 184 of the comparison). The figures stop at month 120 and show what the account is worth then. Set Years to look ahead to 16 or more to see the payout."]);
  });

  it("S33 the warning boundary: a gap of 11 months gives no warning, a gap of 12 months does", () => {
    expect(run({}, G(192, { startDate: "2026-03-10" })).warnings).toEqual([]);
    const twelve = run({}, G(204));
    expect(twelve.warnings).toHaveLength(1);
    expect(twelve.warnings[0]).toContain("held as cash");
  });

  it("S35 a 20-year term on the default 16-year horizon always warns that the payout is beyond the horizon", () => {
    const r = run({ termYears: "20" }, G(192));
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0]).toContain("on 1 April 2047 (month 252 of the comparison)");
    expect(r.warnings[0]).toContain("Set Years to look ahead to 21 or more");
    expect(ppf.manifest.defaultHorizonYears).toBe(16);
  });

  it("S21 the contract: H + 1 timeline points, sorted cashflows, negative deposits, one exit, risk low, liquidity from the payout month, non-empty breakdown", () => {
    const r = run();
    expect(r.timeline).toHaveLength(193);
    expect(r.cashflows.map((c) => c.month)).toEqual([...r.cashflows.map((c) => c.month)].sort((a, b) => a - b));
    expect(deposits(r).every((c) => c.amount < 0)).toBe(true);
    expect(r.cashflows.filter((c) => c.kind === "exit")).toHaveLength(1);
    expect(r.summary.risk).toBe("low");
    expect(r.summary.liquidityDays).toBe(Math.round((192 * 365.25) / 12));
    expect(r.summary.liquidityDays).toBe(5844);
    expect(r.breakdown.map((b) => b.key)).toEqual(["totalDeposited", "interestEarned", "payout", "payoutDate", "rateUsed", "tax"]);
    expect(item(r, "totalDeposited").label).toBe("Total you deposit, to the payout date");
    expect(item(r, "payout").label).toBe("PPF pays out, on the payout date");
    expect(item(r, "payoutDate").value).toBe("1 April 2042");
    expect(ppf.manifest.securitiesExposure).toBeFalsy();
    expect(ppf.manifest.standalone).toBeFalsy();
  });

  it("S22 extreme input: ₹1,50,000 a year at 15% for 35 years is ₹17,49,74,630 at month 432, all numbers finite", () => {
    const r = run({ ratePct: 15, termYears: "35" }, G(480));
    near(exitFlow(r).amount, 174_974_629.73);
    expect(exitFlow(r).month).toBe(432);
    expect(r.timeline.every((p) => Number.isFinite(p.value))).toBe(true);
    expect(Object.values(r.summary).every((v) => typeof v !== "number" || Number.isFinite(v))).toBe(true);
  });

  it("S19 tax: the after-tax figures equal the pre-tax ones and the tax row says tax-free and mentions the new regime", () => {
    const r = run();
    expect(r.afterTax.summary.totalGain).toBeCloseTo(r.summary.totalGain, 6);
    expect(r.afterTax.summary.xirrPct).toBeCloseTo(r.summary.xirrPct, 9);
    expect(r.afterTax.cashflows.map((c) => c.amount)).toEqual(r.cashflows.map((c) => c.amount));
    expect(item(r, "tax").value).toBe("Tax-free");
    expect(item(r, "tax").note).toContain("new regime");
    expect(item(r, "rateUsed").note).toContain("Rates as of 23 Dec 2026");
  });

  it("S20 with 6% inflation the real value of the payout is below the payout", () => {
    const r = run();
    expect(r.summary.realValue).toBeLessThan(r.summary.moneyReceived);
    expect(r.summary.realValue).toBeCloseTo(exitFlow(r).amount / Math.pow(1.06, 16), 4);
  });

  it("S27 the rates file holds the PPF rate with its source, quote and check date, and the quarter is named", () => {
    const entry = smallSavingsRate("ppf");
    expect(entry.id).toBe("ppf");
    expect(entry.ratePct).toBe(7.1);
    expect(entry.source).toMatch(/^https:\/\//);
    expect(entry.quote).toContain("Public Provident Fund Scheme 7.1");
    expect(entry.checkedOn).toMatch(/^\d{4}-\d\d-\d\d$/);
    expect(entry.quarter).toBe("October to December 2026");
    expect(SMALL_SAVINGS_RATES.map((e) => e.id)).toContain("ppf");
  });
});

describe("PPF page: headline, tiles, table and rates line", () => {
  it("S39 the default path as a visitor meets it (start 23 December 2026): headline ₹44,97,837, 16 deposits, tiles, no warning, liquidity 5,601 days", () => {
    const g = G(192, { startDate: "2026-12-23" });
    renderView({}, g);
    expect(screen.getByText("Your PPF pays ₹44,97,837 on 1 April 2042, all tax-free.")).toBeTruthy();
    expect(screen.getByText("That is after 16 yearly deposits.")).toBeTruthy();
    expect(screen.getByText("₹24,00,000")).toBeTruthy();
    expect(screen.getByText("₹20,97,837")).toBeTruthy();
    const r = ppf.compute({ ...RATE }, g);
    expect(r.warnings).toEqual([]);
    expect(r.summary.liquidityDays).toBe(5601);
    near(exitFlow(r).amount, 4_497_836.53);
  });

  it("S1 the page shows the payout once, in the headline, with two tiles and no breakdown list", () => {
    const { container } = renderView();
    const outsideTable = [...container.querySelector(".rv-view")!.children].filter((el) => !el.querySelector("table")).map((el) => el.textContent).join(" ");
    expect(outsideTable.match(/45,17,702/g)).toHaveLength(1);
    expect(screen.getByText("You deposit, to the payout date")).toBeTruthy();
    expect(screen.getByText("Interest you earn, to the payout date")).toBeTruthy();
    expect(screen.getByText("₹24,00,000")).toBeTruthy();
    expect(screen.getByText("₹21,17,702")).toBeTruthy();
    expect(screen.getByText("Assumes every deposit, including the first, is in your account by the 5th (PPF counts interest on the lowest balance from the 5th to the month end).")).toBeTruthy();
    expect(screen.getByText("PPF pays out 15 years after the end of the financial year you open it in.")).toBeTruthy();
  });

  it("S46 each displayed figure is rounded from its own unrounded value and the S1 figures are ₹45,17,702, ₹24,00,000 and ₹21,17,702", () => {
    const plan = ppfRun(RATE, "2026-04-01");
    expect(Math.round(plan.payout)).toBe(4_517_702);
    expect(Math.round(plan.totalDeposited)).toBe(2_400_000);
    expect(Math.round(plan.interest)).toBe(2_117_702);
  });

  it("S18 the Rates as of line gives the date, the quarter and the source; a changed rate also names the government rate", () => {
    renderView();
    expect(screen.getByText(/Rates as of 23 Dec 2026/)).toBeTruthy();
    expect(document.body.textContent).toContain("October to December 2026");
    expect(document.body.textContent).toContain("Ministry of Finance");
    cleanup();
    renderView({ ratePct: 7.5 });
    expect(screen.getByText("You are using 7.5%. The government rate as of 23 Dec 2026 is 7.1%.")).toBeTruthy();
  });

  it("S17 year-by-month table: a December 2026 start has a 1-month first year and an 11-month last year, each opens into at most 12 months", async () => {
    renderView({}, G(192, { startDate: "2026-12-15" }));
    const table = screen.getByRole("table", { name: /deposits, interest and balance by year/i });
    const buttons = within(table).getAllByRole("button");
    expect(buttons).toHaveLength(17);
    await userEvent.click(buttons[0]);
    expect(table.querySelectorAll("tr.rv-month")).toHaveLength(1);
    await userEvent.click(buttons[1]);
    expect(table.querySelectorAll("tr.rv-month").length).toBeLessThanOrEqual(13);
    await userEvent.click(buttons[buttons.length - 1]);
    const labels = [...table.querySelectorAll("tr.rv-month th")].map((th) => th.textContent ?? "");
    expect(labels.some((l) => l.startsWith("Dec 2026"))).toBe(true);
    expect(labels.some((l) => l.startsWith("Nov 2042"))).toBe(true);
    const lastYear = [...table.querySelectorAll("tr.rv-year")].at(-1)!;
    expect(lastYear.textContent).toMatch(/44,97,837/);
  });

  it("S28 mobile: the headline sits above the table (the phone audit and the scenario runner check 360px and 390px)", () => {
    renderView();
    const headline = screen.getByText(/Your PPF pays/);
    expect(headline.className).toContain("rv-headline");
    const table = screen.getByRole("table", { name: /deposits, interest and balance by year/i });
    expect(headline.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("S3 labels and units are plain: four fields, no advanced field", () => {
    const labels = ppf.schema.map((f) => f.label);
    expect(labels).toEqual(["Deposit each year", "How you deposit", "Account term", "Interest rate"]);
    const rate = ppf.schema.find((f) => f.key === "ratePct")!;
    expect("unit" in rate && rate.unit).toBe("% p.a.");
    const mode = ppf.schema.find((f) => f.key === "payMode") as { options: { value: string; label: string }[]; default: string };
    expect(mode.options).toEqual([{ value: "yearly", label: "Once a year" }, { value: "monthly", label: "Every month" }]);
    expect(mode.default).toBe("yearly");
    const term = ppf.schema.find((f) => f.key === "termYears") as { options: { value: string }[]; default: string };
    expect(term.options.map((o) => o.value)).toEqual(["15", "20", "25", "30", "35"]);
    expect(term.default).toBe("15");
  });
});

describe("PPF in the Workspace and Compare", () => {
  it("S23 two PPF cards (yearly and monthly) keep their own inputs: ₹45,17,702 and ₹43,80,435", () => {
    let ws = createWorkspace(new Date("2026-04-01"));
    ws = { ...ws, assumptions: { ...ws.assumptions, horizonYears: 16 } };
    ws = addInstance(addInstance(ws, "ppf"), "ppf");
    ws = updateInstance(ws, ws.instances[1].instanceId, { inputs: { payMode: "monthly" } });
    const runs = runWorkspace(ws);
    expect(runs).toHaveLength(2);
    expect(Math.round(exitFlow(runs[0].result!).amount)).toBe(4_517_702);
    expect(Math.round(exitFlow(runs[1].result!).amount)).toBe(4_380_435);
    expect(runs[0].instance.name).not.toBe(runs[1].instance.name);
  });

  it("S24 PPF next to an FD: the table fills with no n/a, both are low risk, and adding the FD leaves its typed amount and PPF's inputs alone", () => {
    let ws = createWorkspace(new Date("2026-04-01"));
    ws = { ...ws, assumptions: { ...ws.assumptions, horizonYears: 16 } };
    ws = addInstance(addInstance(ws, "fd"), "ppf");
    const runs = runWorkspace(ws);
    const fdRunResult = runs[0].result!;
    const ppfRunResult = runs[1].result!;
    expect(runs[1].instance.inputs).toEqual(ws.instances[1].inputs);
    expect(Math.round(fdRunResult.summary.totalInvested)).toBe(1_000_000);
    const cmp = compareResults([{ instanceId: "p", name: "PPF", result: ppfRunResult }, { instanceId: "f", name: "FD", result: fdRunResult }]);
    expect(cmp.metrics.every((m) => m.values.length === 2 && m.values.every((v) => !v.notApplicable))).toBe(true);
    expect(ppfRunResult.summary.risk).toBe("low");
    expect(fdRunResult.summary.risk).toBe("low");
  });

  it("S25 five cards: the table fills with no n/a for PPF, PPF is low risk with 5,844 days of liquidity", () => {
    const g = G192;
    const entries = [
      { instanceId: "p", name: "PPF", result: run({}, g) },
      { instanceId: "fd", name: "FD", result: fd.compute({ ratePct: 7.1, tenureYears: 16 }, g) },
      { instanceId: "sip", name: "SIP", result: sip.compute({}, g) },
      { instanceId: "swp", name: "SWP", result: swp.compute({}, g) },
      { instanceId: "cagr", name: "CAGR", result: cagr.compute({ periodYears: 16 }, g) },
    ];
    const cmp = compareResults(entries);
    expect(cmp.metrics.every((m) => m.values.length === 5)).toBe(true);
    expect(cmp.metrics.every((m) => m.values.every((v) => !v.notApplicable))).toBe(true);
    expect(entries[0].result.summary.risk).toBe("low");
    expect(entries[0].result.summary.liquidityDays).toBe(5844);
  });

  it("S26 a shared link with a PPF card restores its inputs, including the selects and a changed rate", () => {
    let ws = addInstance(createWorkspace(new Date("2026-04-01")), "ppf");
    ws = updateInstance(ws, ws.instances[0].instanceId, { inputs: { depositPerYear: 60_000, payMode: "monthly", termYears: "20", ratePct: 7.5 } });
    const back = parseWorkspace(serializeWorkspace(ws))!;
    expect(back.instances[0].inputs).toEqual({ depositPerYear: 60_000, payMode: "monthly", termYears: "20", ratePct: 7.5 });
  });
});
