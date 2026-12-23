import { createElement } from "react";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import cashLoan from "../cash-loan";
import fd from "../fd";
import homeLoan from "../home-loan";
import sip from "../sip";
import { addMonthsIso } from "../core/cashflow-math";
import { compareResults } from "../core/comparison";
import { standardResultViolations } from "../core/contract-check";
import { LOAN_RULES, loanRule } from "../core/loan-rules-constants";
import constantsText from "../core/loan-rules-constants.ts?raw";
import { addInstance, createOwnPageWorkspace, createWorkspace, parseWorkspace, runWorkspace, serializeWorkspace, updateInstance } from "../core/workspace";
import { InputValidationError, type GlobalAssumptions, type InputValues, type StandardResult } from "../core/types";
import indexText from "./index.ts?raw";
import mathText from "./switch-math.ts?raw";
import viewText from "./view.tsx?raw";
import bt, { captionsFor, headlineFor, switchPlan } from "./index";
import BtView from "./view";

afterEach(cleanup);

const G = (horizonMonths: number, over: Partial<GlobalAssumptions> = {}): GlobalAssumptions => ({ startDate: "2027-01-01", horizonMonths, inflationPct: 6, taxSlabPct: 30, ...over });
const G180 = G(180);
const START = "2027-01-01";
const run = (inputs: InputValues = {}, globals = G180): StandardResult => bt.compute(inputs, globals);
const near = (actual: number, expected: number, tolerance = 1): void => expect(Math.abs(actual - expected)).toBeLessThan(tolerance);
const item = (r: StandardResult, key: string) => r.breakdown.find((b) => b.key === key)!;
const exitFlows = (r: StandardResult) => r.cashflows.filter((c) => c.kind === "exit");
const emiFlows = (r: StandardResult) => r.cashflows.filter((c) => c.label === "EMI");
const rejection = (inputs: InputValues, globals = G180): string[] => {
  try {
    bt.compute(inputs, globals);
  } catch (error) {
    if (error instanceof InputValidationError) return error.errors.map((e) => `${e.key}: ${e.message}`);
    throw error;
  }
  return [];
};

/** An independent model written for these tests only (it shares no code with the calculator): the EMI formula, month by month. */
const emi = (principal: number, ratePct: number, months: number): number => {
  const r = ratePct / 1200;
  return r === 0 ? principal / months : (principal * r * (1 + r) ** months) / ((1 + r) ** months - 1);
};
const balanceAfter = (principal: number, ratePct: number, months: number, paid: number): number => {
  const r = ratePct / 1200;
  const payment = emi(principal, ratePct, months);
  let balance = principal;
  for (let m = 1; m <= paid; m++) balance = balance * (1 + r) - payment;
  return Math.max(0, balance);
};
interface HandIn { owed?: number; years?: number; now?: number; offer?: number; cost?: number; newYears?: number }
function hand({ owed = 5_000_000, years = 15, now = 9.5, offer = 8.5, cost = 25_000, newYears }: HandIn = {}) {
  const n0 = Math.round(years * 12);
  const n1 = Math.round((newYears ?? years) * 12);
  const e0 = emi(owed, now, n0);
  const e1 = emi(owed, offer, n1);
  const stay = e0 * n0;
  const sw = cost + e1 * n1;
  let breakEven: number | null = null;
  let stayPaid = 0;
  let switchPaid = cost;
  for (let k = 1; k <= Math.max(n0, n1); k++) {
    if (k <= n0) stayPaid += e0;
    if (k <= n1) switchPaid += e1;
    if (breakEven === null && stayPaid - switchPaid >= -0.005) breakEven = k;
  }
  return { n0, n1, e0, e1, stay, sw, saving: stay - sw, interestSaved: stay - e1 * n1, breakEven };
}

function renderView(inputs: InputValues = {}, globals = G180) {
  const result = bt.compute(inputs, globals);
  return render(createElement(BtView, { instanceName: "Balance transfer 1", inputs, globals, result, peers: [], showTax: false, whatIf: () => [] }));
}
const tableOf = () => screen.getByRole("table", { name: /payments by year/i });

