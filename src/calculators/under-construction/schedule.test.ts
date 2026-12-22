import { describe, expect, it } from "vitest";
import { buildPlan, evenPlan, planFromRows, planProblems, type UnderConstructionParams } from "./schedule";

const CRORE = 10_000_000;
const LAKH = 100_000;
/** ₹1 crore flat, ₹20L upfront, 8.5%, 5 years to possession, 20-year EMI afterwards. */
const BASE: UnderConstructionParams = { price: CRORE, upfront: 20 * LAKH, possessionMonths: 60, hasLoan: true, ratePct: 8.5, tenureMonths: 240, mode: "pre-emi" };

describe("pre-EMI (interest only on what the bank has paid the builder)", () => {
  const plan = buildPlan(BASE);

  it("charges 3 × slice × (1+2+…+20) × r in pre-EMI: ₹4L slices released at the start of 20 quarters at 8.5% = ₹17.85L", () => {
    const slice = 4 * LAKH;
    const expected = 3 * slice * ((20 * 21) / 2) * (0.085 / 12);
    expect(plan.constructionInterest).toBeCloseTo(expected, 4);
    expect(Math.round(plan.constructionInterest)).toBe(1_785_000);
  });

  it("charges interest on the cumulative amount: ₹4L in months 1-3, ₹8L in months 4-6, ₹80L in months 58-60", () => {
    expect(plan.months[0].loanAmount).toBe(4 * LAKH);
    expect(plan.months[0].interest).toBeCloseTo(4 * LAKH * 0.085 / 12, 6);
    expect(plan.months[3].loanAmount).toBe(8 * LAKH);
    expect(plan.months[59].loanAmount).toBeCloseTo(80 * LAKH, 4);
    expect(plan.months[59].principal).toBe(0);
    expect(plan.months[59].payment).toBeCloseTo(plan.months[59].interest, 6);
  });

  it("EMI after possession equals the bank formula on ₹80L, 8.5%, 20 years (₹43,391 per ₹50L × 1.6 ≈ ₹69,426)", () => {
    expect(Math.round(plan.emiAfterPossession)).toBe(69_426);
    expect(plan.loanAtPossession).toBeCloseTo(80 * LAKH, 4);
  });

  it("shows the two costs: ≈₹1.18 crore at possession and ≈₹2.04 crore when the loan ends; EMI principal is not added on top of the price", () => {
    expect(Math.round(plan.costAtPossession)).toBe(11_785_000);
    const emiInterest = 240 * plan.emiAfterPossession - 80 * LAKH;
    expect(emiInterest).toBeGreaterThan(8_650_000);
    expect(emiInterest).toBeLessThan(8_670_000);
    expect(plan.costAtLoanEnd).toBeCloseTo(CRORE + plan.constructionInterest + emiInterest, 0);
    expect(plan.costAtLoanEnd).toBeGreaterThan(2.0 * CRORE);
    expect(plan.costAtLoanEnd).toBeLessThan(2.1 * CRORE);
  });

  it("repays exactly the loan: principal adds up to ₹80L and the last closing balance is 0", () => {
    const repaid = plan.months.reduce((s, m) => s + m.principal, 0);
    expect(repaid).toBeCloseTo(80 * LAKH, 2);
    expect(plan.months.at(-1)!.closing).toBe(0);
    expect(plan.months).toHaveLength(300);
  });

  it("every EMI month splits into interest on the opening balance plus principal", () => {
    for (const m of plan.months.filter((x) => x.phase === "emi")) {
      expect(m.payment).toBeCloseTo(m.interest + m.principal, 6);
    }
  });

  it("pays the ₹20L upfront from own pocket on day 0", () => {
    expect(plan.ownPayments).toEqual([{ month: 0, amount: 20 * LAKH, label: "Upfront payment" }]);
    expect(plan.loanTotal).toBe(80 * LAKH);
  });
});

describe("builder pays the pre-EMI", () => {
  const plan = buildPlan({ ...BASE, mode: "builder-pays" });
  it("leaves the construction interest out of the buyer's cost: the buyer pays nothing to the bank until possession", () => {
    expect(plan.months.slice(0, 60).every((m) => m.payment === 0)).toBe(true);
    expect(plan.buyerInterestToPossession).toBe(0);
    expect(plan.costAtPossession).toBe(CRORE);
    expect(plan.months[0].paidByBuilder).toBeCloseTo(4 * LAKH * 0.085 / 12, 6);
    expect(plan.constructionInterest).toBeCloseTo(1_785_000, 0);
  });
  it("costs the buyer the EMI interest only", () => {
    expect(plan.costAtLoanEnd).toBeCloseTo(CRORE + 240 * plan.emiAfterPossession - 80 * LAKH, 0);
  });
});

