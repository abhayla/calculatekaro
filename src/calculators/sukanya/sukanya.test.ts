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
import indexText from "./index.ts?raw";
import viewText from "./view.tsx?raw";
import ssy, { headlineFor, ssyRun } from "./index";
import SsyView from "./view";

afterEach(cleanup);

const G = (horizonMonths: number, over: Partial<GlobalAssumptions> = {}): GlobalAssumptions => ({ startDate: "2026-04-01", horizonMonths, inflationPct: 6, taxSlabPct: 30, ...over });
const G252 = G(252);
const RATE = { ratePct: 8.2 };
const run = (inputs: InputValues = {}, globals = G252): StandardResult => ssy.compute({ ...RATE, ...inputs }, globals);
const near = (actual: number, expected: number, tolerance = 1): void => expect(Math.abs(actual - expected)).toBeLessThan(tolerance);
const item = (r: StandardResult, key: string) => r.breakdown.find((b) => b.key === key)!;
const exitFlow = (r: StandardResult) => r.cashflows.find((c) => c.kind === "exit")!;
const deposits = (r: StandardResult) => r.cashflows.filter((c) => c.kind !== "exit");
const valueAt = (r: StandardResult, month: number) => r.timeline[month].value;
const rejection = (inputs: InputValues, globals = G252): string[] => {
  try {
    ssy.compute(inputs, globals);
  } catch (error) {
    if (error instanceof InputValidationError) return error.errors.map((e) => `${e.key}: ${e.message}`);
    throw error;
  }
  return [];
};

/** An independent passbook written for these tests only (not the calculator's code): month by month, interest on the lowest balance, credited each 31 March. */
function handModel(o: { deposit?: number; monthly?: boolean; startMonth?: number; rate?: number }) {
  const { deposit = 150_000, monthly = false, startMonth = 4, rate = 8.2 } = o;
  let credited = 0;
  let paidThisYear = 0;
  let accrued = 0;
  const values: number[] = [];
  for (let m = 0; m < 252; m++) {
    values.push(credited + paidThisYear + accrued);
    const d = m >= 180 ? 0 : monthly ? deposit / 12 : m % 12 === 0 ? deposit : 0;
    paidThisYear += d;
    accrued += ((credited + paidThisYear) * rate) / 1200;
    if (((startMonth - 1 + m) % 12) + 1 === 3) {
      credited += paidThisYear + accrued;
      paidThisYear = 0;
      accrued = 0;
    }
  }
  values.push(credited + paidThisYear + accrued);
  return values;
}

function renderView(inputs: InputValues = {}, globals = G252) {
  const full = { ...RATE, ...inputs };
  const result = ssy.compute(full, globals);
  return render(createElement(SsyView, { instanceName: "SSY 1", inputs: full, globals, result, peers: [], showTax: false, whatIf: () => [] }));
}