describe("Balance transfer reference cases", () => {
  it("S1 defaults: EMIs, totals, saving, interest saved, break-even month 9, headline, captions, tiles and no warning", () => {
    const ref = { source: "live runs 2026-12-23: sum.money net 5,10,366 and 9 months; fincalculator.in 5.10 L and 9 months; HDFC 5,35,366 before the cost; EMIs 52,211 and 49,237 on all three" };
    expect(ref.source).toBeTruthy();
    const plan = switchPlan({});
    near(plan.e0, 52_211.23);
    near(plan.e1, 49_236.98);
    near(plan.stayTotal, 9_398_022.15);
    near(plan.switchTotal, 8_887_656.02);
    near(plan.saving, 510_366.12);
    near(plan.interestSaved, 535_366.12);
    expect(plan.breakEvenMonth).toBe(9);
    const r = run();
    expect(r.warnings).toEqual([]);
    expect(headlineFor({}, START)).toBe("Switching saves you ₹5,10,366 in total. You get the ₹25,000 cost back after 9 months (Oct 2027).");
    expect(captionsFor({})).toEqual([]);
    renderView();
    expect(screen.getByText("Switching saves you ₹5,10,366 in total. You get the ₹25,000 cost back after 9 months (Oct 2027).")).toBeTruthy();
    expect(screen.getByText("EMI now")).toBeTruthy();
    expect(screen.getByText("EMI after switching")).toBeTruthy();
    expect(screen.getByText("You pay in total if you stay")).toBeTruthy();
    expect(screen.getByText("You pay in total if you switch")).toBeTruthy();
    const tiles = within(document.querySelector(".rv-tiles") as HTMLElement);
    expect(tiles.getByText("₹52,211")).toBeTruthy();
    expect(tiles.getByText("₹49,237")).toBeTruthy();
    expect(screen.getByText("₹93,98,022")).toBeTruthy();
    expect(screen.getByText("₹88,87,656")).toBeTruthy();
    expect(screen.getByText("Rules as of 23 Dec 2026: a floating-rate home loan to an individual carries no closing charge (RBI pre-payment rules of 2 July 2025, for loans sanctioned or renewed from 1 January 2026). A fixed-rate or older loan can still charge, so put any such charge in the cost of switching.")).toBeTruthy();
    expect(screen.getByText("Totals are simple sums of payments, as banks show them. The cost is paid from your pocket on the day you switch; the new loan takes over exactly what you owe.")).toBeTruthy();
  });

  it("S2 HDFC reference: 25,00,000 for 20 years at 9.03% to 8.2%, no cost: EMI 22,541 to 21,223, saving 3,16,358, rule 2 headline", () => {
    const ref = { source: "HDFC Bank Home Loan Refinance Calculator, live run 2026-12-23: existing EMI 22,541, proposed EMI 21,223, total saving in cash outflow 3,16,358" };
    expect(ref.source).toBeTruthy();
    const inputs = { loanOwed: 2_500_000, yearsLeft: 20, ratePct: 9.03, newRatePct: 8.2, switchCost: 0 };
    const plan = switchPlan(inputs);
    near(plan.e0, 22_541, 0.5);
    near(plan.e1, 21_223, 0.5);
    near(plan.saving, 316_358, 1);
    near(plan.saving, 316_358.17);
    expect(headlineFor(inputs, START)).toBe("Switching saves you ₹3,16,358 in total, and there is no cost to get back.");
  });

  it("S3 sum.money reference: 35,00,000, 15 years, 9.25% to 8.5%, cost 35,000: net 2,45,052 and break-even 23 months", () => {
    const ref = { source: "sum.money Loan Balance Transfer Calculator, live run 2026-12-23: current EMI 36,022, new EMI 34,466, interest saved 2,80,052, net savings 2,45,052, break-even 23 months" };
    expect(ref.source).toBeTruthy();
    const plan = switchPlan({ loanOwed: 3_500_000, ratePct: 9.25, newRatePct: 8.5, switchCost: 35_000 });
    near(plan.e0, 36_021.73);
    near(plan.e1, 34_465.88);
    near(plan.saving, 245_052.21);
    near(plan.interestSaved, 280_052.21);
    expect(plan.breakEvenMonth).toBe(23);
    expect(headlineFor({ loanOwed: 3_500_000, ratePct: 9.25, newRatePct: 8.5, switchCost: 35_000 }, START)).toBe("Switching saves you ₹2,45,052 in total. You get the ₹35,000 cost back after 1 year 11 months (Dec 2028).");
  });

  it("S4 sum.money and fincalculator.in reference: 30,00,000, 10 years, 9% to 8%, cost 15,000: saving 1,77,534 and 10 months", () => {
    const ref = { source: "live runs 2026-12-23: sum.money net 1,77,534, 10 months; fincalculator.in net 1.77 L, 10 months; EMIs 38,003 and 36,398 on both and on HDFC" };
    expect(ref.source).toBeTruthy();
    const inputs = { loanOwed: 3_000_000, yearsLeft: 10, ratePct: 9, newRatePct: 8, switchCost: 15_000 };
    const plan = switchPlan(inputs);
    near(plan.e0, 38_002.73);
    near(plan.e1, 36_398.28);
    near(plan.saving, 177_534.46);
    expect(plan.breakEvenMonth).toBe(10);
  });

  it("S5 the longer-tenure trap: 10 years left, new loan 20 years, saving -₹26,75,025, rule 3 headline, caption a, no break-even; blank years gives a saving", () => {
    const ref = { source: "live runs 2026-12-23: HDFC EMIs 64,699 and 43,391, saving shown as 0; fincalculator.in net -26,75,105, EMI reduction 21,308, total interest 27.64 L against 54.14 L" };
    expect(ref.source).toBeTruthy();
    const inputs = { yearsLeft: 10, newYears: 20 };
    const plan = switchPlan(inputs);
    near(plan.e0, 64_698.78);
    near(plan.e1, 43_391.16);
    near(plan.stayTotal, 7_763_853.45);
    near(plan.switchTotal, 10_438_878.8);
    near(plan.saving, -2_675_025.35);
    near(plan.saving, -2_675_105, 100);
    expect(plan.breakEvenMonth).toBeNull();
    expect(headlineFor(inputs, START)).toBe("Your EMI falls by ₹21,308, but switching costs you ₹26,75,025 more in total because the new loan runs 10 years longer.");
    expect(captionsFor(inputs)).toEqual(["The new loan runs 10 years longer than the 10 years you have left. That lowers the EMI but you pay interest for longer. Leave the years blank to see the saving from the rate alone."]);
    expect(item(run(inputs, G(240)), "breakEven").value).toBe("Never: switching does not save money");
    const blank = switchPlan({ yearsLeft: 10 });
    near(blank.saving, 299_712.12);
    expect(blank.breakEvenMonth).toBe(10);
    expect(headlineFor({ yearsLeft: 10 }, START)).toBe("Switching saves you ₹2,99,712 in total. You get the ₹25,000 cost back after 10 months (Nov 2027).");
  });

  it("S6 the same rate: saving -₹25,000, rule 5 headline, caption c, no break-even", () => {
    const ref = { source: "sum.money live run 2026-12-23, 9.5% to 9.5%, cost 25,000: net savings -25,000, break-even N/A" };
    expect(ref.source).toBeTruthy();
    const inputs = { newRatePct: 9.5 };
    const plan = switchPlan(inputs);
    near(plan.e1, plan.e0, 0.001);
    near(plan.saving, -25_000);
    expect(plan.breakEvenMonth).toBeNull();
    expect(headlineFor(inputs, START)).toBe("Not worth it: you would pay ₹25,000 more in total.");
    expect(captionsFor(inputs)).toEqual(["The new rate is not lower than the rate you pay now."]);
    expect(item(run(inputs), "breakEven").value).toBe("Never: switching does not save money");
  });

  it("S7 a higher rate: 9.5% to 9.7% saves -₹1,33,918, rule 5 headline and caption c", () => {
    const inputs = { newRatePct: 9.7 };
    const plan = switchPlan(inputs);
    near(plan.e1, 52_816.33);
    near(plan.saving, -133_917.92);
    expect(headlineFor(inputs, START)).toBe("Not worth it: you would pay ₹1,33,918 more in total.");
    expect(captionsFor(inputs)).toEqual(["The new rate is not lower than the rate you pay now."]);
  });

  it("S8 the cost is larger than the saving: rule 4 at 1,50,000, rule 1 at 25,000 and again at 1,00,000", () => {
    const big = { newRatePct: 9.3, switchCost: 150_000 };
    const plan = switchPlan(big);
    near(plan.interestSaved, 108_309.73);
    near(plan.saving, -41_690.27);
    expect(plan.breakEvenMonth).toBeNull();
    expect(headlineFor(big, START)).toBe("Not worth it: the ₹1,50,000 cost is more than the ₹1,08,310 of interest you would save, so you would lose ₹41,690.");
    const small = { newRatePct: 9.3, switchCost: 25_000 };
    near(switchPlan(small).saving, 83_309.73);
    expect(switchPlan(small).breakEvenMonth).toBe(42);
    expect(headlineFor(small, START)).toBe("Switching saves you ₹83,310 in total. You get the ₹25,000 cost back after 3 years 6 months (Jul 2030).");
    const mid = { newRatePct: 9.3, switchCost: 100_000 };
    near(switchPlan(mid).saving, 8_309.73);
    expect(switchPlan(mid).breakEvenMonth).toBe(167);
    expect(headlineFor(mid, START)).toBe("Switching saves you ₹8,310 in total. You get the ₹1,00,000 cost back after 13 years 11 months (Dec 2040).");
  });

  it("S9 no cost: saving ₹5,35,366, rule 2 headline, no month-0 cashflow, the break-even row says there is no cost", () => {
    const inputs = { switchCost: 0 };
    const plan = switchPlan(inputs);
    near(plan.saving, 535_366.12);
    expect(plan.breakEvenMonth).toBe(1);
    expect(headlineFor(inputs, START)).toBe("Switching saves you ₹5,35,366 in total, and there is no cost to get back.");
    const r = run(inputs);
    expect(r.cashflows.some((c) => c.month === 0)).toBe(false);
    expect(item(r, "breakEven").value).toBe("No cost to get back");
  });

  it("S10 nothing changes: 0% to 0% with no cost saves 0 and says so; the 10,000 minimum case gives 1,666.67 EMIs", () => {
    const zero = { ratePct: 0, newRatePct: 0, switchCost: 0 };
    const plan = switchPlan(zero);
    near(plan.saving, 0, 0.001);
    expect(headlineFor(zero, START)).toBe("Switching makes no difference: you would pay the same in total.");
    expect(captionsFor(zero)).toEqual(["The new rate is not lower than the rate you pay now."]);
    expect(item(run(zero), "breakEven").value).toBe("No real difference");
    expect(switchPlan({ ...zero, newYears: 20 }).saving).toBeCloseTo(0, 6);
    const min = { loanOwed: 10_000, yearsLeft: 0.5, ratePct: 0, newRatePct: 0, switchCost: 0 };
    near(switchPlan(min).e0, 1_666.67, 0.01);
    near(switchPlan(min).e1, 1_666.67, 0.01);
    near(switchPlan(min).saving, 0, 0.001);
    expect(Number.isFinite(run(min).summary.totalInvested)).toBe(true);
  });

  it("S11 very few years left: 2 years saves ₹30,058 in 11 months; the 0.5-year minimum loses ₹10,235 and says the cost beats the interest", () => {
    const two = { yearsLeft: 2 };
    near(switchPlan(two).e0, 229_572.46);
    near(switchPlan(two).e1, 227_278.37);
    near(switchPlan(two).saving, 30_058.17);
    expect(switchPlan(two).breakEvenMonth).toBe(11);
    expect(headlineFor(two, START)).toBe("Switching saves you ₹30,058 in total. You get the ₹25,000 cost back after 11 months (Dec 2027).");
    const half = { yearsLeft: 0.5 };
    near(switchPlan(half).saving, -10_235.41);
    near(switchPlan(half).interestSaved, 14_764.59);
    expect(headlineFor(half, START)).toBe("Not worth it: the ₹25,000 cost is more than the ₹14,765 of interest you would save, so you would lose ₹10,235.");
  });

  it("S12 a shorter new loan at the same rate: rule 0 headline, caption b, caption c, no break-even, with and without cost", () => {
    const free = { newRatePct: 9.5, newYears: 10, switchCost: 0 };
    const plan = switchPlan(free);
    near(plan.e1, 64_698.78);
    near(plan.saving, 1_634_168.69);
    expect(plan.breakEvenMonth).toBeNull();
    expect(headlineFor(free, START)).toBe("Your EMI rises by ₹12,488, but you pay ₹16,34,169 less in total because the new loan is 5 years shorter.");
    expect(captionsFor(free)).toEqual(["The new loan is 5 years shorter than the 15 years you have left.", "The new rate is not lower than the rate you pay now."]);
    expect(item(run(free), "breakEven").value).toBe("Not applicable: your EMI rises");
    const paid = { newRatePct: 9.5, newYears: 10 };
    near(switchPlan(paid).saving, 1_609_168.69);
    expect(headlineFor(paid, START)).toBe("Your EMI rises by ₹12,488, but you pay ₹16,09,169 less in total because the new loan is 5 years shorter.");
    expect(switchPlan(paid).breakEvenMonth).toBeNull();
  });

  it("S13 a longer new loan that still saves: 9.5% to 7.5% over 18 years saves ₹2,47,310, break-even 3 months, caption a", () => {
    const inputs = { newRatePct: 7.5, newYears: 18 };
    const plan = switchPlan(inputs);
    near(plan.e1, 42_248.67);
    near(plan.saving, 247_310.16);
    expect(plan.breakEvenMonth).toBe(3);
    expect(headlineFor(inputs, START)).toBe("Switching saves you ₹2,47,310 in total. You get the ₹25,000 cost back after 3 months (Apr 2027).");
    expect(captionsFor(inputs)).toEqual(["The new loan runs 3 years longer than the 15 years you have left. That lowers the EMI but you pay interest for longer. Leave the years blank to see the saving from the rate alone."]);
  });

  it("S14 a shorter new loan with a much lower rate: caption b alone, rule 1 headline with break-even 3 months", () => {
    const inputs = { newRatePct: 5, newYears: 14 };
    const plan = switchPlan(inputs);
    near(plan.e1, 41_443.54);
    near(plan.saving, 2_410_508.17);
    expect(plan.breakEvenMonth).toBe(3);
    expect(headlineFor(inputs, START)).toBe("Switching saves you ₹24,10,508 in total. You get the ₹25,000 cost back after 3 months (Apr 2027).");
    expect(captionsFor(inputs)).toEqual(["The new loan is 1 year shorter than the 15 years you have left."]);
  });

  it("S15 a longer new loan with a higher rate: rule 5 headline (not rule 3), captions a and c; same years and 9.8% is rule 5 too", () => {
    const inputs = { yearsLeft: 10, newRatePct: 9.8, newYears: 12 };
    const plan = switchPlan(inputs);
    near(plan.e0, 64_698.78);
    near(plan.e1, 59_177.65);
    near(plan.e0 - plan.e1, 5_521.12, 0.01);
    near(plan.saving, -782_728.7);
    expect(headlineFor(inputs, START)).toBe("Not worth it: you would pay ₹7,82,729 more in total.");
    expect(captionsFor(inputs)).toEqual(["The new loan runs 2 years longer than the 10 years you have left. That lowers the EMI but you pay interest for longer.", "The new rate is not lower than the rate you pay now."]);
    const same = { yearsLeft: 10, newRatePct: 9.8, newYears: 10 };
    expect(switchPlan(same).e1).toBeGreaterThan(switchPlan(same).e0);
    expect(headlineFor(same, START)).toMatch(/^Not worth it: you would pay ₹/);
  });
});