describe("full EMI from the first payment", () => {
  const plan = buildPlan({ ...BASE, mode: "full-emi" });
  it("starts repaying principal while the building is going up and still ends 20 years after possession", () => {
    expect(plan.months[0].principal).toBeGreaterThan(0);
    expect(plan.months).toHaveLength(300);
    expect(plan.months.at(-1)!.closing).toBe(0);
    expect(plan.loanAtPossession).toBeLessThan(80 * LAKH);
  });
  it("repays exactly what the bank paid out", () => {
    expect(plan.months.reduce((s, m) => s + m.principal, 0)).toBeCloseTo(80 * LAKH, 2);
  });
  it("is cheaper in interest than pre-EMI because the balance falls sooner", () => {
    const preEmi = buildPlan(BASE);
    expect(plan.buyerInterestTotal).toBeLessThan(preEmi.buyerInterestTotal);
    expect(plan.months[0].payment).toBeGreaterThan(plan.months[0].interest);
  });
});

describe("buying without a loan", () => {
  const plan = buildPlan({ ...BASE, hasLoan: false });
  it("costs exactly the price: no interest, no bank payments, every instalment from own money", () => {
    expect(plan.buyerInterestTotal).toBe(0);
    expect(plan.costAtPossession).toBe(CRORE);
    expect(plan.costAtLoanEnd).toBe(CRORE);
    expect(plan.months.every((m) => m.payment === 0 && m.loanAmount === 0)).toBe(true);
    expect(plan.ownPayments.reduce((s, p) => s + p.amount, 0)).toBeCloseTo(CRORE, 4);
  });
  it("still tracks the price owed to the builder, falling to 0 at the last instalment", () => {
    expect(plan.months[0].unpaidPrice).toBeCloseTo(76 * LAKH, 4);
    expect(plan.months.at(-1)!.unpaidPrice).toBeCloseTo(0, 4);
  });
});

describe("zero-rate and edge cases", () => {
  it("a 0% loan has no interest and an EMI of loan ÷ months", () => {
    const plan = buildPlan({ ...BASE, ratePct: 0 });
    expect(plan.buyerInterestTotal).toBe(0);
    expect(plan.emiAfterPossession).toBeCloseTo(80 * LAKH / 240, 4);
  });
  it("paying the whole price upfront leaves no loan", () => {
    const plan = buildPlan({ ...BASE, upfront: CRORE });
    expect(plan.loanTotal).toBe(0);
    expect(plan.buyerInterestTotal).toBe(0);
    expect(plan.emiAfterPossession).toBe(0);
  });
  it("a possession that is not a multiple of 3 months still releases the whole price", () => {
    const plan = buildPlan({ ...BASE, possessionMonths: 14 });
    expect(plan.loanTotal).toBeCloseTo(80 * LAKH, 4);
    expect(plan.months.reduce((s, m) => s + m.principal, 0)).toBeCloseTo(80 * LAKH, 2);
  });
  it("no figure is NaN or infinite", () => {
    for (const mode of ["pre-emi", "builder-pays", "full-emi"] as const) {
      const plan = buildPlan({ ...BASE, mode });
      for (const v of [plan.costAtPossession, plan.costAtLoanEnd, plan.emiAfterPossession, plan.loanAtPossession]) expect(Number.isFinite(v)).toBe(true);
    }
  });
});