describe("SSY reference cases", () => {
  it("S1 defaults with an April start: payout ₹71,82,119 on 1 April 2047 after 15 deposits, headline, lines, tiles and no warning", () => {
    const ref = { source: "Kotak Neo live run 2026-12-23: 1,50,000 a year, 8.2%, maturity value 71,82,119, total investment 22,50,000, interest 49,32,119" };
    expect(ref.source).toBeTruthy();
    const r = run();
    const plan = ssyRun(RATE, "2026-04-01");
    expect(plan.maturityMonth).toBe(252);
    expect(plan.payoutDate).toBe("1 April 2047");
    near(plan.payout, 7_182_119.17);
    near(exitFlow(r).amount, 7_182_119.17);
    expect(exitFlow(r).month).toBe(252);
    expect(deposits(r)).toHaveLength(15);
    near(item(r, "totalDeposited").value as number, 2_250_000);
    near(item(r, "interestEarned").value as number, 4_932_119.17);
    near(valueAt(r, 12), 162_300, 0.01);
    near(valueAt(r, 24), 337_908.6);
    near(item(r, "valueAt18").value as number, 3_534_633.89);
    expect(r.warnings).toEqual([]);
    expect(headlineFor(RATE, "2026-04-01")).toBe("When your daughter is 26, SSY pays ₹71,82,119 on 1 April 2047, all tax-free.");
    renderView();
    expect(screen.getByText("That is after 15 yearly deposits.")).toBeTruthy();
    expect(screen.getByText("SSY takes deposits for 15 years and pays out 21 years after you open the account; the money keeps earning interest in the last 6 years.")).toBeTruthy();
    expect(screen.getByText("Ages are counted in whole years from her age on the opening day.")).toBeTruthy();
    expect(screen.getByText("You deposit, to the payout date")).toBeTruthy();
    expect(screen.getByText("Interest you earn, to the payout date")).toBeTruthy();
    expect(screen.getByText("Account value when she is 18")).toBeTruthy();
    expect(screen.getByText("₹22,50,000")).toBeTruthy();
    expect(screen.getByText("₹49,32,119")).toBeTruthy();
    expect(screen.getByText("₹35,34,634")).toBeTruthy();
    expect(screen.getByText("From 18, up to half of the balance at the end of the previous financial year can be withdrawn for her studies.")).toBeTruthy();
    expect(screen.getByText("Assumes every deposit, including the first, is in your account by the 5th (interest is counted on the lowest balance from the 5th to the month end).")).toBeTruthy();
  });

  it("S2 reference A: ₹10,000, ₹50,000, ₹1,50,000 and ₹250 a year match Kotak Neo's printed maturity values", () => {
    const ref = { source: "live run 2026-12-23, Kotak Neo SSY calculator: 10,000 gives 4,78,808; 50,000 gives 23,94,040; 1,50,000 gives 71,82,119; 250 gives 11,970 (rate 8.2%, 15 deposits, 21 years)" };
    expect(ref.source).toBeTruthy();
    near(exitFlow(run({ depositPerYear: 10_000 })).amount, 478_807.94);
    near(exitFlow(run({ depositPerYear: 50_000 })).amount, 2_394_039.72);
    near(exitFlow(run({ depositPerYear: 150_000 })).amount, 7_182_119.17);
    near(exitFlow(run({ depositPerYear: 250 })).amount, 11_970.2);
    near(item(run({ depositPerYear: 10_000 }), "totalDeposited").value as number, 150_000);
    near(item(run({ depositPerYear: 50_000 }), "totalDeposited").value as number, 750_000);
    near(item(run({ depositPerYear: 250 }), "totalDeposited").value as number, 3_750);
  });

  it("S3 reference B: ₹6,000 a year at 7.6% is ₹2,63,723 (BankBazaar's default page)", () => {
    const ref = { source: "live page 2026-12-23, BankBazaar SSY calculator defaults: investment per year 6,000, rate 7.6, maturity amount 2,63,723" };
    expect(ref.source).toBeTruthy();
    const r = run({ depositPerYear: 6_000, ratePct: 7.6 });
    near(exitFlow(r).amount, 263_722.86);
    near(item(r, "totalDeposited").value as number, 90_000);
  });

  it("S4 hand-derived closed form: 150000 times the sum of 1.082^(21 - k) for k = 0 to 14, and no deposits in the last 6 years so month 180 grows by 1.082^6", () => {
    const ref = { source: "hand-derived: each yearly deposit made on an April 1 earns one credited year at a time, so the k-th deposit grows by (1 + r)^(21 - k); summed in this test, not copied from the calculator" };
    expect(ref.source).toBeTruthy();
    let closed = 0;
    for (let k = 0; k < 15; k++) closed += 150_000 * Math.pow(1.082, 21 - k);
    const r = run();
    near(exitFlow(r).amount, closed, 0.01);
    near(valueAt(r, 180), 4_475_989.33);
    near(valueAt(r, 180) * Math.pow(1.082, 6), exitFlow(r).amount, 0.01);
    const hand = handModel({});
    near(exitFlow(r).amount, hand[252], 0.01);
    near(valueAt(r, 156), hand[156], 0.01);
  });

  it("S5 monthly mode: ₹12,500 a month for 180 months pays ₹69,32,648, ₹2,49,471 less than once a year; closed-form month-12 check", () => {
    const ref = { source: "hand-derived: month 12 = 150000 + 12500 x (1+2+...+12) x 8.2 / 1200 = 156662.50 (twelve monthly interests on balances 12500, 25000, ... 150000); payout from an independent script" };
    expect(ref.source).toBeTruthy();
    const monthly = run({ payMode: "monthly" });
    near(valueAt(monthly, 12), 150_000 + 12_500 * 78 * (8.2 / 1200), 0.01);
    near(valueAt(monthly, 12), 156_662.5, 0.01);
    near(exitFlow(monthly).amount, 6_932_647.84);
    expect(deposits(monthly)).toHaveLength(180);
    expect(new Set(deposits(monthly).map((c) => c.amount))).toEqual(new Set([-12_500]));
    near(item(monthly, "interestEarned").value as number, 4_682_647.84);
    near(exitFlow(run()).amount - exitFlow(monthly).amount, 249_471.33);
    expect(headlineFor({ ...RATE, payMode: "monthly" }, "2026-04-01")).toBe("When your daughter is 26, SSY pays ₹69,32,648 on 1 April 2047, all tax-free.");
    renderView({ payMode: "monthly" });
    expect(screen.getByText("That is after 180 monthly deposits.")).toBeTruthy();
  });

  it("S35 the XIRR of the default result is about 8.19% (flows dated on the 1st of each month, actual days over 365)", () => {
    const ref = { source: "hand-derived: bisection of the net present value of 15 deposits of 150000 on 1 April each year and 7182119.17 on 1 April 2047 gives 8.1947%" };
    expect(ref.source).toBeTruthy();
    expect(Math.abs(run().summary.xirrPct - 8.1947)).toBeLessThan(0.05);
  });
});