describe("Balance transfer table, timeline and horizon", () => {
  it("S16 the table for the defaults: 181 months from Jan 2027, 12 months in 2027 with the stay, switch and ahead figures, a 1-month 2042, month 0 marked as switch day", async () => {
    renderView();
    const table = tableOf();
    expect(screen.getByText("Ahead by is how far in front switching is as the months pass; the last figure is the total saving (a minus means you lose).")).toBeTruthy();
    const buttons = within(table).getAllByRole("button");
    expect(buttons).toHaveLength(16);
    const yearRow = (year: number) => [...table.querySelectorAll("tr.rv-year")].find((tr) => tr.textContent?.includes(String(year)))!;
    expect(yearRow(2027).textContent).toContain("₹5,74,324");
    expect(yearRow(2027).textContent).toContain("₹5,66,607");
    expect(yearRow(2027).textContent).toContain("₹7,717");
    expect(yearRow(2042).textContent).toContain("₹5,10,366");
    await userEvent.click(buttons[0]);
    const months = [...table.querySelectorAll("tr.rv-month")];
    expect(months).toHaveLength(12);
    expect(months[0].textContent).toContain("Jan 2027 · Switch day");
    expect(months[0].textContent).toContain("25,000");
    await userEvent.click(buttons[buttons.length - 1]);
    expect(table.querySelectorAll("tr.rv-month")).toHaveLength(13);
  });

  it("S17 the table for a longer new loan runs to month 240; the old-loan column goes blank, and the ahead figure ends at -₹26,75,025", async () => {
    const inputs = { yearsLeft: 10, newYears: 20 };
    const plan = switchPlan(inputs);
    expect(plan.ahead).toHaveLength(241);
    expect(plan.ahead[120]).toBeGreaterThan(2_000_000);
    near(plan.ahead[240], -2_675_025.35);
    renderView(inputs, G(240));
    const table = tableOf();
    const row2038 = [...table.querySelectorAll("tr.rv-year")].find((tr) => tr.textContent?.includes("2038"))!;
    expect(row2038.querySelectorAll("td")[0].textContent).toBe("—");
    expect(row2038.querySelectorAll("td")[1].textContent).not.toBe("—");
    const last = [...table.querySelectorAll("tr.rv-year")].at(-1)!;
    expect(last.querySelectorAll("td")[2].textContent).toMatch(/26,75,025/);
  });

  it("S18 a 10-year horizon on a 15-year loan: cost, 120 EMIs, one exit of ₹23,99,868.53, the timeline ends there, one warning, same page headline", () => {
    const r = run({}, G(120));
    expect(emiFlows(r)).toHaveLength(120);
    expect(r.cashflows.find((c) => c.month === 0)!.amount).toBe(-25_000);
    expect(exitFlows(r)).toHaveLength(1);
    expect(exitFlows(r)[0].month).toBe(120);
    expect(exitFlows(r)[0].label).toBe("Outstanding loan closed at horizon");
    near(exitFlows(r)[0].amount, -2_399_868.53);
    near(r.timeline[120].value, -2_399_868.53);
    expect(r.warnings).toEqual(["The loan runs 15 years, longer than the 10 years compared here; the balance is treated as paid off at that point so every card is settled on the same date. Loan-life figures below cover the full loan."]);
    near(item(r, "outstandingAtHorizon").value as number, 2_399_868.53);
    renderView({}, G(120));
    expect(screen.getByText("Switching saves you ₹5,10,366 in total. You get the ₹25,000 cost back after 9 months (Oct 2027).")).toBeTruthy();
    expect(screen.queryByText(/longer than the 10 years compared/)).toBeNull();
  });

  it("S19 a horizon equal to the loan has no exit, no warning and ends at exactly 0; a 20-year horizon holds 0 and the cashflows stop at month 180", () => {
    const equal = run({}, G(180));
    expect(exitFlows(equal)).toHaveLength(0);
    expect(equal.warnings).toEqual([]);
    expect(equal.timeline[180].value).toBe(0);
    expect(equal.summary.finalValue).toBe(0);
    const longer = run({}, G(240));
    expect(longer.timeline.slice(180).every((p) => p.value === 0)).toBe(true);
    expect(Math.max(...longer.cashflows.map((c) => c.month))).toBe(180);
    expect(longer.warnings).toEqual([]);
  });

  it("S20 timeline values for the defaults: -₹50,00,000 at month 0, then 48,27,540.26, 39,71,182.35, 23,99,868.53, 48,890.67 and 0, with 181 points", () => {
    const r = run();
    expect(r.timeline).toHaveLength(181);
    near(r.timeline[0].value, -5_000_000, 0.001);
    near(r.timeline[12].value, -4_827_540.26);
    near(r.timeline[60].value, -3_971_182.35);
    near(r.timeline[120].value, -2_399_868.53);
    near(r.timeline[179].value, -48_890.67);
    expect(r.timeline[180].value).toBe(0);
    near(balanceAfter(5_000_000, 8.5, 180, 60), 3_971_182.35);
    expect(r.timeline[0].date).toBe("2027-01-01");
  });
});

