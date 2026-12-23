import { describe, expect, it } from "vitest";
import underConstruction from "./index";
import { standardResultViolations } from "../core/contract-check";
import { InputValidationError, type GlobalAssumptions, type InputValues, type RowValue } from "../core/types";
import { monthLabel, parseInputs } from "./plan-input";
import { defaultsFor } from "../core/schema-validation";
import { underConstructionSchema } from "./plan-input";

const G: GlobalAssumptions = { startDate: "2027-01-01", horizonMonths: 300, inflationPct: 6, taxSlabPct: 30 };
const item = (r: ReturnType<typeof underConstruction.compute>, key: string) => r.breakdown.find((b) => b.key === key)!;
const stage = (stageName: string, date: string, pct: number): RowValue => ({ stage: stageName, date, pct });

/** A plan shaped like a typical builder list, dated from the Jan 2027 start. */
const PLAN: RowValue[] = [
  stage("On booking", "2027-01-10", 10),
  stage("Agreement", "2027-02-15", 15),
  stage("Plinth", "2027-07-01", 20),
  ...[["2028-01-01"], ["2028-07-01"], ["2029-01-01"], ["2029-07-01"], ["2030-01-01"], ["2030-07-01"], ["2030-11-01"], ["2031-03-01"], ["2031-07-01"], ["2031-10-01"]].map(([d], i) => stage(`Slab ${i + 1}`, d, 5)),
  stage("Possession", "2032-01-01", 5),
];

describe("under-construction home: default ₹1 crore example (zero stamp duty)", () => {
  const result = underConstruction.compute({}, G);
  it("meets the standard result contract", () => {
    expect(standardResultViolations(result)).toEqual([]);
  });
  it("reproduces the hand-worked check: real cost ≈ ₹1.1785 Cr at possession and ≈ ₹2.0447 Cr at loan end, EMI ₹69,426, ₹80L owed at possession", () => {
    expect(Math.round(item(result, "costAtPossession").value as number)).toBe(11_785_000);
    expect(Math.round(item(result, "costAtLoanEnd").value as number)).toBe(20_447_206);
    expect(Math.round(item(result, "emi").value as number)).toBe(69_426);
    expect(Math.round(item(result, "loanAtPossession").value as number)).toBe(8_000_000);
  });
  it("plausibility: the real cost is above the price and below three times the price", () => {
    const end = item(result, "costAtLoanEnd").value as number;
    expect(end).toBeGreaterThan(10_000_000);
    expect(end).toBeLessThan(30_000_000);
  });
  it("pays money out only: what is still owed is ₹80L from booking (flat while the bank pays the builder) and the last timeline point is 0", () => {
    expect(result.timeline[0].value).toBeCloseTo(-8_000_000, 0);
    expect(result.timeline[1].value).toBeCloseTo(-8_000_000, 0);
    expect(result.summary.liquidityDays).toBeGreaterThanOrEqual(90);
    expect(result.timeline[result.timeline.length - 1].value).toBe(0);
    expect(result.cashflows.every((c) => c.amount <= 0)).toBe(true);
  });
  it("records the upfront payment on day 0 and the pre-EMI and EMI after it", () => {
    expect(result.cashflows[0]).toMatchObject({ month: 0, amount: -2_000_000 });
    expect(result.cashflows.some((c) => c.label === "Pre-EMI")).toBe(true);
    expect(result.cashflows.some((c) => c.label === "EMI")).toBe(true);
    expect(result.summary.totalInvested).toBeCloseTo(20_447_206, 0);
  });
  it("labels the possession month for the page", () => {
    expect(monthLabel("2027-01-01", 60)).toBe("Jan 2032");
    expect(item(result, "costAtPossession").label).toContain("Jan 2032");
  });
});

describe("stamp duty", () => {
  it("adds to both real costs and is paid on day 0", () => {
    const r = underConstruction.compute({ stampDuty: 600_000 }, G);
    expect(Math.round(item(r, "costAtPossession").value as number)).toBe(12_385_000);
    expect(Math.round(item(r, "costAtLoanEnd").value as number)).toBe(21_047_206);
    expect(r.cashflows.find((c) => c.label === "Stamp duty and registration")).toMatchObject({ month: 0, amount: -600_000 });
  });
});