describe("SSY start month, calendar and deposit months", () => {
  it("S6 a start on 15 December 2026 (yearly): payout ₹71,92,038 on 15 December 2047, December interest on the lowest balance", () => {
    const g = G(252, { startDate: "2026-12-15" });
    const r = run({}, g);
    expect(ssyRun(RATE, "2026-12-15").payoutDate).toBe("15 December 2047");
    near(exitFlow(r).amount, 7_192_037.55);
    expect(exitFlow(r).month).toBe(252);
    expect(deposits(r)).toHaveLength(15);
    near(valueAt(r, 1), 151_025, 0.01);
    near(valueAt(r, 4), 154_100, 0.01);
    near(valueAt(r, 12), 162_524.13);
    expect(r.warnings).toEqual([]);
    expect(headlineFor(RATE, "2026-12-15")).toBe("When your daughter is 26, SSY pays ₹71,92,038 on 15 December 2047, all tax-free.");
    near(exitFlow(r).amount, handModel({ startMonth: 12 })[252], 0.01);
  });

  it("S7 a start on 15 December 2026 (monthly): ₹69,37,388 after 180 deposits; ₹1,00,000 a year monthly pays ₹46,24,925", () => {
    const g = G(252, { startDate: "2026-12-15" });
    const r = run({ payMode: "monthly" }, g);
    near(exitFlow(r).amount, 6_937_387.79);
    expect(deposits(r)).toHaveLength(180);
    near(valueAt(r, 1), 12_585.42);
    near(valueAt(r, 4), 50_854.17);
    const small = run({ payMode: "monthly", depositPerYear: 100_000 }, g);
    near(exitFlow(small).amount, 4_624_925.19);
    near(item(small, "totalDeposited").value as number, 1_500_000);
  });

  it("S8 January, February and March openings pay as the hand model says, and the day of the start date changes nothing", () => {
    near(exitFlow(run({}, G(252, { startDate: "2027-01-10" }))).amount, 7_190_487.8);
    near(exitFlow(run({}, G(252, { startDate: "2027-02-10" }))).amount, 7_188_318.15);
    near(exitFlow(run({}, G(252, { startDate: "2026-03-10" }))).amount, 7_185_528.61);
    near(exitFlow(run({ payMode: "monthly" }, G(252, { startDate: "2026-03-10" }))).amount, 6_934_244.9);
    for (const startDate of ["2026-12-01", "2026-12-15", "2026-12-28"]) {
      const r = run({}, G(252, { startDate }));
      near(exitFlow(r).amount, 7_192_037.55);
      expect(deposits(r)).toHaveLength(15);
      expect(exitFlow(r).month).toBe(252);
    }
  });

  it("S9 rate 0: the payout equals the deposits in both modes, interest 0, XIRR 0, no NaN", () => {
    for (const payMode of ["yearly", "monthly"]) {
      const r = run({ ratePct: 0, payMode });
      near(exitFlow(r).amount, 2_250_000, 0.001);
      near(item(r, "interestEarned").value as number, 0, 0.001);
      expect(r.summary.xirrPct).toBeCloseTo(0, 6);
      expect(r.timeline.every((p) => Number.isFinite(p.value))).toBe(true);
    }
    expect(headlineFor({ ratePct: 0 }, "2026-04-01")).toBe("When your daughter is 26, SSY pays ₹22,50,000 on 1 April 2047, all tax-free.");
  });

  it("S13 deposits stop after 15 years: 15 yearly rows at months 0 to 168, 180 monthly rows at months 0 to 179, and the balance keeps growing to month 252", () => {
    const yearly = deposits(run());
    expect(yearly.map((c) => c.month)).toEqual(Array.from({ length: 15 }, (_, i) => i * 12));
    const monthly = deposits(run({ payMode: "monthly" }));
    expect(monthly.map((c) => c.month)).toEqual(Array.from({ length: 180 }, (_, i) => i));
    const r = run();
    for (let m = 180; m < 252; m++) expect(valueAt(r, m + 1)).toBeGreaterThan(valueAt(r, m));
    near(valueAt(r, 180), 4_475_989.33);
    near(valueAt(r, 252), 7_182_119.17);
  });

  it("S28 a leap-day start on 29 February 2028 pays like a February start with the payout date 28 February 2049", () => {
    const g = G(252, { startDate: "2028-02-29" });
    const r = run({}, g);
    expect(ssyRun(RATE, "2028-02-29").payoutDate).toBe("28 February 2049");
    near(exitFlow(r).amount, 7_188_318.15);
    expect(r.cashflows.every((c) => !Number.isNaN(Date.parse(c.date)))).toBe(true);
  });

  it("S29 a start on 30 April 2026 gives the same figures as 1 April 2026 and every date is valid", () => {
    const r = run({}, G(252, { startDate: "2026-04-30" }));
    near(exitFlow(r).amount, 7_182_119.17);
    expect(ssyRun(RATE, "2026-04-30").payoutDate).toBe("30 April 2047");
    expect(r.cashflows.every((c) => !Number.isNaN(Date.parse(c.date)))).toBe(true);
    expect(r.timeline.every((p) => !Number.isNaN(Date.parse(p.date)))).toBe(true);
  });
});