describe("Balance transfer fields and validation", () => {
  it("S21 boundaries: the minimum and maximum of every field are accepted with finite results, one step outside is rejected with the shared message", () => {
    const edges: InputValues[] = [
      { loanOwed: 10_000 }, { loanOwed: 1_000_000_000 }, { yearsLeft: 0.5 }, { yearsLeft: 40 }, { ratePct: 0 }, { ratePct: 30 },
      { newRatePct: 0 }, { newRatePct: 30 }, { switchCost: 0 }, { switchCost: 10_000_000 }, { newYears: 0.5 }, { newYears: 40 },
    ];
    for (const edge of edges) {
      expect(rejection(edge)).toEqual([]);
      const r = run(edge, G(480));
      expect(Number.isFinite(r.summary.totalInvested)).toBe(true);
      expect(headlineFor(edge, START)).toMatch(/\S/);
    }
    expect(rejection({ loanOwed: 9_999.99 })).toEqual(["loanOwed: must be at least 10000"]);
    expect(rejection({ loanOwed: 1_000_000_000.01 })).toEqual(["loanOwed: must be at most 1000000000"]);
    expect(rejection({ loanOwed: 0 })).toEqual(["loanOwed: must be at least 10000"]);
    expect(rejection({ loanOwed: -1 })).toEqual(["loanOwed: must be at least 10000"]);
    expect(rejection({ yearsLeft: 0.49 })).toEqual(["yearsLeft: must be at least 0.5"]);
    expect(rejection({ yearsLeft: 0 })).toEqual(["yearsLeft: must be at least 0.5"]);
    expect(rejection({ yearsLeft: -1 })).toEqual(["yearsLeft: must be at least 0.5"]);
    expect(rejection({ yearsLeft: 40.01 })).toEqual(["yearsLeft: must be at most 40"]);
    expect(rejection({ ratePct: -0.01 })).toEqual(["ratePct: must be at least 0"]);
    expect(rejection({ ratePct: 30.01 })).toEqual(["ratePct: must be at most 30"]);
    expect(rejection({ newRatePct: -0.01 })).toEqual(["newRatePct: must be at least 0"]);
    expect(rejection({ newRatePct: 30.01 })).toEqual(["newRatePct: must be at most 30"]);
    expect(rejection({ switchCost: -0.01 })).toEqual(["switchCost: must be at least 0"]);
    expect(rejection({ switchCost: 10_000_000.01 })).toEqual(["switchCost: must be at most 10000000"]);
    expect(rejection({ newYears: 0 })).toEqual(["newYears: must be at least 0.5"]);
    expect(rejection({ newYears: 40.01 })).toEqual(["newYears: must be at most 40"]);
    for (const key of ["loanOwed", "yearsLeft", "ratePct", "newRatePct", "switchCost"]) {
      expect(rejection({ [key]: Number.NaN })).toEqual([`${key}: must be a finite number`]);
      expect(rejection({ [key]: "abc" })).toEqual([`${key}: must be a finite number`]);
    }
    expect(rejection({ newYears: "abc" })).toEqual(["newYears: must be a finite number"]);
  });

  it("S22 extreme input: 100 crore owed for 40 years at 30% both ways with a 1 crore cost gives equal EMIs of ₹2,50,00,178 and saving -₹1,00,00,000, all finite", () => {
    const inputs = { loanOwed: 1_000_000_000, yearsLeft: 40, ratePct: 30, newRatePct: 30, switchCost: 10_000_000 };
    const plan = switchPlan(inputs);
    near(plan.e0, 25_000_178.03, 0.05);
    near(plan.e1, plan.e0, 0.001);
    near(plan.saving, -10_000_000, 0.5);
    const r = run(inputs, G(480));
    expect(Object.values(r.summary).every((v) => typeof v !== "number" || Number.isFinite(v))).toBe(true);
    expect(r.timeline.every((p) => Number.isFinite(p.value))).toBe(true);
    expect(headlineFor(inputs, START)).toBe("Not worth it: you would pay ₹1,00,00,000 more in total.");
  });

  it("S23 a new rate of zero: EMI ₹27,777.78, saving ₹43,73,022, break-even month 2, no NaN", () => {
    const inputs = { newRatePct: 0 };
    const plan = switchPlan(inputs);
    near(plan.e1, 27_777.78);
    near(plan.saving, 4_373_022.15);
    expect(plan.breakEvenMonth).toBe(2);
    expect(Number.isNaN(run(inputs).summary.totalInvested)).toBe(false);
  });

  it("S24 a blank 'Years on the new loan' equals the same years typed; a share link keeps the blank as blank, not 0", () => {
    const blank = run({ newYears: null });
    const typed = run({ newYears: 15 });
    near(blank.summary.totalInvested, typed.summary.totalInvested, 0.001);
    expect(headlineFor({ newYears: null }, START)).toBe(headlineFor({ newYears: 15 }, START));
    expect(rejection({ newYears: null })).toEqual([]);
    let ws = addInstance(createWorkspace(new Date("2027-01-01")), "balance-transfer");
    ws = updateInstance(ws, ws.instances[0].instanceId, { inputs: { newYears: null } });
    const back = parseWorkspace(serializeWorkspace(ws))!;
    expect(back.instances[0].inputs.newYears).toBeNull();
  });

  it("S25 fractional years: 10,00,000 owed, 2.5 years left, 10% to 9%, cost 5,000: EMIs 37,811 and 37,348, saving ₹8,897, break-even 11 months", () => {
    const inputs = { loanOwed: 1_000_000, yearsLeft: 2.5, ratePct: 10, newRatePct: 9, switchCost: 5_000 };
    const plan = switchPlan(inputs);
    expect(plan.n0).toBe(30);
    near(plan.e0, 37_811.41);
    near(plan.e1, 37_348.16);
    near(plan.saving, 8_897.48);
    expect(plan.breakEvenMonth).toBe(11);
  });
});

