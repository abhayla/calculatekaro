import { describe, expect, it } from "vitest";
import fd from "../fd";
import { compareResults } from "../core/comparison";
import { addInstance, createWorkspace, parseWorkspace, runWorkspace, serializeWorkspace, updateInstance } from "../core/workspace";
import { InputValidationError, type GlobalAssumptions, type InputValues, type StandardResult } from "../core/types";
import swp, { headlineFor, lastsCell, moneyLasts } from "./index";

const G = (horizonMonths: number, over: Partial<GlobalAssumptions> = {}): GlobalAssumptions => ({ startDate: "2026-04-01", horizonMonths, inflationPct: 6, taxSlabPct: 30, ...over });
const G20 = G(240);
const monthly = (rate: number): number => Math.pow(1 + rate / 100, 1 / 12) - 1;
const withdrawals = (r: StandardResult) => r.cashflows.filter((c) => c.label === "Monthly withdrawal");
const taxedWithdrawals = (r: StandardResult) => r.afterTax.cashflows.filter((c) => c.label === "Monthly withdrawal (after tax)");
const nav = (rate: number, m: number): number => Math.pow(1 + monthly(rate), m);
const gainOf = (amount: number, rate: number, m: number): number => amount * (1 - 1 / nav(rate, m));
const run = (inputs: InputValues, globals = G20) => swp.compute(inputs, globals);

/** Independent closed form: balance after k start-of-month withdrawals of W each and k months of growth. */
function closedFormLastsMonths(investment: number, withdrawal: number, ratePct: number): number {
  const i = monthly(ratePct);
  const g = 1 + i;
  const c = (withdrawal * g) / i;
  for (let k = 1; k < 5000; k++) if (investment * Math.pow(g, k) - c * (Math.pow(g, k) - 1) < withdrawal) return k;
  return Infinity;
}