describe("loan modes", () => {
  it("builder pays the interest: it is left out of the buyer's cost and shown apart", () => {
    const r = underConstruction.compute({ mode: "builder-pays" }, G);
    expect(item(r, "costAtPossession").value).toBe(10_000_000);
    expect(Math.round(item(r, "builderPaidInterest").value as number)).toBe(1_785_000);
    expect(r.cashflows.some((c) => c.label === "Pre-EMI")).toBe(false);
  });
  it("full EMI costs less interest than pre-EMI", () => {
    const full = underConstruction.compute({ mode: "full-emi" }, G);
    const pre = underConstruction.compute({}, G);
    expect(item(full, "interestTotal").value as number).toBeLessThan(item(pre, "interestTotal").value as number);
  });
  it("no loan: the real cost is the price, with no interest lines", () => {
    const r = underConstruction.compute({ hasLoan: false }, G);
    expect(item(r, "costAtLoanEnd").value).toBe(10_000_000);
    expect(r.breakdown.some((b) => b.key === "emi")).toBe(false);
    expect(standardResultViolations(r)).toEqual([]);
    expect(r.cashflows.reduce((s, c) => s + c.amount, 0)).toBeCloseTo(-10_000_000, 2);
  });
});

describe("custom payment plan", () => {
  const inputs: InputValues = { customPlan: true, paymentPlan: PLAN };
  it("turns the dated rows into months from the start date and reaches the full price", () => {
    const parsed = parseInputs({ ...defaultsFor(underConstructionSchema), ...inputs }, G.startDate);
    expect(parsed.problems).toEqual([]);
    expect(parsed.planRows?.slice(0, 4).map((r) => r.month)).toEqual([0, 1, 6, 12]);
    expect(parsed.planRows?.at(-1)?.month).toBe(60);
    expect(parsed.payments.reduce((s, p) => s + p.amount, 0)).toBeCloseTo(10_000_000, 2);
  });
  it("uses the dates for interest: the loan at possession is ₹80L and the plan's pre-EMI differs from the even spread's", () => {
    const custom = underConstruction.compute(inputs, G);
    const even = underConstruction.compute({}, G);
    expect(Math.round(item(custom, "loanAtPossession").value as number)).toBe(8_000_000);
    expect(item(custom, "interestBeforePossession").value).not.toBe(item(even, "interestBeforePossession").value);
    expect(Math.round(item(custom, "interestBeforePossession").value as number)).toBe(1_792_083);
    expect(standardResultViolations(custom)).toEqual([]);
  });
  it("moving a stage later lowers the interest", () => {
    const later = PLAN.map((r) => (r.stage === "Plinth" ? { ...r, date: "2027-12-01" } : r));
    const base = item(underConstruction.compute(inputs, G), "interestBeforePossession").value as number;
    expect(item(underConstruction.compute({ customPlan: true, paymentPlan: later }, G), "interestBeforePossession").value as number).toBeLessThan(base);
  });
  it("an even plan typed in as dated rows gives exactly the default result", () => {
    const rows: RowValue[] = [stage("Upfront", "2027-01-01", 20), ...Array.from({ length: 20 }, (_, k) => {
      const d = new Date(Date.UTC(2027, k * 3, 1)).toISOString().slice(0, 10);
      return stage(`Q${k + 1}`, d, 4);
    })];
    const typed = underConstruction.compute({ customPlan: true, paymentPlan: rows }, G);
    const byDefault = underConstruction.compute({}, G);
    expect(item(typed, "costAtLoanEnd").value as number).toBeCloseTo(item(byDefault, "costAtLoanEnd").value as number, 4);
  });
  it("rejects a missing date, a total that is not 100%, and a date after possession, with a message on the plan field", () => {
    const run = (rows: RowValue[]) => {
      try {
        underConstruction.compute({ customPlan: true, paymentPlan: rows }, G);
        return [];
      } catch (e) {
        return e instanceof InputValidationError ? e.errors : [];
      }
    };
    expect(run([stage("A", "", 100)])[0]).toMatchObject({ key: "paymentPlan", message: expect.stringContaining("no date") });
    expect(run([stage("A", "2027-01-01", 80)])[0].message).toContain("add up to 80%");
    expect(run([stage("A", "2033-01-01", 100)])[0].message).toContain("after possession (Jan 2032)");
    expect(run([stage("A", "2026-06-01", 100)])[0].message).toContain("before booking");
  });
  it("the plan field is ignored while the checkbox is off", () => {
    expect(() => underConstruction.compute({ customPlan: false, paymentPlan: [stage("A", "", 5)] }, G)).not.toThrow();
  });
  it("rejects an upfront payment above the price", () => {
    expect(() => underConstruction.compute({ upfront: 20_000_000 }, G)).toThrow(/cannot be more than the flat price/);
  });
});