describe("custom payment plan (each row = total % of the price paid by then)", () => {
  const rows = [
    { stage: "Booking", month: 0, pct: 10 },
    { stage: "Foundation", month: 6, pct: 20 },
    { stage: "First floor", month: 18, pct: 40 },
    { stage: "Fifth floor", month: 36, pct: 70 },
    { stage: "Finishing", month: 54, pct: 90 },
    { stage: "Possession", month: 60, pct: 100 },
  ];
  const plan = buildPlan({ ...BASE, payments: planFromRows(CRORE, rows) });

  it("turns running totals into amounts due: 20% by foundation after 10% at booking means 10% is demanded then", () => {
    expect(planFromRows(CRORE, rows).map((p) => [p.month, p.amount / LAKH])).toEqual([[0, 10], [6, 10], [18, 20], [36, 30], [54, 20], [60, 10]]);
    expect(planFromRows(CRORE, [{ stage: "x", month: 12, pct: 20 }, { stage: "y", month: 30, pct: 50 }, { stage: "z", month: 60, pct: 100 }]).map((p) => p.amount / LAKH)).toEqual([20, 30, 50]);
  });

  it("uses the buyer's ₹20L against the first rows before the bank pays anything", () => {
    expect(plan.ownPayments.map((p) => [p.month, p.amount])).toEqual([[0, 10 * LAKH], [6, 10 * LAKH]]);
    expect(plan.months[0].loanAmount).toBe(0);
    expect(plan.months[5].loanAmount).toBe(0);
    expect(plan.months[18].loanAmount).toBeCloseTo(20 * LAKH, 4);
  });

  it("interest follows the months in the plan: the bank pays ₹20L at month 18, ₹50L in all at 36, ₹70L at 54, the last ₹10L at possession", () => {
    expect(plan.months[35].loanAmount).toBeCloseTo(20 * LAKH, 4);
    expect(plan.months[36].loanAmount).toBeCloseTo(50 * LAKH, 4);
    expect(plan.months[54].loanAmount).toBeCloseTo(70 * LAKH, 4);
    const expected = (20 * LAKH * 18 + 50 * LAKH * 18 + 70 * LAKH * 6) * 0.085 / 12;
    expect(plan.constructionInterest).toBeCloseTo(expected, 2);
    expect(plan.loanTotal).toBe(80 * LAKH);
    expect(plan.loanAtPossession).toBeCloseTo(80 * LAKH, 4);
  });

  it("a plan that pays later costs less interest than the default even spread of the same price", () => {
    expect(plan.constructionInterest).toBeLessThan(buildPlan(BASE).constructionInterest);
  });

  it("a plan that asks for more money early costs more in pre-EMI than the even spread", () => {
    const early = planFromRows(CRORE, [{ stage: "Booking", month: 0, pct: 20 }, { stage: "Slab", month: 3, pct: 90 }, { stage: "Possession", month: 60, pct: 100 }]);
    expect(buildPlan({ ...BASE, payments: early }).constructionInterest).toBeGreaterThan(buildPlan(BASE).constructionInterest);
  });

  it("flags rows that never reach 100%, go down, fall after possession, or are empty — never adjusts them", () => {
    expect(planProblems(rows, 60)).toEqual([]);
    expect(planProblems([{ stage: "A", month: 0, pct: 90 }], 60)[0]).toMatch(/last row reaches 90%/);
    expect(planProblems([{ stage: "A", month: 0, pct: 50 }, { stage: "B", month: 10, pct: 30 }, { stage: "C", month: 20, pct: 100 }], 60)[0]).toMatch(/cannot go down/);
    expect(planProblems([{ stage: "A", month: 61, pct: 100 }], 60)[0]).toMatch(/after possession/);
    expect(planProblems([], 60).join(" ")).toMatch(/at least one/);
    expect(planProblems([{ stage: "A", month: 0, pct: 100.004 }], 60)).toEqual([]);
  });

  it("rows typed out of date order are read in date order", () => {
    const shuffled = [rows[3], rows[0], rows[5], rows[2], rows[1], rows[4]];
    expect(planFromRows(CRORE, shuffled)).toEqual(planFromRows(CRORE, rows));
    expect(planProblems(shuffled, 60)).toEqual([]);
  });

  it("a blank stage name gets a numbered label", () => {
    expect(planFromRows(CRORE, [{ stage: " ", month: 0, pct: 100 }])[0].label).toBe("Stage 1");
  });
});

describe("evenPlan", () => {
  it("is the upfront payment plus equal slices that add up to the price", () => {
    const p = evenPlan(CRORE, 20 * LAKH, 60);
    expect(p).toHaveLength(21);
    expect(p.reduce((s, x) => s + x.amount, 0)).toBeCloseTo(CRORE, 4);
    expect(p[1]).toMatchObject({ month: 0, amount: 4 * LAKH });
    expect(p.at(-1)!.month).toBe(57);
  });
});