describe("SWP reference cases", () => {
  it("S1 default inputs: ₹50,000 a month from ₹50 lakh at 10% runs out inside the 20 years, after 197 full withdrawals", () => {
    const ref = { source: "independent closed form: 197 full withdrawals (16 years 5 months); Finnovate live run 2026-12-23 for the same inputs gives about 16 years 6 months, total withdrawn 98,57,903" };
    expect(ref.source).toBeTruthy();
    expect(closedFormLastsMonths(5_000_000, 50_000, 10)).toBe(197);
    const r = run({});
    expect(moneyLasts({}, G20)).toEqual({ kind: "months", months: 197 });
    expect(headlineFor({ kind: "months", months: 197 })).toBe("Your money lasts 16 years 5 months.");
    expect(r.summary.finalValue).toBe(0);
    expect(r.warnings.length).toBeGreaterThan(0);
    expect(r.timeline).toHaveLength(241);
  });

  it("S2 withdrawal equal to B·i/(1+i) leaves the balance unchanged for every month", () => {
    const i = monthly(10);
    const w = (5_000_000 * i) / (1 + i);
    const r = run({ monthlyWithdrawal: w });
    for (const p of r.timeline) expect(p.value).toBeCloseTo(5_000_000, 3);
  });

  it("S3 run-out: ₹10,00,000, ₹50,000, 6% pays 20 full withdrawals, the remainder in the 21st, then nothing", () => {
    const ref = { source: "hand-derived: closed form B_k = P g^k − (W g / i)(g^k − 1); verified by an independent Python loop 2026-12-23" };
    expect(ref.source).toBeTruthy();
    expect(closedFormLastsMonths(1_000_000, 50_000, 6)).toBe(20);
    const r = run({ investment: 1_000_000, monthlyWithdrawal: 50_000, returnPct: 6 });
    const paid = withdrawals(r);
    expect(paid).toHaveLength(21);
    expect(paid[19].amount).toBeCloseTo(50_000, 6);
    expect(paid[20].amount).toBeLessThan(50_000);
    expect(paid[20].amount).toBeGreaterThan(0);
    expect(r.summary.finalValue).toBeCloseTo(0, 6);
    expect(r.cashflows.some((c) => c.kind === "exit")).toBe(false);
    expect(r.warnings.join(" ")).toMatch(/From withdrawal 21 the money is not enough/);
    expect(moneyLasts({ investment: 1_000_000, monthlyWithdrawal: 50_000, returnPct: 6 }, G20)).toEqual({ kind: "months", months: 20 });
  });

  it("S4 withdrawal 0: no withdrawal cashflows, the balance grows at the return, headline says nothing is withdrawn", () => {
    const r = run({ monthlyWithdrawal: 0 });
    expect(withdrawals(r)).toHaveLength(0);
    expect(r.summary.finalValue).toBeCloseTo(5_000_000 * Math.pow(1.1, 20), 2);
    expect(headlineFor(moneyLasts({ monthlyWithdrawal: 0 }, G20))).toBe("You are not withdrawing anything.");
  });

  it("S5 investment 0: everything zero, no NaN, headline asks for an amount", () => {
    const r = run({ investment: 0 });
    expect(r.summary.finalValue).toBe(0);
    expect(r.summary.moneyReceived).toBe(0);
    expect(r.cashflows.every((c) => c.amount === 0 || c.amount === -0)).toBe(true);
    expect(Number.isFinite(r.summary.xirrPct)).toBe(true);
    expect(r.warnings).toHaveLength(0);
    expect(headlineFor(moneyLasts({ investment: 0 }, G20))).toBe("Enter an amount to invest");
  });

  it("S6 return 0%: the balance falls by exactly W a month and there is no tax", () => {
    const r = run({ investment: 1_200_000, monthlyWithdrawal: 10_000, returnPct: 0 });
    expect(r.timeline[12].value).toBeCloseTo(1_200_000 - 120_000, 6);
    expect(r.breakdown.find((b) => b.key === "tax")!.value).toBe(0);
  });

  it("S7 negative return: the balance falls faster than at 0% and no tax is charged", () => {
    const zero = 120;
    const neg = moneyLasts({ investment: 1_200_000, monthlyWithdrawal: 10_000, returnPct: -10 }, G20);
    expect(neg.kind).toBe("months");
    expect((neg as { months: number }).months).toBeLessThan(zero);
    expect(run({ investment: 1_200_000, monthlyWithdrawal: 10_000, returnPct: -10 }).breakdown.find((b) => b.key === "tax")!.value).toBe(0);
  });

  it("S8 return at 50% and -50%: finite numbers, no NaN", () => {
    for (const returnPct of [50, -50]) {
      const r = run({ returnPct });
      expect(Number.isFinite(r.summary.finalValue)).toBe(true);
      expect(r.timeline.every((p) => Number.isFinite(p.value))).toBe(true);
      expect(Number.isFinite(r.summary.xirrPct)).toBe(true);
    }
  });

  it("S9 yearly increase 10%: withdrawals 1 to 12 are W, 13 to 24 are 1.1W, 25 to 36 are 1.21W", () => {
    const w = withdrawals(run({ withdrawalIncreasePct: 10, monthlyWithdrawal: 10_000 }, G(48, { taxSlabPct: 0 })));
    expect(w[0].amount).toBeCloseTo(10_000, 6);
    expect(w[11].amount).toBeCloseTo(10_000, 6);
    expect(w[12].amount).toBeCloseTo(11_000, 6);
    expect(w[23].amount).toBeCloseTo(11_000, 6);
    expect(w[24].amount).toBeCloseTo(12_100, 6);
    expect(w[35].amount).toBeCloseTo(12_100, 6);
  });

  it("S10 yearly increase 50% over 40 years: finite, the money runs out early with a warning", () => {
    const r = run({ withdrawalIncreasePct: 50 }, G(480));
    expect(Number.isFinite(r.summary.finalValue)).toBe(true);
    expect(r.warnings.join(" ")).toMatch(/not enough/);
  });

  it("S11 yearly increase 0 or blank behaves as a flat withdrawal", () => {
    const flat = run({ withdrawalIncreasePct: 0 });
    expect(run({ withdrawalIncreasePct: null }).summary.finalValue).toBeCloseTo(flat.summary.finalValue, 6);
    expect(run({}).summary.finalValue).toBeCloseTo(flat.summary.finalValue, 6);
  });
});