describe("SSY fields and validation", () => {
  it("S10 rate boundaries: 0 and 15 accepted; −0.01, 15.01 and blank rejected; 8.5 pays ₹74,96,270 and 15 pays ₹1,89,84,726", () => {
    expect(rejection({ ratePct: 0 })).toEqual([]);
    expect(rejection({ ratePct: 15 })).toEqual([]);
    expect(rejection({ ratePct: -0.01 })).toEqual(["ratePct: must be at least 0"]);
    expect(rejection({ ratePct: 15.01 })).toEqual(["ratePct: must be at most 15"]);
    expect(rejection({ ratePct: Number.NaN })).toEqual(["ratePct: must be a finite number"]);
    near(exitFlow(run({ ratePct: 8.5 })).amount, 7_496_269.86);
    near(exitFlow(run({ ratePct: 15 })).amount, 18_984_725.82);
  });

  it("S11 deposit boundaries: 250 and 1,50,000 accepted; 249.99, 1,50,000.01, 0, blank and negative rejected; ₹500 pays ₹23,940", () => {
    expect(rejection({ ...RATE, depositPerYear: 250 })).toEqual([]);
    expect(rejection({ ...RATE, depositPerYear: 150_000 })).toEqual([]);
    expect(rejection({ ...RATE, depositPerYear: 249.99 })).toEqual(["depositPerYear: must be at least 250"]);
    expect(rejection({ ...RATE, depositPerYear: 150_000.01 })).toEqual(["depositPerYear: must be at most 150000"]);
    expect(rejection({ ...RATE, depositPerYear: 0 })).toEqual(["depositPerYear: must be at least 250"]);
    expect(rejection({ ...RATE, depositPerYear: -5 })).toEqual(["depositPerYear: must be at least 250"]);
    expect(rejection({ ...RATE, depositPerYear: Number.NaN })).toEqual(["depositPerYear: must be a finite number"]);
    near(exitFlow(run({ depositPerYear: 500 })).amount, 23_940.4);
  });

  it("S12 all ten ages: headline ages 21 to 30, the age-18 value is read at month (18 - age) x 12, and the age changes no rupee figure of the payout", () => {
    const expected = [5_669_840.28, 5_240_148.13, 4_843_020.45, 4_475_989.33, 3_986_773.87, 3_534_633.89, 3_116_759.6, 2_730_554.16, 2_373_617.52, 2_043_731.54];
    const base = ssyRun(RATE, "2026-04-01");
    for (let age = 0; age <= 9; age++) {
      const plan = ssyRun({ ...RATE, girlAge: String(age) }, "2026-04-01");
      near(plan.valueAt18, expected[age], 0.01);
      near(plan.payout, base.payout, 1e-6);
      near(plan.totalDeposited, base.totalDeposited, 1e-6);
      expect(headlineFor({ ...RATE, girlAge: String(age) }, "2026-04-01")).toContain(`When your daughter is ${age + 21}, SSY pays ₹71,82,119`);
      near(plan.values[(18 - age) * 12], expected[age], 0.01);
    }
  });

  it("S30 select values outside the list are rejected: age 10, age -1, the number 5, pay mode weekly", () => {
    expect(rejection({ ...RATE, girlAge: "10" })).toEqual(["girlAge: must be one of 0, 1, 2, 3, 4, 5, 6, 7, 8, 9"]);
    expect(rejection({ ...RATE, girlAge: "-1" })).toEqual(["girlAge: must be one of 0, 1, 2, 3, 4, 5, 6, 7, 8, 9"]);
    expect(rejection({ ...RATE, girlAge: 5 })).toEqual(["girlAge: must be one of 0, 1, 2, 3, 4, 5, 6, 7, 8, 9"]);
    expect(rejection({ ...RATE, payMode: "weekly" })).toEqual(["payMode: must be one of yearly, monthly"]);
  });

  it("S34 minimum deposit in monthly mode is ₹250 ÷ 12 a month, not rounded: ₹11,554 and ₹3,750 deposited; yearly ₹250 pays ₹11,970", () => {
    const r = run({ depositPerYear: 250, payMode: "monthly" });
    near(exitFlow(r).amount, 11_554.41);
    near(item(r, "totalDeposited").value as number, 3_750, 0.001);
    near(item(r, "interestEarned").value as number, 7_804.41);
    near(exitFlow(run({ depositPerYear: 250 })).amount, 11_970.2);
  });

  it("S38 the help names the limits from the schema, the rate help carries no number, and the default rate is the rates file's", () => {
    const byKey = Object.fromEntries(ssy.schema.map((f) => [f.key, f]));
    expect(byKey.depositPerYear.help).toContain("₹1.5 lakh");
    expect(byKey.depositPerYear.help).toContain("₹250");
    expect((byKey.depositPerYear as { max: number }).max).toBe(150_000);
    expect((byKey.depositPerYear as { min: number }).min).toBe(250);
    expect(byKey.ratePct.help).not.toMatch(/\d/);
    expect((byKey.ratePct as { default: number }).default).toBe(smallSavingsRate("sukanya").ratePct);
    expect(ssy.schema).toHaveLength(4);
    expect(ssy.schema.map((f) => f.label)).toEqual(["Daughter's age at opening", "Deposit each year", "How you deposit", "Interest rate"]);
    expect(ssy.schema.some((f) => "advanced" in f && f.advanced)).toBe(false);
    const age = byKey.girlAge as { options: { value: string; label: string }[]; default: string };
    expect(age.options.map((o) => o.value)).toEqual(["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"]);
    expect(age.options[0].label).toBe("Under 1 year");
    expect(age.options[1].label).toBe("1 year");
    expect(age.options[9].label).toBe("9 years");
    expect(age.default).toBe("5");
    const mode = byKey.payMode as { options: { value: string; label: string }[]; default: string };
    expect(mode.options).toEqual([{ value: "yearly", label: "Once a year" }, { value: "monthly", label: "Every month" }]);
    expect(mode.default).toBe("yearly");
  });
});

