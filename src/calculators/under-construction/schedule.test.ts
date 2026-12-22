import { describe, expect, it } from "vitest";
import { buildPlan, evenPlan, monthsFromStart, splitEachPayment, planFromRows, planProblems, runningTotals, type PlanRow, type UnderConstructionParams } from "./schedule";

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

describe("stamp duty and registration", () => {
  it("is zero by default, so the ₹1 crore check figures above stand", () => {
    expect(buildPlan(BASE).stampDuty).toBe(0);
  });
  it("adds to both costs once, outside the builder's price, and is not funded by the loan or the upfront payment", () => {
    const plain = buildPlan(BASE);
    const withDuty = buildPlan({ ...BASE, stampDuty: 6 * LAKH });
    expect(withDuty.costAtPossession).toBeCloseTo(plain.costAtPossession + 6 * LAKH, 4);
    expect(withDuty.costAtLoanEnd).toBeCloseTo(plain.costAtLoanEnd + 6 * LAKH, 4);
    expect(withDuty.loanTotal).toBe(80 * LAKH);
    expect(withDuty.constructionInterest).toBeCloseTo(plain.constructionInterest, 6);
    expect(withDuty.emiAfterPossession).toBeCloseTo(plain.emiAfterPossession, 6);
  });
  it("counts without a loan too, and a negative amount is ignored", () => {
    expect(buildPlan({ ...BASE, hasLoan: false, stampDuty: 6 * LAKH }).costAtLoanEnd).toBeCloseTo(CRORE + 6 * LAKH, 4);
    expect(buildPlan({ ...BASE, stampDuty: -5 }).stampDuty).toBe(0);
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

describe("custom payment plan (each row = that stage's own % of the price)", () => {
  /** Shaped like a typical builder list: 10% booking, 15% agreement, 20% plinth, then 5% stages. */
  const rows: PlanRow[] = [
    { stage: "On booking", month: 0, pct: 10 },
    { stage: "Agreement", month: 1, pct: 15 },
    { stage: "Plinth", month: 6, pct: 20 },
    { stage: "1st slab", month: 12, pct: 5 },
    { stage: "2nd slab", month: 18, pct: 5 },
    { stage: "3rd slab", month: 24, pct: 5 },
    { stage: "4th slab", month: 30, pct: 5 },
    { stage: "5th slab", month: 36, pct: 5 },
    { stage: "6th slab", month: 42, pct: 5 },
    { stage: "7th slab", month: 46, pct: 5 },
    { stage: "Brick work", month: 50, pct: 5 },
    { stage: "Plaster", month: 54, pct: 5 },
    { stage: "Tiling", month: 57, pct: 5 },
    { stage: "Possession", month: 60, pct: 5 },
  ];
  const plan = buildPlan({ ...BASE, payments: planFromRows(CRORE, rows) });

  it("turns each row into the amount due and shows the running total beside it", () => {
    expect(planFromRows(CRORE, rows).map((p) => p.amount / LAKH).slice(0, 4)).toEqual([10, 15, 20, 5]);
    expect(runningTotals(rows)).toEqual([10, 25, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100]);
  });

  it("uses the buyer's ₹20L against the first rows before the bank pays anything", () => {
    expect(plan.ownPayments.map((p) => [p.month, p.amount])).toEqual([[0, 10 * LAKH], [1, 10 * LAKH]]);
    expect(plan.months[0].ownToBuilder).toBe(10 * LAKH);
    expect(plan.months[1].ownToBuilder).toBe(10 * LAKH);
    expect(plan.months[1].loanAmount).toBe(5 * LAKH);
    expect(plan.months[0].loanAmount).toBe(0);
  });

  it("interest follows the months in the plan: ₹5L from month 2, ₹25L from month 7, up to the full ₹80L at possession", () => {
    expect(plan.months[1].loanAmount).toBeCloseTo(5 * LAKH, 4);
    expect(plan.months[5].loanAmount).toBeCloseTo(5 * LAKH, 4);
    expect(plan.months[6].loanAmount).toBeCloseTo(25 * LAKH, 4);
    expect(plan.loanTotal).toBe(80 * LAKH);
    expect(plan.loanAtPossession).toBeCloseTo(80 * LAKH, 4);
    expect(plan.months.reduce((s, m) => s + m.principal, 0)).toBeCloseTo(80 * LAKH, 2);
  });

  it("a plan that front-loads payments costs more pre-EMI than the even spread", () => {
    expect(plan.constructionInterest).toBeGreaterThan(buildPlan(BASE).constructionInterest);
  });

  it("an even plan typed in as custom rows gives exactly the default result", () => {
    const evenRows: PlanRow[] = [{ stage: "Upfront", month: 0, pct: 20 }, ...Array.from({ length: 20 }, (_, k) => ({ stage: `Q${k + 1}`, month: k * 3, pct: 4 }))];
    const typed = buildPlan({ ...BASE, payments: planFromRows(CRORE, evenRows) });
    const byDefault = buildPlan(BASE);
    expect(typed.constructionInterest).toBeCloseTo(byDefault.constructionInterest, 4);
    expect(typed.costAtLoanEnd).toBeCloseTo(byDefault.costAtLoanEnd, 4);
    expect(typed.months.map((m) => Math.round(m.loanAmount))).toEqual(byDefault.months.map((m) => Math.round(m.loanAmount)));
  });

  it("shows the buyer's own payments to the builder in their own column, apart from principal", () => {
    expect(plan.months.reduce((s, m) => s + m.ownToBuilder, 0)).toBeCloseTo(20 * LAKH, 4);
    expect(plan.months.every((m) => m.phase === "emi" || m.principal === 0)).toBe(true);
    const noLoan = buildPlan({ ...BASE, hasLoan: false });
    expect(noLoan.months.reduce((s, m) => s + m.ownToBuilder, 0)).toBeCloseTo(CRORE, 4);
    const atPossession = buildPlan({ ...BASE, hasLoan: false, payments: planFromRows(CRORE, [{ stage: "All", month: 60, pct: 100 }]) });
    expect(atPossession.months.at(-1)!.ownToBuilder).toBeCloseTo(CRORE, 4);
    expect(atPossession.months.at(-1)!.unpaidPrice).toBeCloseTo(0, 4);
  });

  it("splits each row between own money and the bank: row 2 straddles the point where the ₹20L upfront runs out, row 3 is all bank", () => {
    const split = splitEachPayment(planFromRows(CRORE, rows), 20 * LAKH, true);
    expect(split.slice(0, 4).map((p) => [p.label, p.fromOwn / LAKH, p.fromLoan / LAKH])).toEqual([
      ["On booking", 10, 0],
      ["Agreement", 10, 5],
      ["Plinth", 0, 20],
      ["1st slab", 0, 5],
    ]);
    expect(split.reduce((s, p) => s + p.fromOwn, 0)).toBeCloseTo(20 * LAKH, 6);
    expect(split.reduce((s, p) => s + p.fromLoan, 0)).toBeCloseTo(80 * LAKH, 6);
  });

  it("without a loan every row is paid from own money", () => {
    expect(splitEachPayment(planFromRows(CRORE, rows), 20 * LAKH, false).every((p) => p.fromLoan === 0)).toBe(true);
  });

  it("flags a missing date, a total that is not 100%, dates out of order and rows after possession — never adjusts them", () => {
    expect(planProblems(rows, 60)).toEqual([]);
    expect(planProblems([{ stage: "A", month: 0, pct: 90 }], 60)[0]).toMatch(/add up to 90%.*100%/);
    expect(planProblems([{ stage: "A", month: 0, pct: 50 }, { stage: "B", month: NaN, pct: 50 }], 60)[0]).toMatch(/Row 2 has no date/);
    expect(planProblems([{ stage: "A", month: 10, pct: 50 }, { stage: "B", month: 5, pct: 50 }], 60)[0]).toMatch(/in order/);
    expect(planProblems([{ stage: "A", month: 61, pct: 100 }], 60)[0]).toMatch(/after possession/);
    expect(planProblems([], 60).join(" ")).toMatch(/at least one/);
    expect(planProblems([{ stage: "A", month: 0, pct: 100.004 }], 60)).toEqual([]);
    expect(planProblems([{ stage: "A", month: -1, pct: 100 }], 60)[0]).toMatch(/before booking/);
  });

  it("names months with the formatter it is given", () => {
    expect(planProblems([{ stage: "A", month: 61, pct: 100 }], 60, (m) => `Jan ${2027 + Math.floor(m / 12)}`)[0]).toContain("Jan 2032");
  });

  it("a blank stage name gets a numbered label", () => {
    expect(planFromRows(CRORE, [{ stage: " ", month: 0, pct: 100 }])[0].label).toBe("Stage 1");
  });
});

describe("monthsFromStart", () => {
  it("counts calendar months between the start date and a row's date, ignoring the day", () => {
    expect(monthsFromStart("2027-01-15", "2027-01-31")).toBe(0);
    expect(monthsFromStart("2027-01-15", "2027-03-01")).toBe(2);
    expect(monthsFromStart("2027-11-10", "2032-01-05")).toBe(50);
    expect(monthsFromStart("2027-01-01", "2026-12-31")).toBe(-1);
  });
  it("is NaN for a missing date", () => {
    expect(monthsFromStart("2027-01-01", "")).toBeNaN();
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