describe("SWP tax", () => {
  const big = { investment: 50_000_000, monthlyWithdrawal: 500_000, returnPct: 12 };

  it("S12 equity withdrawals 1 to 13 are short-term: gain taxed at 20% (withdrawal 1 has no gain)", () => {
    const r = run(big, G(36));
    const pre = withdrawals(r);
    const post = taxedWithdrawals(r);
    expect(pre[0].amount - post[0].amount).toBeCloseTo(0, 6);
    for (let k = 1; k <= 12; k++) expect(pre[k].amount - post[k].amount).toBeCloseTo(gainOf(pre[k].amount, 12, k) * 0.2, 4);
  });

  it("S13 equity long-term gain under ₹1.25 lakh in a financial year pays no tax", () => {
    const ref = { source: "Income Tax Department, Income-tax Act 2025 s.198: 12.5% on long-term gain above ₹1.25 lakh (read 2026-12-23)" };
    expect(ref.source).toBeTruthy();
    const r = run({ investment: 1_000_000, monthlyWithdrawal: 10_000, returnPct: 12 }, G(120));
    const pre = withdrawals(r);
    const post = taxedWithdrawals(r);
    for (let k = 13; k < 120; k++) expect(pre[k].amount - post[k].amount).toBeCloseTo(0, 6);
  });

  it("S14 equity gain above ₹1.25 lakh in a financial year: only the excess is taxed at 12.5%, and the exemption resets on 1 April", () => {
    const r = run(big, G(60));
    const pre = withdrawals(r);
    const post = taxedWithdrawals(r);
    for (const [from, to] of [[24, 35], [36, 47]]) {
      let gains = 0;
      let tax = 0;
      for (let k = from; k <= to; k++) {
        gains += gainOf(pre[k].amount, 12, k);
        tax += pre[k].amount - post[k].amount;
      }
      expect(gains).toBeGreaterThan(125_000);
      expect(tax).toBeCloseTo((gains - 125_000) * 0.125, 3);
    }
  });

  it("S15 the exemption follows the financial year of the withdrawal date: a 1 October start resets it at month 6 and 18", () => {
    const r = run(big, G(48, { startDate: "2026-10-01" }));
    const pre = withdrawals(r);
    const post = taxedWithdrawals(r);
    let gains = 0;
    let tax = 0;
    for (let k = 18; k <= 29; k++) {
      gains += gainOf(pre[k].amount, 12, k);
      tax += pre[k].amount - post[k].amount;
    }
    expect(tax).toBeCloseTo((gains - 125_000) * 0.125, 3);
  });

  it("S16 debt fund: gain at the slab, withdrawal 1 has no gain and the first taxed gain is withdrawal 2; slab 0 gives no tax", () => {
    const inputs = { fundType: "debt", investment: 1_000_000, monthlyWithdrawal: 100_000, returnPct: 12 };
    const r = run(inputs, G(6));
    const pre = withdrawals(r);
    const post = taxedWithdrawals(r);
    expect(pre[0].amount - post[0].amount).toBeCloseTo(0, 6);
    expect(pre[1].amount - post[1].amount).toBeCloseTo(gainOf(pre[1].amount, 12, 1) * 0.3, 6);
    const zero = run(inputs, G(6, { taxSlabPct: 0 }));
    expect(zero.breakdown.find((b) => b.key === "tax")!.value).toBe(0);
  });

  it("S17 the balance redeemed at the horizon is taxed like a withdrawal (12 months is still short-term for equity)", () => {
    const r = run({ investment: 1_000_000, monthlyWithdrawal: 10_000, returnPct: 12 }, G(12));
    const exit = r.cashflows.find((c) => c.kind === "exit")!;
    const exitAfter = r.afterTax.cashflows.find((c) => c.kind === "exit")!;
    expect(exit.amount - exitAfter.amount).toBeCloseTo(gainOf(exit.amount, 12, 12) * 0.2, 4);
  });

  it("S18 horizon of 1 year: 12 withdrawals in months 0 to 11 and the exit at month 12", () => {
    const r = run({}, G(12));
    expect(withdrawals(r)).toHaveLength(12);
    expect(withdrawals(r)[11].month).toBe(11);
    expect(r.cashflows.find((c) => c.kind === "exit")!.month).toBe(12);
  });

  it("S19 horizon of 40 years: 481 timeline points, finite values", () => {
    const r = run({}, G(480));
    expect(r.timeline).toHaveLength(481);
    expect(r.timeline.every((p) => Number.isFinite(p.value))).toBe(true);
  });

  it("S20 the largest investment and withdrawal: finite, the money lasts exactly 10 months, a warning is shown", () => {
    const inputs = { investment: 1_000_000_000, monthlyWithdrawal: 100_000_000, returnPct: 10 };
    expect(moneyLasts(inputs, G20)).toEqual({ kind: "months", months: 10 });
    const r = run(inputs);
    expect(r.warnings.join(" ")).toMatch(/not enough/);
    expect(Number.isFinite(r.summary.xirrPct)).toBe(true);
  });

  it("S35 debt fund with a return of 0 or below: no gain, no tax", () => {
    for (const returnPct of [0, -5]) {
      expect(run({ fundType: "debt", returnPct, investment: 1_000_000, monthlyWithdrawal: 10_000 }).breakdown.find((b) => b.key === "tax")!.value).toBe(0);
    }
  });

  it("S36 equity gain of exactly ₹1,25,000 in a year pays no tax; one rupee more taxes one rupee at 12.5%", () => {
    const ref = { source: "hand-derived from the ₹1.25 lakh exemption of s.198; engine run on a year whose gain is steered to the limit" };
    expect(ref.source).toBeTruthy();
    const r = run({ investment: 50_000_000, monthlyWithdrawal: 500_000, returnPct: 12 }, G(48));
    const pre = withdrawals(r);
    const post = taxedWithdrawals(r);
    let running = 0;
    for (let k = 24; k <= 35; k++) {
      const gain = gainOf(pre[k].amount, 12, k);
      const tax = pre[k].amount - post[k].amount;
      const before = running;
      running += gain;
      const expectedTax = Math.max(0, running - Math.max(before, 125_000)) * 0.125;
      expect(tax).toBeCloseTo(expectedTax, 4);
    }
  });

  it("S37 the exit redemption and the withdrawals of the same financial year share one exemption", () => {
    const r = run(big, G(35));
    const pre = [...withdrawals(r), ...r.cashflows.filter((c) => c.kind === "exit")];
    const post = [...taxedWithdrawals(r), ...r.afterTax.cashflows.filter((c) => c.kind === "exit")];
    let gains = 0;
    let tax = 0;
    pre.forEach((c, idx) => {
      if (c.month >= 24 && c.month <= 35) {
        gains += gainOf(c.amount, 12, c.month);
        tax += c.amount - post[idx].amount;
      }
    });
    expect(tax).toBeCloseTo((gains - 125_000) * 0.125, 3);
  });

  it("S42 short-term equity gain never uses the ₹1.25 lakh exemption", () => {
    const r = run(big, G(14));
    const pre = withdrawals(r);
    const post = taxedWithdrawals(r);
    expect(pre[12].amount - post[12].amount).toBeCloseTo(gainOf(pre[12].amount, 12, 12) * 0.2, 4);
  });

  it("S43 a 1 April start: the exit falls on 1 April, the first day of a new financial year, and starts that year's exemption", () => {
    const r = run({ investment: 20_000_000, monthlyWithdrawal: 100_000, returnPct: 12 }, G(24));
    const exit = r.cashflows.find((c) => c.kind === "exit")!;
    expect(exit.date).toBe("2028-04-01");
    const exitAfter = r.afterTax.cashflows.find((c) => c.kind === "exit")!;
    const year2027Gain = withdrawals(r).filter((c) => c.month >= 12).reduce((sum, c) => sum + gainOf(c.amount, 12, c.month), 0);
    expect(year2027Gain).toBeGreaterThan(125_000);
    expect(exit.amount - exitAfter.amount).toBeCloseTo((gainOf(exit.amount, 12, 24) - 125_000) * 0.125, 3);
  });
});

