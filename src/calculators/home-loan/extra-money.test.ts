import { describe, expect, it } from "vitest";
import homeLoan from "./index";
import { buildSchedule, type LoanParams } from "./schedule";
import { runExtraMoney } from "./extra-money";
import type { GlobalAssumptions, InputValues } from "../core/types";

const LOAN: LoanParams = {
  loanAmount: 5_000_000, ratePct: 9, tenureMonths: 240, yearlyPrepayment: 10_000, extraEveryMonth: true, mode: "tenure",
  oneTimePrepayment: 0, oneTimePrepaymentMonth: 0, newRatePct: 9, rateChangeAfterMonths: 0,
};
/** Effective yearly return that equals the loan's 9% a year charged monthly, so money earns exactly what prepaying saves. */
const BREAK_EVEN_RETURN_PCT = (Math.pow(1 + 0.09 / 12, 12) - 1) * 100;

describe("extra money every month", () => {
  it("prepaying every month saves more interest than the same money prepaid once a year", () => {
    const monthly = buildSchedule({ ...LOAN, yearlyPrepayment: 10_000, extraEveryMonth: true });
    const yearly = buildSchedule({ ...LOAN, yearlyPrepayment: 120_000, extraEveryMonth: false });
    expect(monthly.totalInterest).toBeLessThan(yearly.totalInterest);
    expect(monthly.rows[0].prepayment).toBe(10_000);
    expect(yearly.rows[0].prepayment).toBe(0);
    expect(yearly.rows[11].prepayment).toBe(120_000);
  });
});

describe("prepay versus invest, same money (the fair-comparison invariant)", () => {
  for (const horizon of [60, 120, 300]) {
    for (const destination of ["prepayThenInvest", "invest"] as const) {
      it(`${destination}: every month pays out the same total (${horizon} months)`, () => {
        const run = runExtraMoney(LOAN, destination, 12, horizon);
        const other = runExtraMoney(LOAN, destination === "invest" ? "prepayThenInvest" : "invest", 12, horizon);
        expect(run.outgo).toHaveLength(horizon);
        run.outgo.forEach((paid, i) => expect(paid).toBeCloseTo(other.outgo[i], 6));
        expect(run.outgo[0]).toBeCloseTo(buildSchedule({ ...LOAN, yearlyPrepayment: 0 }).firstEmi + 10_000, 6);
      });
    }
  }

  it("when the investment earns exactly what the loan charges, both paths end equally rich", () => {
    for (const horizon of [60, 120, 300]) {
      const prepay = runExtraMoney(LOAN, "prepayThenInvest", BREAK_EVEN_RETURN_PCT, horizon);
      const invest = runExtraMoney(LOAN, "invest", BREAK_EVEN_RETURN_PCT, horizon);
      expect(Math.abs(prepay.netWorth - invest.netWorth)).toBeLessThan(1);
    }
  });

  it("a higher return favours investing, a lower one favours prepaying", () => {
    const at = (pct: number) => ({ prepay: runExtraMoney(LOAN, "prepayThenInvest", pct, 120).netWorth, invest: runExtraMoney(LOAN, "invest", pct, 120).netWorth });
    expect(at(14).invest).toBeGreaterThan(at(14).prepay);
    expect(at(6).prepay).toBeGreaterThan(at(6).invest);
  });
});

describe("after the loan ends the whole EMI keeps being invested", () => {
  it("a rate cut does not shrink the monthly payout once the no-prepayment loan is over", () => {
    const cut: LoanParams = { ...LOAN, ratePct: 8.75, newRatePct: 6, rateChangeAfterMonths: 60 };
    const run = runExtraMoney(cut, "invest", 12, 300);
    const lastLoanMonth = buildSchedule({ ...cut, yearlyPrepayment: 0 }).rows.length;
    expect(lastLoanMonth).toBeLessThan(300);
    expect(run.outgo[lastLoanMonth + 5]).toBeCloseTo(run.outgo[lastLoanMonth - 5], 6);
  });
});

describe("home loan card with extra money going to a SIP-style investment", () => {
  const globals: GlobalAssumptions = { startDate: "2026-04-01", horizonMonths: 120, inflationPct: 6, taxSlabPct: 30 };
  const inputs = (over: InputValues): InputValues => ({ loanAmount: 5_000_000, ratePct: 8.75, tenureYears: 20, yearlyPrepayment: 10_000, extraFrequency: "monthly", extraGoesTo: "invest", investReturnPct: 12, ...over });

  it("two cards with the same inputs differ only by where the extra money goes, and show equal money paid out", () => {
    const prepay = homeLoan.compute(inputs({ extraGoesTo: "prepayThenInvest" }), globals);
    const invest = homeLoan.compute(inputs({ extraGoesTo: "invest" }), globals);
    const paidMonthly = (r: typeof prepay) => r.cashflows.filter((c) => c.kind !== "exit").reduce((t, c) => t + c.amount, 0);
    expect(paidMonthly(prepay)).toBeCloseTo(paidMonthly(invest), 4);
  });

  it("default path plausibility: investing ₹10,000 a month at 12% beats prepaying a 8.75% loan over 10 years, by a sane margin", () => {
    const prepay = homeLoan.compute(inputs({ extraGoesTo: "prepayThenInvest" }), globals);
    const invest = homeLoan.compute(inputs({ extraGoesTo: "invest" }), globals);
    const edge = invest.summary.finalValue - prepay.summary.finalValue;
    expect(edge).toBeGreaterThan(0);
    expect(edge).toBeLessThan(2_000_000);
    expect(prepay.timeline).toHaveLength(121);
    expect(invest.afterTax.summary.totalGain).toBeLessThanOrEqual(invest.summary.totalGain);
  });

  it("leaving the extra money on prepay keeps the original home loan result", () => {
    const legacy = homeLoan.compute({ loanAmount: 5_000_000, ratePct: 8.75, tenureYears: 20, yearlyPrepayment: 100_000 }, globals);
    const same = homeLoan.compute({ loanAmount: 5_000_000, ratePct: 8.75, tenureYears: 20, yearlyPrepayment: 100_000, extraFrequency: "yearly", extraGoesTo: "prepay" }, globals);
    expect(same.cashflows).toEqual(legacy.cashflows);
    expect(same.timeline).toEqual(legacy.timeline);
  });
});