describe("a payment due in the possession month", () => {
  const plan: RowValue[] = [stage("On booking", "2027-01-10", 50), stage("Possession", "2032-01-01", 50)];
  it("is never dropped when there is no loan, at any horizon (cashflows always add up to the price)", () => {
    for (const horizonMonths of [12, 59, 60, 61, 120]) {
      const r = underConstruction.compute({ hasLoan: false, customPlan: true, paymentPlan: plan }, { ...G, horizonMonths });
      expect(r.cashflows.reduce((sum, c) => sum + c.amount, 0)).toBeCloseTo(-10_000_000, 2);
    }
  });
  it("with a loan, cashflows plus the exit settle to price + interest paid within the horizon", () => {
    for (const horizonMonths of [12, 60, 61, 300]) {
      const r = underConstruction.compute({ customPlan: true, paymentPlan: plan }, { ...G, horizonMonths });
      const total = -r.cashflows.reduce((sum, c) => sum + c.amount, 0);
      expect(total).toBeGreaterThanOrEqual(10_000_000 - 1);
      expect(total).toBeLessThanOrEqual(21_000_000);
    }
  });
});

describe("hidden fields", () => {
  it("a stale invalid plan never blocks the result while the checkbox is off", () => {
    expect(() => underConstruction.compute({ customPlan: false, paymentPlan: [{ stage: "A", date: "", pct: Number.NaN }] }, G)).not.toThrow();
  });
});

describe("compare horizon", () => {
  it("a 10-year horizon settles what is still owed so every card ends on the same date", () => {
    const r = underConstruction.compute({}, { ...G, horizonMonths: 120 });
    expect(r.cashflows.at(-1)).toMatchObject({ kind: "exit", month: 120 });
    expect(r.warnings[0]).toMatch(/treated as paid off/);
    expect(r.timeline).toHaveLength(121);
    expect(standardResultViolations(r)).toEqual([]);
    expect(item(r, "costAtLoanEnd").value).toBeCloseTo(20_447_206, 0);
  });
  it("a 1-year horizon still works", () => {
    expect(standardResultViolations(underConstruction.compute({}, { ...G, horizonMonths: 12 }))).toEqual([]);
  });
});

describe("under-construction home: expected sale at the end of the compare period", () => {
  const sellAt = (years: number, growthPct: number, extra: InputValues = {}) =>
    underConstruction.compute({ stampDuty: 600_000, growthPct, ...extra }, { ...G, horizonMonths: years * 12 });
  const sale = (r: ReturnType<typeof underConstruction.compute>) => r.cashflows.find((c) => c.label === "Sale of the flat");

  it("counts no sale and no return when the field is blank (today's behaviour)", () => {
    const r = underConstruction.compute({ stampDuty: 600_000, growthPct: null }, G);
    expect(sale(r)).toBeUndefined();
    expect(r.summary.moneyReceived).toBe(0);
  });
  it("a typed 0 sells at the builder's price, which is different from leaving it blank", () => {
    expect(Math.round(sale(sellAt(10, 0))!.amount)).toBe(10_000_000);
    expect(sale(underConstruction.compute({ growthPct: null }, { ...G, horizonMonths: 120 }))).toBeUndefined();
  });
  it("sells at the builder's price grown yearly: 10 years at 6% is ₹1.79 Cr, and the ₹70.5L still owed is repaid out of it", () => {
    const r = sellAt(10, 6);
    expect(Math.round(sale(r)!.amount)).toBe(17_908_477);
    const repaid = r.cashflows.find((c) => c.label === "Balance owed at the compare horizon")!;
    expect(Math.round(-repaid.amount)).toBe(7_050_175);
    expect(sale(r)!.month).toBe(120);
    expect(r.summary.xirrPct).toBeGreaterThan(3);
    expect(r.summary.xirrPct).toBeLessThan(6);
  });
  it("25 years at 6%: ₹4.29 Cr, loan already paid off, return a plausible 4–7%", () => {
    const r = sellAt(25, 6);
    expect(Math.round(sale(r)!.amount)).toBe(42_918_707);
    expect(r.summary.xirrPct).toBeGreaterThan(4);
    expect(r.summary.xirrPct).toBeLessThan(7);
    expect(r.timeline[r.timeline.length - 1].value).toBeCloseTo(42_918_707, -1);
  });
  it("counts no sale when the compare period ends before possession, and says so", () => {
    const r = sellAt(4, 6);
    expect(sale(r)).toBeUndefined();
    expect(r.warnings.join(" ")).toMatch(/before possession/i);
    expect(r.summary.moneyReceived).toBe(0);
  });
  it("still meets the standard result contract with a sale", () => {
    expect(standardResultViolations(sellAt(10, 6))).toEqual([]);
  });
  it("a negative growth rate sells below the builder's price", () => {
    expect(sale(sellAt(10, -2))!.amount).toBeLessThan(10_000_000);
  });
});