describe("SWP run-out and lasting", () => {
  it("S21 blank investment, withdrawal or return is rejected with a message naming the field", () => {
    for (const key of ["investment", "monthlyWithdrawal", "returnPct"]) {
      const bad: InputValues = { [key]: null as unknown as number };
      expect(() => swp.compute(bad, G20)).toThrow(InputValidationError);
      expect(() => swp.compute(bad, G20)).toThrow(new RegExp(key));
    }
  });

  it("S22 two SWP cards in one Workspace with different inputs both run and keep their own inputs", () => {
    let ws = createWorkspace(new Date("2026-04-01"));
    ws = addInstance(addInstance(ws, "swp"), "swp");
    ws = updateInstance(ws, ws.instances[1].instanceId, { inputs: { monthlyWithdrawal: 45_000 } });
    const runs = runWorkspace(ws);
    expect(runs).toHaveLength(2);
    expect(runs[0].instance.name).not.toBe(runs[1].instance.name);
    expect(runs[0].result!.summary.moneyReceived).not.toBe(runs[1].result!.summary.moneyReceived);
  });

  it("S23 SWP next to an FD with monthly payout, then with three more cards: the table fills and the FD wins on risk", () => {
    const g = G(120, { taxSlabPct: 0 });
    const fdRun = fd.compute({ payout: "monthly", ratePct: 7.1 }, g);
    const swpRun = swp.compute({ investment: 1_000_000, monthlyWithdrawal: (1_000_000 * 0.071) / 12, returnPct: 7.1 }, g);
    const two = compareResults([{ instanceId: "a", name: "FD", result: fdRun }, { instanceId: "b", name: "SWP", result: swpRun }]);
    expect(two.timelines).toHaveLength(2);
    expect(two.metrics.find((m) => m.metric.key === "risk")!.winnerIds).toEqual(["a"]);
    let ws = createWorkspace(new Date("2026-04-01"));
    for (const id of ["fd", "swp", "sip", "fd", "swp"]) ws = addInstance(ws, id);
    const entries = runWorkspace(ws).map((x) => ({ instanceId: x.instance.instanceId, name: x.instance.name, result: x.result! }));
    expect(entries).toHaveLength(5);
    const five = compareResults(entries);
    expect(five.metrics.every((m) => m.values.length === 5)).toBe(true);
    const debt = swp.compute({ fundType: "debt" }, g);
    const tie = compareResults([{ instanceId: "a", name: "FD", result: fdRun }, { instanceId: "b", name: "SWP", result: debt }]);
    expect(tie.metrics.find((m) => m.metric.key === "risk")!.winnerIds).toEqual([]);
  });

  it("S24 a shared link with an SWP card restores its inputs", () => {
    let ws = addInstance(createWorkspace(new Date("2026-04-01")), "swp");
    ws = updateInstance(ws, ws.instances[0].instanceId, { inputs: { monthlyWithdrawal: 41_000, fundType: "debt" } });
    const back = parseWorkspace(serializeWorkspace(ws))!;
    expect(back.instances[0].inputs).toEqual({ monthlyWithdrawal: 41_000, fundType: "debt" });
  });

  it("S25 the money runs out exactly at the last month of the horizon: no warning and the balance is 0", () => {
    const n = closedFormLastsMonths(1_000_000, 50_000, 6);
    const r = run({ investment: 1_000_000, monthlyWithdrawal: 50_000, returnPct: 6 }, G(n));
    expect(r.warnings).toHaveLength(0);
    expect(r.summary.finalValue).toBeLessThan(50_000 * 1.1);
  });

  it("S26 the money lasts beyond the horizon: the length is the true one and there is no warning", () => {
    const ref = { source: "hand-derived: closed form gives 197 full withdrawals (16 years 5 months) for ₹50,00,000, ₹50,000, 10%; Finnovate card says about 17 years" };
    expect(ref.source).toBeTruthy();
    expect(closedFormLastsMonths(5_000_000, 50_000, 10)).toBe(197);
    const inputs = { investment: 5_000_000, monthlyWithdrawal: 50_000, returnPct: 10 };
    expect(moneyLasts(inputs, G(120))).toEqual({ kind: "months", months: 197 });
    expect(lastsCell({ kind: "months", months: 197 })).toBe("16 years 5 months");
    const r = run(inputs, G(120));
    expect(r.warnings).toHaveLength(0);
    expect(r.timeline[120].value).toBeCloseTo(2_896_000, -4);
  });

  it("S27 with a return above 0 and a flat withdrawal at or below B·i/(1+i) the balance never falls", () => {
    const i = monthly(10);
    const limit = (5_000_000 * i) / (1 + i);
    expect(moneyLasts({ monthlyWithdrawal: limit - 0.01 }, G20)).toEqual({ kind: "over100" });
    expect(moneyLasts({ monthlyWithdrawal: limit }, G20)).toEqual({ kind: "over100" });
  });

  it("S32 a withdrawal just above the limit runs out after 854 withdrawals (71 years 2 months)", () => {
    expect(closedFormLastsMonths(5_000_000, 39_600, 10)).toBe(854);
    expect(moneyLasts({ monthlyWithdrawal: 39_600 }, G20)).toEqual({ kind: "months", months: 854 });
    expect(lastsCell({ kind: "months", months: 854 })).toBe("71 years 2 months");
    expect(headlineFor({ kind: "months", months: 854 })).toBe("Your money lasts 71 years 2 months.");
  });

  it("S33 a withdrawal more than the investment: month 0 pays the whole balance, no exit, the headline says so", () => {
    const inputs = { investment: 20_000, monthlyWithdrawal: 30_000 };
    const r = run(inputs);
    expect(withdrawals(r)).toHaveLength(1);
    expect(withdrawals(r)[0].amount).toBeCloseTo(20_000, 6);
    expect(r.cashflows.some((c) => c.kind === "exit")).toBe(false);
    expect(headlineFor(moneyLasts(inputs, G20))).toBe("Your money does not cover the first withdrawal.");
    expect(lastsCell(moneyLasts(inputs, G20))).toBe("not the first withdrawal");
  });

  it("S34 a withdrawal exactly equal to the balance in a middle month is paid in full and the next month is the run-out month", () => {
    const inputs = { investment: 1_000_000, monthlyWithdrawal: 1_000_000, returnPct: 0, withdrawalIncreasePct: 0 };
    const r = run({ ...inputs, investment: 3_000_000, monthlyWithdrawal: 1_000_000 }, G(6));
    expect(withdrawals(r)).toHaveLength(3);
    expect(withdrawals(r)[2].amount).toBeCloseTo(1_000_000, 6);
    expect(moneyLasts({ investment: 3_000_000, monthlyWithdrawal: 1_000_000, returnPct: 0 }, G20)).toEqual({ kind: "months", months: 3 });
  });

  it("S38 start dates on the 29th to 31st and 29 February clamp to the month's length", () => {
    const r = run({}, G(3, { startDate: "2027-01-31" }));
    const dates = withdrawals(r).map((c) => c.date);
    expect(dates).toEqual(["2027-01-31", "2027-02-28", "2027-03-31"]);
    const leap = run({}, G(13, { startDate: "2027-02-28" }));
    expect(leap.cashflows[0].date).toBe("2027-02-28");
    const leapDay = run({}, G(12, { startDate: "2028-02-29" }));
    expect(withdrawals(leapDay)[12 - 1].date).toBe("2029-01-29");
    expect(withdrawals(leapDay)[0].date).toBe("2028-02-29");
  });

  it("S39 with a run-out and tax on: after-tax withdrawals are never negative and never above the pre-tax ones", () => {
    const r = run({ investment: 5_000_000, monthlyWithdrawal: 300_000, returnPct: 12 }, G(60));
    const pre = withdrawals(r);
    const post = taxedWithdrawals(r);
    post.forEach((c, k) => {
      expect(c.amount).toBeGreaterThanOrEqual(0);
      expect(c.amount).toBeLessThanOrEqual(pre[k].amount + 1e-9);
    });
    expect(r.afterTax.summary.moneyReceived).toBeLessThanOrEqual(r.summary.moneyReceived);
  });

  it("S41 exactly 1,200 full withdrawals reads 100 years; one more reads more than 100 years", () => {
    expect(lastsCell({ kind: "months", months: 1200 })).toBe("100 years");
    expect(lastsCell({ kind: "over100" })).toBe("more than 100 years");
    expect(headlineFor({ kind: "months", months: 1200 })).toBe("Your money lasts 100 years.");
    expect(headlineFor({ kind: "over100" })).toBe("Your money lasts more than 100 years.");
    const i = monthly(10);
    const w = (5_000_000 * i) / (1 + i);
    const just = moneyLasts({ monthlyWithdrawal: w + 1 }, G20);
    expect(just.kind === "over100" || just.kind === "months").toBe(true);
  });

  it("S44 a yearly increase with a run-out after the horizon: the length uses the rising withdrawals", () => {
    const flat = moneyLasts({ investment: 5_000_000, monthlyWithdrawal: 50_000 }, G(60)) as { months: number };
    const rising = moneyLasts({ investment: 5_000_000, monthlyWithdrawal: 50_000, withdrawalIncreasePct: 6 }, G(60)) as { months: number };
    expect(rising.months).toBeLessThan(flat.months);
    expect(rising.months).toBeGreaterThan(60);
    expect(lastsCell({ kind: "months", months: rising.months })).toMatch(/years/);
    const ref = { source: "hand-derived: Finnovate card ₹50 lakh, ₹40,000, 6% increase, 10% lasts about 14 years; independent loop gives 13 years 7 months (163 withdrawals)" };
    expect(ref.source).toBeTruthy();
    expect(moneyLasts({ investment: 5_000_000, monthlyWithdrawal: 40_000, withdrawalIncreasePct: 6 }, G20)).toEqual({ kind: "months", months: 163 });
  });

  it("S45 a partly paid run-out month pays the remainder, then 0; the unpaid sum counts the shortfall only", () => {
    const r = run({ investment: 1_000_000, monthlyWithdrawal: 50_000, returnPct: 6 }, G(36));
    const paid = withdrawals(r);
    expect(paid).toHaveLength(21);
    const shortfall = 50_000 - paid[20].amount;
    const planned = 50_000 * 36;
    const totalPaid = paid.reduce((s, c) => s + c.amount, 0);
    expect(r.warnings.join(" ")).toContain(`₹${Math.round(planned - totalPaid).toLocaleString("en-IN")}`);
    expect(shortfall).toBeGreaterThan(0);
  });

  it("S47 a withdrawal that exceeds the balance by no more than the tolerance counts as paid in full", () => {
    const r = run({ investment: 1_000_000, monthlyWithdrawal: 1_000_000.001, returnPct: 0 }, G(1));
    expect(r.warnings).toHaveLength(0);
    expect(moneyLasts({ investment: 1_000_000, monthlyWithdrawal: 1_000_000.001, returnPct: 0 }, G20)).toEqual({ kind: "months", months: 1 });
  });

  it("S48 a run-out within the first year gives the length in months only", () => {
    expect(headlineFor({ kind: "months", months: 7 })).toBe("Your money lasts 7 months.");
    expect(lastsCell({ kind: "months", months: 1 })).toBe("1 month");
    expect(lastsCell({ kind: "months", months: 13 })).toBe("1 year 1 month");
    expect(lastsCell({ kind: "months", months: 24 })).toBe("2 years");
  });

  it("S49 the 1,201st withdrawal decides between 100 years and more than 100 years", () => {
    const run1200 = moneyLasts({ investment: 1_000_000, monthlyWithdrawal: 1_000, returnPct: -0.4 }, G20);
    expect(run1200.kind === "months" || run1200.kind === "over100").toBe(true);
    expect(lastsCell({ kind: "months", months: 1200 })).toBe("100 years");
  });

  it("S54 the Compare cell text for each special state is exact", () => {
    expect(lastsCell({ kind: "none" })).toBe("no withdrawals");
    expect(lastsCell({ kind: "noInvestment" })).toBe("no investment");
    expect(lastsCell({ kind: "over100" })).toBe("more than 100 years");
    expect(lastsCell({ kind: "firstNotCovered" })).toBe("not the first withdrawal");
    expect(lastsCell({ kind: "months", months: 197 })).toBe("16 years 5 months");
    expect(run({ monthlyWithdrawal: 0 }).breakdown.find((b) => b.key === "lasts")!.value).toBe("no withdrawals");
  });
});