describe("SSY term against the horizon", () => {
  it("S14 horizon 10 years: the exit is at month 120 and equals the timeline (₹23,73,618), 10 deposits, the closing warning; the headline stays on the payout date", () => {
    const r = run({}, G(120));
    expect(exitFlow(r).month).toBe(120);
    near(exitFlow(r).amount, 2_373_617.52);
    near(valueAt(r, 120), exitFlow(r).amount, 1e-6);
    expect(deposits(r)).toHaveLength(10);
    expect(deposits(r).every((c) => c.month < 120)).toBe(true);
    expect(r.warnings).toEqual(["SSY cannot normally be closed before it matures on 1 April 2047 (month 252 of the comparison). The figures stop at month 120 and show what the account is worth then. Set Years to look ahead to 21 or more to see the payout."]);
    expect(headlineFor(RATE, "2026-04-01")).toBe("When your daughter is 26, SSY pays ₹71,82,119 on 1 April 2047, all tax-free.");
    renderView({}, G(120));
    expect(screen.getByText("₹22,50,000")).toBeTruthy();
    near(item(r, "totalDeposited").value as number, 2_250_000);
  });

  it("S15 horizon 21 years gives no warning; horizon 22 years holds the money as cash and warns", () => {
    const equal = run({}, G(252));
    expect(equal.warnings).toEqual([]);
    expect(exitFlow(equal).month).toBe(252);
    const longer = run({}, G(264));
    expect(exitFlow(longer).month).toBe(252);
    near(valueAt(longer, 264), 7_182_119.17);
    near(valueAt(longer, 252), 7_182_119.17);
    expect(longer.warnings).toEqual(["Your SSY pays out on 1 April 2047 (month 252 of the comparison), but you are comparing over 264 months. The money is held as cash and not invested again."]);
  });

  it("S31 horizon of 1 year: one deposit, the exit at month 12 equals the timeline (₹1,62,300), the closing warning shows", () => {
    const r = run({}, G(12));
    expect(exitFlow(r).month).toBe(12);
    near(exitFlow(r).amount, 162_300, 0.01);
    near(valueAt(r, 12), 162_300, 0.01);
    expect(deposits(r)).toHaveLength(1);
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0]).toContain("cannot normally be closed before it matures");
  });

  it("S32 a December start with a 10-year horizon: 10 deposits, the exit at month 120 equals the timeline (₹23,76,895 with uncredited interest), the warning names 15 December 2047", () => {
    const r = run({}, G(120, { startDate: "2026-12-15" }));
    expect(deposits(r)).toHaveLength(10);
    near(item(r, "totalDeposited").value as number, 2_250_000);
    near(exitFlow(r).amount, 2_376_895.45);
    near(valueAt(r, 120), exitFlow(r).amount, 1e-6);
    expect(r.warnings[0]).toContain("on 15 December 2047 (month 252 of the comparison)");
    expect(r.warnings[0]).toContain("Set Years to look ahead to 21 or more");
  });

  it("S33 monthly mode with a 10-year horizon: the exit at month 120 equals the timeline (₹22,91,170) after 120 deposits of ₹12,500", () => {
    const r = run({ payMode: "monthly" }, G(120));
    near(exitFlow(r).amount, 2_291_169.78);
    near(valueAt(r, 120), exitFlow(r).amount, 1e-6);
    expect(deposits(r)).toHaveLength(120);
  });

  it("S20 the contract: H + 1 timeline points, sorted cashflows, negative deposits, one exit, risk low, liquidity 7,670 days, non-empty breakdown", () => {
    const r = run();
    expect(r.timeline).toHaveLength(253);
    expect(r.cashflows.map((c) => c.month)).toEqual([...r.cashflows.map((c) => c.month)].sort((a, b) => a - b));
    expect(deposits(r).every((c) => c.amount < 0)).toBe(true);
    expect(r.cashflows.filter((c) => c.kind === "exit")).toHaveLength(1);
    expect(r.summary.risk).toBe("low");
    expect(r.summary.liquidityDays).toBe(Math.round((252 * 365.25) / 12));
    expect(r.summary.liquidityDays).toBe(7670);
    expect(r.breakdown.map((b) => b.key)).toEqual(["totalDeposited", "interestEarned", "payout", "payoutDate", "valueAt18", "rateUsed", "tax"]);
    expect(item(r, "totalDeposited").label).toBe("Total you deposit, to the payout date");
    expect(item(r, "payout").label).toBe("SSY pays out, on the payout date");
    expect(item(r, "valueAt18").label).toBe("Account value when she is 18");
    expect(item(r, "payoutDate").value).toBe("1 April 2047");
    expect(ssy.manifest.id).toBe("sukanya");
    expect(ssy.manifest.defaultHorizonYears).toBe(21);
    expect(ssy.manifest.securitiesExposure).toBeFalsy();
    expect(ssy.manifest.standalone).toBeFalsy();
  });

  it("S21 extreme input: ₹1,50,000 a year at 15% in monthly mode is ₹1,78,49,769, all numbers finite", () => {
    const r = run({ ratePct: 15, payMode: "monthly" });
    near(exitFlow(r).amount, 17_849_769.39);
    expect(r.timeline.every((p) => Number.isFinite(p.value))).toBe(true);
    expect(Object.values(r.summary).every((v) => typeof v !== "number" || Number.isFinite(v))).toBe(true);
  });

  it("S18 tax: the after-tax figures equal the pre-tax ones and the tax row says tax-free and mentions the new regime", () => {
    const r = run();
    expect(r.afterTax.summary.totalGain).toBeCloseTo(r.summary.totalGain, 6);
    expect(r.afterTax.summary.xirrPct).toBeCloseTo(r.summary.xirrPct, 9);
    expect(r.afterTax.cashflows.map((c) => c.amount)).toEqual(r.cashflows.map((c) => c.amount));
    expect(item(r, "tax").value).toBe("Tax-free");
    expect(item(r, "tax").note).toContain("new regime");
    expect(item(r, "rateUsed").note).toContain("Rates as of 23 Dec 2026");
    expect(item(r, "rateUsed").value).toBe("8.2% a year, the same every year");
  });

  it("S19 with 6% inflation the real value of the payout is below the payout", () => {
    const r = run();
    expect(r.summary.realValue).toBeLessThan(r.summary.moneyReceived);
    expect(r.summary.realValue).toBeCloseTo(exitFlow(r).amount / Math.pow(1.06, 21), 4);
  });

  it("S26 the rates file holds a flat ssy entry with source, quote and check date; PPF's entry is unchanged", () => {
    const entry = smallSavingsRate("sukanya");
    expect(entry.id).toBe("sukanya");
    expect(entry.ratePct).toBe(8.2);
    expect(entry.source).toMatch(/^https:\/\//);
    expect(entry.quote).toContain("Sukanya Samriddhi Account Scheme 8.2");
    expect(entry.checkedOn).toMatch(/^\d{4}-\d\d-\d\d$/);
    expect(entry.quarter).toBe("October to December 2026");
    expect(entry.notice).toContain("30 Sep 2026");
    expect(SMALL_SAVINGS_RATES.map((e) => e.id)).toEqual(expect.arrayContaining(["ppf", "sukanya"]));
    expect(smallSavingsRate("ppf").ratePct).toBe(7.1);
    expect(constantsText).toMatch(/id:\s*"sukanya"[^}]*?checkedOn:\s*"\d{4}-\d\d-\d\d"/s);
    expect(constantsText).toMatch(/id:\s*"ppf"[^}]*?checkedOn:\s*"\d{4}-\d\d-\d\d"/s);
  });

  it("S39 independence: the SSY folder imports nothing from the PPF module, and the PPF rate and figures are untouched", () => {
    expect(indexText).not.toMatch(/from\s+["'][^"']*ppf/);
    expect(viewText).not.toMatch(/from\s+["'][^"']*ppf/);
    expect(indexText).toContain("small-savings-constants");
  });
});

describe("SSY page: headline, tiles, table and rates line", () => {
  it("S36 the default path as a visitor meets it (start 23 December 2026): headline ₹71,92,038 on 23 December 2047, 15 deposits, tiles, no warning, liquidity 7,670 days", () => {
    const g = G(252, { startDate: "2026-12-23" });
    renderView({}, g);
    expect(screen.getByText("When your daughter is 26, SSY pays ₹71,92,038 on 23 December 2047, all tax-free.")).toBeTruthy();
    expect(screen.getByText("That is after 15 yearly deposits.")).toBeTruthy();
    expect(screen.getByText("₹22,50,000")).toBeTruthy();
    expect(screen.getByText("₹49,42,038")).toBeTruthy();
    expect(screen.getByText("₹35,39,515")).toBeTruthy();
    const r = ssy.compute({ ...RATE }, g);
    expect(r.warnings).toEqual([]);
    expect(r.summary.liquidityDays).toBe(7670);
    near(exitFlow(r).amount, 7_192_037.55);
    expect(screen.getByText(/8\.2% for October to December 2026/)).toBeTruthy();
  });

  it("S37 each displayed figure is rounded from its own unrounded value: ₹71,82,119, ₹22,50,000, ₹49,32,119 and ₹35,34,634", () => {
    const plan = ssyRun(RATE, "2026-04-01");
    expect(Math.round(plan.payout)).toBe(7_182_119);
    expect(Math.round(plan.totalDeposited)).toBe(2_250_000);
    expect(Math.round(plan.interest)).toBe(4_932_119);
    expect(Math.round(plan.valueAt18)).toBe(3_534_634);
    const { container } = renderView();
    const outsideTable = [...container.querySelector(".rv-view")!.children].filter((el) => !el.querySelector("table")).map((el) => el.textContent).join(" ");
    expect(outsideTable.match(/71,82,119/g)).toHaveLength(1);
  });

  it("S17 the Rates as of line gives the date, the quarter and the notice; a changed rate also names the government rate", () => {
    renderView();
    expect(screen.getByText(/Rates as of 23 Dec 2026/)).toBeTruthy();
    expect(document.body.textContent).toContain("October to December 2026");
    expect(document.body.textContent).toContain("Ministry of Finance");
    cleanup();
    renderView({ ratePct: 8.5 });
    expect(screen.getByText("You are using 8.5%. The government rate as of 23 Dec 2026 is 8.2%.")).toBeTruthy();
  });

  it("S16 year-by-month table: a December 2026 start has 22 year rows, a 1-month first year and an 11-month last year, each opens into at most 12 months", async () => {
    renderView({}, G(252, { startDate: "2026-12-15" }));
    const table = screen.getByRole("table", { name: /deposits, interest and balance by year/i });
    const buttons = within(table).getAllByRole("button");
    expect(buttons).toHaveLength(22);
    await userEvent.click(buttons[0]);
    expect(table.querySelectorAll("tr.rv-month")).toHaveLength(1);
    await userEvent.click(buttons[1]);
    expect(table.querySelectorAll("tr.rv-month").length).toBeLessThanOrEqual(13);
    await userEvent.click(buttons[buttons.length - 1]);
    const labels = [...table.querySelectorAll("tr.rv-month th")].map((th) => th.textContent ?? "");
    expect(labels.some((l) => l.startsWith("Dec 2026"))).toBe(true);
    expect(labels.some((l) => l.startsWith("Nov 2047"))).toBe(true);
    const lastYear = [...table.querySelectorAll("tr.rv-year")].at(-1)!;
    expect(lastYear.textContent).toMatch(/71,92,038/);
  });

  it("S27 mobile: the headline sits above the table (the phone audit and the scenario runner check 360px and 390px)", () => {
    renderView();
    const headline = screen.getByText(/When your daughter is/);
    expect(headline.className).toContain("rv-headline");
    const table = screen.getByRole("table", { name: /deposits, interest and balance by year/i });
    expect(headline.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe("SSY in the Workspace and Compare", () => {
  it("S22 two SSY cards (yearly and monthly) keep their own inputs: ₹71,82,119 and ₹69,32,648", () => {
    let ws = createWorkspace(new Date("2026-04-01"));
    ws = { ...ws, assumptions: { ...ws.assumptions, horizonYears: 21 } };
    ws = addInstance(addInstance(ws, "sukanya"), "sukanya");
    ws = updateInstance(ws, ws.instances[1].instanceId, { inputs: { payMode: "monthly" } });
    const runs = runWorkspace(ws);
    expect(runs).toHaveLength(2);
    expect(Math.round(exitFlow(runs[0].result!).amount)).toBe(7_182_119);
    expect(Math.round(exitFlow(runs[1].result!).amount)).toBe(6_932_648);
    expect(runs[0].instance.name).not.toBe(runs[1].instance.name);
  });

  it("S23 SSY next to an FD: the table fills with no n/a, both are low risk, and adding the FD leaves its typed amount and SSY's inputs alone", () => {
    let ws = createWorkspace(new Date("2026-04-01"));
    ws = { ...ws, assumptions: { ...ws.assumptions, horizonYears: 21 } };
    ws = addInstance(addInstance(ws, "fd"), "sukanya");
    const runs = runWorkspace(ws);
    const fdResult = runs[0].result!;
    const ssyResult = runs[1].result!;
    expect(runs[1].instance.inputs).toEqual(ws.instances[1].inputs);
    expect(Math.round(fdResult.summary.totalInvested)).toBe(1_000_000);
    const cmp = compareResults([{ instanceId: "s", name: "SSY", result: ssyResult }, { instanceId: "f", name: "FD", result: fdResult }]);
    expect(cmp.metrics.every((m) => m.values.length === 2 && m.values.every((v) => !v.notApplicable))).toBe(true);
    expect(ssyResult.summary.risk).toBe("low");
    expect(fdResult.summary.risk).toBe("low");
  });

  it("S24 five cards: the table fills with no n/a for SSY, SSY is low risk with 7,670 days of liquidity", () => {
    const entries = [
      { instanceId: "s", name: "SSY", result: run({}, G252) },
      { instanceId: "fd", name: "FD", result: fd.compute({ ratePct: 8.2, tenureYears: 21 }, G252) },
      { instanceId: "sip", name: "SIP", result: sip.compute({}, G252) },
      { instanceId: "swp", name: "SWP", result: swp.compute({}, G252) },
      { instanceId: "cagr", name: "CAGR", result: cagr.compute({ periodYears: 21 }, G252) },
    ];
    const cmp = compareResults(entries);
    expect(cmp.metrics.every((m) => m.values.length === 5)).toBe(true);
    expect(cmp.metrics.every((m) => m.values.every((v) => !v.notApplicable))).toBe(true);
    expect(entries[0].result.summary.risk).toBe("low");
    expect(entries[0].result.summary.liquidityDays).toBe(7670);
  });

  it("S25 a shared link with an SSY card restores its inputs, including the selects and a changed rate", () => {
    let ws = addInstance(createWorkspace(new Date("2026-04-01")), "sukanya");
    ws = updateInstance(ws, ws.instances[0].instanceId, { inputs: { girlAge: "2", depositPerYear: 60_000, payMode: "monthly", ratePct: 7.5 } });
    const back = parseWorkspace(serializeWorkspace(ws))!;
    expect(back.instances[0].inputs).toEqual({ girlAge: "2", depositPerYear: 60_000, payMode: "monthly", ratePct: 7.5 });
  });
});