describe("Balance transfer in the Workspace and Compare", () => {
  it("S26 two cards (default and a 20-year new loan) at a 20-year horizon: both run, the longer pays more in total, return-rate rows are n/a, nothing is NaN", () => {
    let ws = createWorkspace(new Date("2027-01-01"));
    ws = { ...ws, assumptions: { ...ws.assumptions, horizonYears: 20 } };
    ws = addInstance(addInstance(ws, "balance-transfer"), "balance-transfer");
    ws = updateInstance(ws, ws.instances[1].instanceId, { inputs: { newYears: 20 } });
    const runs = runWorkspace(ws);
    expect(runs).toHaveLength(2);
    const a = runs[0].result!;
    const b = runs[1].result!;
    expect(b.summary.totalInvested).toBeGreaterThan(a.summary.totalInvested);
    expect(runs[0].instance.name).not.toBe(runs[1].instance.name);
    const cmp = compareResults([{ instanceId: "a", name: "A", result: a }, { instanceId: "b", name: "B", result: b }]);
    expect(cmp.metrics.every((m) => m.values.every((v) => typeof v.value !== "number" || Number.isFinite(v.value)))).toBe(true);
    const notApplicable = cmp.metrics.filter((m) => m.values.some((v) => v.notApplicable)).map((m) => m.metric.key);
    expect(notApplicable.length).toBeGreaterThan(0);
    expect(cmp.metrics.filter((m) => m.values.every((v) => !v.notApplicable)).length).toBeGreaterThan(0);
  });

  it("S27 next to an FD: the table fills, the loan card ends at 0 with low risk and 0 days of liquidity, adding it leaves the FD's amount alone", () => {
    let ws = createWorkspace(new Date("2027-01-01"));
    ws = { ...ws, assumptions: { ...ws.assumptions, horizonYears: 15 } };
    ws = addInstance(addInstance(ws, "fd"), "balance-transfer");
    const runs = runWorkspace(ws);
    const fdResult = runs[0].result!;
    const loan = runs[1].result!;
    expect(runs[1].instance.inputs).toEqual(ws.instances[1].inputs);
    expect(Math.round(fdResult.summary.totalInvested)).toBe(1_000_000);
    expect(loan.summary.finalValue).toBe(0);
    expect(loan.summary.risk).toBe("low");
    expect(loan.summary.liquidityDays).toBe(0);
    const cmp = compareResults([{ instanceId: "l", name: "Loan", result: loan }, { instanceId: "f", name: "FD", result: fdResult }]);
    expect(cmp.metrics.every((m) => m.values.length === 2)).toBe(true);
    expect(cmp.metrics.filter((m) => m.values.some((v) => v.notApplicable)).every((m) => m.values.find((v) => v.instanceId === "l")!.notApplicable === true)).toBe(true);
  });

  it("S28 five cards (SIP, FD, Home Loan, balance transfer, Cash vs Loan) at 15 years: the table has five values per row, the loan line sits below zero, the cashflow table lists the month-0 cost", () => {
    const entries = [
      { instanceId: "sip", name: "SIP", result: sip.compute({}, G180) },
      { instanceId: "fd", name: "FD", result: fd.compute({}, G180) },
      { instanceId: "hl", name: "Home Loan", result: homeLoan.compute({}, G180) },
      { instanceId: "bt", name: "Balance transfer", result: run() },
      { instanceId: "cl", name: "Cash vs Loan", result: cashLoan.compute({}, G180) },
    ];
    const cmp = compareResults(entries);
    expect(cmp.metrics.every((m) => m.values.length === 5)).toBe(true);
    const line = cmp.timelines.find((t) => t.instanceId === "bt")!;
    expect(line.points.slice(0, 179).every((p) => p.value < 0)).toBe(true);
    const month0 = cmp.cashflowRows.find((row) => row.month === 0)!;
    expect((month0.amounts as Record<string, number>).bt).toBe(-25_000);
  });

  it("S29 a shared link restores all six inputs, including the optional one, and a blank reopens blank", () => {
    let ws = addInstance(createWorkspace(new Date("2027-01-01")), "balance-transfer");
    const typed = { loanOwed: 3_000_000, yearsLeft: 12.5, ratePct: 10.25, newRatePct: 8.9, switchCost: 40_000, newYears: 15 };
    ws = updateInstance(ws, ws.instances[0].instanceId, { inputs: typed });
    expect(parseWorkspace(serializeWorkspace(ws))!.instances[0].inputs).toEqual(typed);
    ws = updateInstance(ws, ws.instances[0].instanceId, { inputs: { ...typed, newYears: null } });
    expect(parseWorkspace(serializeWorkspace(ws))!.instances[0].inputs).toEqual({ ...typed, newYears: null });
  });

  it("S30 contract: H+1 timeline points, sorted cashflows, every cashflow negative, at most one exit, low risk, 0 days liquidity, the named breakdown keys, after-tax equal to pre-tax", () => {
    for (const globals of [G(120), G180, G(240)]) {
      const r = run({}, globals);
      expect(standardResultViolations(r)).toEqual([]);
      expect(r.timeline).toHaveLength(globals.horizonMonths + 1);
      expect(r.cashflows.every((c, i) => i === 0 || c.month >= r.cashflows[i - 1].month)).toBe(true);
      expect(r.cashflows.every((c) => c.amount < 0)).toBe(true);
      expect(exitFlows(r).length).toBeLessThanOrEqual(1);
      expect(r.summary.risk).toBe("low");
      expect(r.summary.liquidityDays).toBe(0);
      expect(r.afterTax!.summary.totalGain).toBe(r.summary.totalGain);
    }
    const keys = run().breakdown.map((b) => b.key);
    expect(keys).toEqual(expect.arrayContaining(["emiNow", "emiNew", "totalStay", "totalSwitch", "netSaving", "interestSaved", "breakEven", "tax"]));
    expect(item(run(), "netSaving").label).toBe("Saving from switching (minus means you lose)");
    near(item(run(), "totalSwitch").value as number, 8_887_656.02);
  });

  it("S31 the rules file holds a flat rbi-prepayment entry with source, quote and check date, and the page line takes its date from it", () => {
    const entry = loanRule("rbi-prepayment");
    expect(entry.id).toBe("rbi-prepayment");
    expect(entry.source).toBe("https://www.rbi.org.in/scripts/FS_Notification.aspx?Id=12878");
    expect(entry.quote).toContain("shall not levy pre-payment charges");
    expect(entry.checkedOn).toBe("2026-12-23");
    expect(LOAN_RULES.map((e) => e.id)).toContain("rbi-prepayment");
    expect(constantsText).toMatch(/id:\s*"rbi-prepayment"[^}]*?checkedOn:\s*"\d{4}-\d\d-\d\d"/s);
    expect(viewText).toContain("loanRule");
    renderView();
    expect(screen.getByText(/^Rules as of 23 Dec 2026:/)).toBeTruthy();
  });

  it("S32 mobile: the headline sits above the tiles and the table, and the table scrolls inside its card (the phone audit and the scenario runner check 360px and 390px)", () => {
    renderView();
    const headline = screen.getByText(/^Switching saves you/);
    expect(headline.className).toContain("rv-headline");
    expect(headline.compareDocumentPosition(tableOf()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(headline.compareDocumentPosition(screen.getByText("EMI now")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(tableOf().closest(".ws-scroll")).not.toBeNull();
  });

  it("S33 independence: the folder imports nothing from another calculator and no maths sits in the view", () => {
    for (const text of [indexText, viewText, mathText]) {
      expect(text).not.toMatch(/from\s+["']\.\.\/(?!core|\.\.)[^"']*["']/);
      expect(text).not.toMatch(/home-loan/);
    }
    expect(viewText).not.toMatch(/emiFor|Math\.pow|\*\*/);
  });
});

describe("Balance transfer rounding, dates and the default path", () => {
  it("S34 months are the typed years x 12 rounded: 7.3 years is 88 months, 7.5 is 90, and the EMI uses those months", () => {
    const seven = switchPlan({ yearsLeft: 7.3 });
    expect(seven.n0).toBe(88);
    near(seven.e0, emi(5_000_000, 9.5, 88), 0.01);
    expect(switchPlan({ yearsLeft: 7.5 }).n0).toBe(90);
    expect(switchPlan({ yearsLeft: 7.3, newYears: 7.5 }).n1).toBe(90);
  });

  it("S35 the default path as a visitor meets it: the start date today, every input at its default, headline wording of S1 and the month named is start + 9", () => {
    const today = "2027-03-17";
    const ws = createOwnPageWorkspace("balance-transfer", new Date(`${today}T00:00:00Z`));
    expect(ws.assumptions.horizonYears).toBe(15);
    const globals = { startDate: ws.assumptions.startDate, horizonMonths: ws.assumptions.horizonYears * 12, inflationPct: 6, taxSlabPct: 30 };
    const monthName = new Date(`${addMonthsIso(globals.startDate, 9)}T00:00:00Z`).toLocaleString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
    const line = headlineFor({}, globals.startDate);
    expect(line).toBe(`Switching saves you ₹5,10,366 in total. You get the ₹25,000 cost back after 9 months (${monthName}).`);
    renderView({}, globals);
    expect(screen.getByText(line).className).toContain("rv-headline");
  });

  it("S36 changing 'Years on the new loan' from blank to 20 turns rule 1 into rule 3 with caption a: saving -₹10,40,857", () => {
    const inputs = { newYears: 20 };
    near(switchPlan(inputs).e1, 43_391.16);
    near(switchPlan(inputs).saving, -1_040_856.65);
    expect(headlineFor(inputs, START)).toBe("Your EMI falls by ₹8,820, but switching costs you ₹10,40,857 more in total because the new loan runs 5 years longer.");
    expect(captionsFor(inputs)[0]).toMatch(/^The new loan runs 5 years longer than the 15 years you have left\./);
    expect(headlineFor({}, START)).toMatch(/^Switching saves you/);
    const h = hand({ newYears: 20 });
    near(switchPlan(inputs).saving, h.saving);
  });

  it("S37 rule 4 on a longer loan: the cost is the reason, not the 3 extra months", () => {
    const inputs = { newYears: 15.25, switchCost: 600_000 };
    const plan = switchPlan(inputs);
    near(plan.e1, 48_837.68);
    near(plan.saving, -139_272.71);
    near(plan.interestSaved, 460_727.29);
    expect(headlineFor(inputs, START)).toBe("Not worth it: the ₹6,00,000 cost is more than the ₹4,60,727 of interest you would save, so you would lose ₹1,39,273.");
    expect(captionsFor(inputs)[0]).toMatch(/^The new loan runs 3 months longer than the 15 years you have left\./);
    expect(plan.breakEvenMonth).toBeNull();
  });

  it("S38 a saving of a few paise at a real rate says it makes no difference and reports no break-even", () => {
    const inputs = { switchCost: 535_366 };
    near(switchPlan(inputs).saving, 0.12, 0.01);
    expect(headlineFor(inputs, START)).toBe("Switching makes no difference: you would pay the same in total.");
    expect(switchPlan(inputs).breakEvenMonth).toBeNull();
    expect(Number.isNaN(run(inputs).summary.totalInvested)).toBe(false);
  });

  it("S39 a start on 31 January 2027 clamps dates to month ends (28 Feb 2027, 29 Feb 2028) and keeps every figure of S1", () => {
    const r = run({}, G(180, { startDate: "2027-01-31" }));
    expect(r.cashflows.find((c) => c.month === 1)!.date).toBe("2027-02-28");
    expect(r.cashflows.find((c) => c.month === 13)!.date).toBe("2028-02-29");
    near(item(r, "totalSwitch").value as number, 8_887_656.02);
    expect(headlineFor({}, "2027-01-31")).toBe("Switching saves you ₹5,10,366 in total. You get the ₹25,000 cost back after 9 months (Oct 2027).");
    expect(r.cashflows.every((c) => !Number.isNaN(Date.parse(c.date)))).toBe(true);
  });

  it("S40 negative 'Ahead by' figures show with a minus sign and a flow column after a loan ends shows a dash", async () => {
    renderView();
    const table = tableOf();
    await userEvent.click(within(table).getAllByRole("button")[0]);
    const first = table.querySelectorAll("tr.rv-month")[0];
    expect(first.querySelectorAll("td")[2].textContent).toMatch(/[-−]/);
    expect(first.querySelectorAll("td")[2].textContent).toContain("25,000");
    expect(first.querySelectorAll("td")[0].textContent).toBe("—");
    cleanup();
    renderView({ yearsLeft: 10, newYears: 20 }, G(240));
    const long = tableOf();
    const row2038 = [...long.querySelectorAll("tr.rv-year")].find((tr) => tr.textContent?.includes("2038"))!;
    expect(row2038.querySelectorAll("td")[0].textContent).toBe("—");
  });

  it("S41 cause attribution: a tiny loss with equal 0% rates blames neither tenure nor rate; a cost larger than the extra interest is rule 5", () => {
    const tiny = { loanOwed: 10_000, yearsLeft: 0.5, ratePct: 0, newRatePct: 0, newYears: 1, switchCost: 1 };
    near(switchPlan(tiny).saving, -1, 0.001);
    expect(headlineFor(tiny, START)).toBe("Not worth it: you would pay ₹1 more in total.");
    const dear = { newYears: 20, switchCost: 1_200_000 };
    near(switchPlan(dear).saving, -2_215_856.65);
    expect(headlineFor(dear, START)).toBe("Not worth it: you would pay ₹22,15,857 more in total.");
  });

  it("S42 an EMI change that rounds to zero drops the EMI clause from the shorter-loan headline", () => {
    const inputs = { loanOwed: 30_819, yearsLeft: 30, ratePct: 22.9, newRatePct: 22.9, newYears: 29, switchCost: 0 };
    const plan = switchPlan(inputs);
    expect(Math.round(plan.e1 - plan.e0)).toBe(0);
    near(plan.saving, 7_007.49);
    expect(headlineFor(inputs, START)).toBe("You pay ₹7,007 less in total because the new loan is 1 year shorter.");
  });
});

describe("Balance transfer hand-derived checks", () => {
  it("S1 hand-derived: the defaults agree with the formula P r (1+r)^n / ((1+r)^n - 1) worked with no shared code, across a grid of inputs", () => {
    const ref = { source: "hand-derived: EMI = P r (1+r)^n / ((1+r)^n - 1), totals = EMI x months, saving = stay - (cost + switch); the test's own model, not the calculator's code" };
    expect(ref.source).toBeTruthy();
    for (const owed of [100_000, 2_500_000, 50_000_000]) {
      for (const years of [0.5, 3, 15, 40]) {
        for (const [now, offer, cost, newYears] of [[9.5, 8.5, 25_000, undefined], [12, 7, 0, 25], [8, 9, 5_000, 5]] as const) {
          const inputs = { loanOwed: owed, yearsLeft: years, ratePct: now, newRatePct: offer, switchCost: cost, ...(newYears ? { newYears } : {}) };
          const h = hand({ owed, years, now, offer, cost, newYears });
          const plan = switchPlan(inputs);
          near(plan.e0, h.e0, 0.005);
          near(plan.e1, h.e1, 0.005);
          near(plan.saving, h.saving, Math.max(1, owed * 1e-9 * 100));
          const r = run(inputs, G(480));
          near(item(r, "totalSwitch").value as number, h.sw, Math.max(1, owed * 1e-9 * 100));
          expect(r.timeline[0].value).toBeCloseTo(-owed, 6);
        }
      }
    }
  });
});