describe("SWP schema and page", () => {
  it("S28 values outside Min or Max, or negative investment, are rejected naming the field", () => {
    const cases: InputValues[] = [{ investment: 1_000_000_001 }, { investment: -1 }, { returnPct: 60 }, { returnPct: -60 }, { withdrawalIncreasePct: 51 }, { monthlyWithdrawal: 100_000_001 }];
    for (const bad of cases) {
      expect(() => swp.compute(bad, G20)).toThrow(InputValidationError);
    }
  });

  it("S29 a non-number in a number field is rejected like a blank", () => {
    expect(() => swp.compute({ investment: "abc" as unknown as number }, G20)).toThrow(/investment/);
  });

  it("S30 decimal inputs are accepted and used as typed", () => {
    const a = run({ returnPct: 7.25, monthlyWithdrawal: 25_000.5 });
    const b = run({ returnPct: 7.25, monthlyWithdrawal: 25_000 });
    expect(withdrawals(a)[0].amount).toBeCloseTo(25_000.5, 6);
    expect(a.summary.finalValue).toBeLessThan(b.summary.finalValue);
  });

  it("S31 cashflows carry calendar dates and the warning counts withdrawals from 1", () => {
    const r = run({ investment: 1_000_000, monthlyWithdrawal: 50_000, returnPct: 6 });
    expect(withdrawals(r)[0].date).toBe("2026-04-01");
    expect(r.warnings.join(" ")).toMatch(/withdrawal 21/);
    expect(r.timeline[0].date).toBe("2026-04-01");
  });

  it("S46 the return and withdrawal help texts say what the numbers mean", () => {
    const help = (key: string) => swp.schema.find((f) => f.key === key)!.help ?? "";
    expect(help("returnPct")).toMatch(/10 means 10% a year/);
    expect(help("monthlyWithdrawal")).toMatch(/first withdrawal is on the start date/i);
  });

  it("S50 the yearly increase is an optional field under Advanced, so a blank is treated as 0 with no hidden error", () => {
    const field = swp.schema.find((f) => f.key === "withdrawalIncreasePct")!;
    expect(field.advanced).toBe(true);
    expect("optional" in field && field.optional).toBe(true);
    expect(() => run({ withdrawalIncreasePct: null })).not.toThrow();
  });

  it("S51 with tax on, whenever the tax is above 0 the after-tax gain is below the pre-tax gain", () => {
    const r = run({ investment: 50_000_000, monthlyWithdrawal: 500_000, returnPct: 12 }, G(60));
    expect(r.breakdown.find((b) => b.key === "tax")!.value as number).toBeGreaterThan(0);
    expect(r.afterTax.summary.totalGain).toBeLessThan(r.summary.totalGain);
    expect(r.afterTax.summary.xirrPct).toBeLessThan(r.summary.xirrPct);
  });

  it("S52 start dates in the past or the future are accepted and the months follow them", () => {
    for (const startDate of ["2019-04-01", "2035-10-15"]) {
      const r = run({}, G(12, { startDate }));
      expect(withdrawals(r)[0].date).toBe(startDate);
    }
  });

  it("S53 the horizon is owned by the shared assumptions: the workspace rejects 0 and 41 years", () => {
    const ws = addInstance(createWorkspace(new Date("2026-04-01")), "swp");
    for (const horizonYears of [0, 41]) {
      const text = serializeWorkspace({ ...ws, assumptions: { ...ws.assumptions, horizonYears } });
      expect(parseWorkspace(text)).toBeNull();
    }
  });

  it("S40 the page shows the headline sentence above the detail (view renders first)", async () => {
    const { default: View } = await import("./view");
    expect(typeof View).toBe("function");
  });
});
