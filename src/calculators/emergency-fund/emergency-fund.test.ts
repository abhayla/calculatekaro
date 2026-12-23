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
import { InputValidationError, type Cashflow, type GlobalAssumptions, type InputValues, type StandardResult } from "../core/types";
import emergencyFund, { headlineFor, monthsToReach, notCompleteWarning } from "./index";
import { coverText, durationText } from "./format";
import EmergencyFundView from "./view";

afterEach(cleanup);

const G = (horizonMonths: number, over: Partial<GlobalAssumptions> = {}): GlobalAssumptions => ({ startDate: "2026-04-01", horizonMonths, inflationPct: 6, taxSlabPct: 30, ...over });
const G24 = G(24);
const DEFAULTS: InputValues = { monthlySpend: 40_000, coverMonths: 6, alreadySaved: 50_000, monthlySaving: 10_000, returnPct: 6 };
const inputsOf = (over: InputValues = {}): InputValues => ({ ...DEFAULTS, ...over });
const run = (over: InputValues = {}, globals = G24): StandardResult => emergencyFund.compute(inputsOf(over), globals);
const item = (r: StandardResult, key: string) => r.breakdown.find((b) => b.key === key)!;
const deposits = (r: StandardResult): Cashflow[] => r.cashflows.filter((c) => c.label === "Monthly saving");
const exitFlow = (r: StandardResult): Cashflow => r.cashflows.find((c) => c.kind === "exit")!;
const reachedAt = (over: InputValues = {}): number => {
  const reach = monthsToReach(inputsOf(over));
  if (reach.kind === "months") return reach.months;
  throw new Error(`expected months, got ${reach.kind}`);
};

function renderView(over: InputValues = {}, globals = G24) {
  const inputs = inputsOf(over);
  const result = emergencyFund.compute(inputs, globals);
  return render(createElement(EmergencyFundView, { instanceName: "Emergency fund 1", inputs, globals, result, peers: [], showTax: false, whatIf: () => [] }));
}

describe("Emergency fund reference cases", () => {
  it("S17 sample B: ₹10,000 a month for 6 months needs ₹60,000; a saving of ₹19,626 at 12% gets there in 3 months, ₹19,625 takes 4", () => {
    const ref = { source: "live run 2026-12-23: PGIM India needs ₹19,625 a month to build ₹60,000 in 3 months at 12%; hand: 60,000 ÷ (((1.12^(3/12) − 1) ÷ (1.12^(1/12) − 1)) × 1.12^(1/12)) = 19,625.20" };
    expect(ref.source).toBeTruthy();
    const base = { monthlySpend: 10_000, alreadySaved: 0, returnPct: 12 };
    expect(reachedAt({ ...base, monthlySaving: 19_626 })).toBe(3);
    expect(reachedAt({ ...base, monthlySaving: 19_625 })).toBe(4);
    const r = run({ ...base, monthlySaving: 19_625.2 }, G(12));
    expect(r.timeline[3].value).toBeCloseTo(60_000, 0);
  });

  it("S18 sample C: ₹40,000 a month for 6 months needs ₹2,40,000; ₹18,800 a month at 12% gets there in 12 months, ₹18,799 takes 13", () => {
    const ref = { source: "live run 2026-12-23: PGIM India needs ₹18,799 a month to build ₹2,40,000 in 12 months at 12%; hand: 2,40,000 ÷ 12.7636 = 18,799.20" };
    expect(ref.source).toBeTruthy();
    const base = { alreadySaved: 0, returnPct: 12 };
    expect(reachedAt({ ...base, monthlySaving: 18_800 })).toBe(12);
    expect(reachedAt({ ...base, monthlySaving: 18_799 })).toBe(13);
  });

  it("S6 sample D: ₹50,000 saved, ₹10,000 a month, no return needs ₹2,40,000 in 19 months", () => {
    const ref = { source: "live run 2026-12-23: Finnovate says about 19 months for the ₹1.9 L still to save at ₹10,000 a month (it pays no interest); hand: 1,90,000 ÷ 10,000 = 19" };
    expect(ref.source).toBeTruthy();
    expect(reachedAt({ returnPct: 0 })).toBe(19);
    const r = run({ returnPct: 0 });
    expect(r.summary.finalValue).toBeCloseTo(240_000, 6);
    expect(deposits(r)).toHaveLength(19);
    expect(headlineFor(inputsOf({ returnPct: 0 }))).toBe("You will reach your ₹2,40,000 emergency fund in 1 year 7 months.");
  });

  it("S1 sample A: ₹40,000 a month for 6 months needs ₹2,40,000 on every site", () => {
    const ref = { source: "live run 2026-12-23: Finnovate 6-month amount ₹2.4 L, PGIM India ₹2,40,000; hand: 40,000 × 6" };
    expect(ref.source).toBeTruthy();
    expect(item(run(), "needed").value).toBe(240_000);
  });

  it("S17 more PGIM India live runs agree to the rupee (the same effective monthly rate, deposit at the start of the month)", () => {
    const ref = { source: "live runs 2026-12-23 on PGIM India: ₹40,000×6 in 6 months at 6% needs ₹39,325; ₹25,000×3 in 1 month at 1% ₹74,938; ₹1,00,000×12 in 12 months at 12% ₹93,996; ₹40,000×6 in 3 months at 12% ₹78,501" };
    expect(ref.source).toBeTruthy();
    const cases: [number, number, number, number, number][] = [[40_000, 6, 6, 6, 39_325], [25_000, 3, 1, 1, 74_938], [100_000, 12, 12, 12, 93_996], [40_000, 6, 3, 12, 78_501]];
    for (const [spend, cover, months, ret, saving] of cases) {
      const base = { monthlySpend: spend, coverMonths: cover, alreadySaved: 0, returnPct: ret };
      expect(reachedAt({ ...base, monthlySaving: saving + 1 }), `${spend}x${cover} one rupee more (the site rounds to the rupee)`).toBe(months);
      expect(reachedAt({ ...base, monthlySaving: saving - 2 }), `${spend}x${cover} two rupees less`).toBeGreaterThan(months);
    }
  });
});

describe("Emergency fund hand-derived cases", () => {
  it("extra with no return the months are the amount still to save divided by the saving, rounded up", () => {
    const ref = { source: "hand-derived: months = ceil((spending × cover − saved) ÷ saving); (2,40,000 − 50,000) ÷ 10,000 = 19; (2,40,000 − 0) ÷ 7,000 = 34.29 so 35" };
    expect(ref.source).toBeTruthy();
    expect(reachedAt({ returnPct: 0 })).toBe(19);
    expect(reachedAt({ returnPct: 0, alreadySaved: 0, monthlySaving: 7_000 })).toBe(35);
  });

  it("extra with a return the fund after n months is the saving times the annuity-due factor of the monthly rate", () => {
    const ref = { source: "hand-derived: B(n) = s × ((1+i)^n − 1) ÷ i × (1+i), with i = 1.06^(1/12) − 1; for s = 10,000 and n = 12 that is 1,23,865.28" };
    expect(ref.source).toBeTruthy();
    const i = Math.pow(1.06, 1 / 12) - 1;
    const byFormula = 10_000 * ((Math.pow(1 + i, 12) - 1) / i) * (1 + i);
    const r = run({ alreadySaved: 0, coverMonths: 36, monthlySpend: 40_000 }, G(12));
    expect(r.timeline[12].value).toBeCloseTo(byFormula, 6);
    expect(byFormula).toBeCloseTo(123_865.28, 1);
  });
});

describe("Emergency fund scenarios in compute", () => {
  it("S1 defaults: needed ₹2,40,000, reached after 18 months, balance ₹2,50,312 at month 24, 18 deposits, 25 timeline points, no warning", () => {
    const r = run();
    expect(reachedAt()).toBe(18);
    expect(headlineFor(inputsOf())).toBe("You will reach your ₹2,40,000 emergency fund in 1 year 6 months.");
    expect(r.cashflows[0]).toMatchObject({ month: 0, amount: -50_000, label: "Already saved" });
    expect(deposits(r).map((c) => [c.month, c.amount])).toEqual(Array.from({ length: 18 }, (_, m) => [m, -10_000]));
    expect(exitFlow(r)).toMatchObject({ month: 24, label: "Fund balance" });
    expect(exitFlow(r).amount).toBeCloseTo(250_311.97, 1);
    expect(r.timeline).toHaveLength(25);
    expect(r.timeline[0].value).toBe(50_000);
    expect(r.summary.totalInvested).toBeCloseTo(230_000, 6);
    expect(r.summary.finalValue).toBeCloseTo(250_311.97, 1);
    expect(r.warnings).toEqual([]);
    expect(item(r, "stillToSave").value).toBe(190_000);
    expect(item(r, "coveredNow").value).toBe("1.3 months");
    expect(item(r, "reachIn").value).toBe("1 year 6 months");
  });

  it("S2 nothing saved yet: reached after 23 months, 23 deposits, no Already saved row", () => {
    const r = run({ alreadySaved: 0 });
    expect(reachedAt({ alreadySaved: 0 })).toBe(23);
    expect(headlineFor(inputsOf({ alreadySaved: 0 }))).toBe("You will reach your ₹2,40,000 emergency fund in 1 year 11 months.");
    expect(deposits(r)).toHaveLength(23);
    expect(r.cashflows.some((c) => c.label === "Already saved")).toBe(false);
    expect(item(r, "coveredNow").value).toBe("0 months");
  });

  it("S3 already enough (₹3,00,000): no deposits, balance keeps earning to ₹3,37,080, nothing still to save", () => {
    const r = run({ alreadySaved: 300_000 });
    expect(monthsToReach(inputsOf({ alreadySaved: 300_000 })).kind).toBe("enough");
    expect(headlineFor(inputsOf({ alreadySaved: 300_000 }))).toBe("You already have your ₹2,40,000 emergency fund.");
    expect(deposits(r)).toHaveLength(0);
    expect(item(r, "stillToSave").value).toBe(0);
    expect(item(r, "coveredNow").value).toBe("7.5 months");
    expect(item(r, "reachIn").value).toBe("already there");
    expect(exitFlow(r).amount).toBeCloseTo(337_080, 4);
    expect(r.warnings).toEqual([]);
  });

  it("S4 saving nothing more: the money grows alone and reaches the amount after 324 months, with the not-complete warning at 24 months", () => {
    const r = run({ monthlySaving: 0 });
    expect(reachedAt({ monthlySaving: 0 })).toBe(324);
    expect(headlineFor(inputsOf({ monthlySaving: 0 }))).toBe("Without saving more, you will reach your ₹2,40,000 emergency fund in 27 years.");
    expect(deposits(r)).toHaveLength(0);
    expect(exitFlow(r).amount).toBeCloseTo(56_180, 4);
    expect(r.warnings).toEqual([notCompleteWarning(24)]);
  });

  it("S5 nothing saved and nothing added: a plain sentence, the exit kept at 0, no NaN, XIRR n/a beside an FD", () => {
    const over = { alreadySaved: 0, monthlySaving: 0 };
    const r = run(over);
    expect(monthsToReach(inputsOf(over)).kind).toBe("never");
    expect(headlineFor(inputsOf(over))).toBe("You are not saving anything, so you will not reach your ₹2,40,000 emergency fund.");
    expect(r.cashflows).toHaveLength(1);
    expect(exitFlow(r).amount).toBe(0);
    expect(r.summary.totalInvested).toBe(0);
    expect(r.warnings).toEqual([notCompleteWarning(24)]);
    expect(Object.values(r.summary).every((v) => typeof v !== "number" || Number.isFinite(v))).toBe(true);
    const cmp = compareResults([{ instanceId: "e", name: "Emergency fund", result: r }, { instanceId: "f", name: "FD", result: fd.compute({}, G24) }]);
    const xirrRow = cmp.metrics.find((m) => m.metric.key === "xirrPct")!;
    expect(xirrRow.values.find((v) => v.instanceId === "e")!.notApplicable).toBe(true);
    expect(xirrRow.winnerIds).toEqual([]);
  });

  it("S6 return 0: no interest, the balance at month 24 is exactly ₹2,40,000", () => {
    const r = run({ returnPct: 0 });
    expect(exitFlow(r).amount).toBeCloseTo(240_000, 9);
    expect(r.afterTax.summary.totalGain).toBeCloseTo(r.summary.totalGain, 9);
  });

  it("S7 saving ₹1,000: reached after 115 months, so at 24 months the warning shows and ₹81,696 is in the fund", () => {
    const r = run({ monthlySaving: 1_000 });
    expect(reachedAt({ monthlySaving: 1_000 })).toBe(115);
    expect(headlineFor(inputsOf({ monthlySaving: 1_000 }))).toBe("You will reach your ₹2,40,000 emergency fund in 9 years 7 months.");
    expect(r.warnings).toEqual(["The fund is not complete within the 24 months you are looking at."]);
    expect(exitFlow(r).amount).toBeCloseTo(81_696.25, 1);
    expect(deposits(r)).toHaveLength(24);
    expect(Math.max(...deposits(r).map((c) => c.month))).toBe(23);
  });

  it("S8 not reached in 50 years (₹10,00,000 × 36 months, saving ₹1,000): the plain sentence, finite numbers, the warning", () => {
    const over = { monthlySpend: 1_000_000, coverMonths: 36, alreadySaved: 0, monthlySaving: 1_000 };
    const r = run(over);
    expect(monthsToReach(inputsOf(over)).kind).toBe("never");
    expect(headlineFor(inputsOf(over))).toBe("You will not reach your ₹3,60,00,000 emergency fund within 50 years at this saving.");
    expect(item(r, "reachIn").value).toBe("not within 50 years");
    expect(r.warnings).toEqual([notCompleteWarning(24)]);
    expect(Object.values(r.summary).every((v) => typeof v !== "number" || Number.isFinite(v))).toBe(true);
  });

  it("S9 one month of cover (minimum): needed ₹40,000, reached after 4 months, the headline states the ₹ amount", () => {
    const over = { coverMonths: 1, alreadySaved: 0 };
    expect(item(run(over), "needed").value).toBe(40_000);
    expect(reachedAt(over)).toBe(4);
    expect(headlineFor(inputsOf(over))).toBe("You will reach your ₹40,000 emergency fund in 4 months.");
  });

  it("S10 months of cover: 36 accepted, 36.01 and 0.99 rejected", () => {
    expect(item(run({ coverMonths: 36 }), "needed").value).toBe(1_440_000);
    expect(() => run({ coverMonths: 36.01 })).toThrow(InputValidationError);
    expect(() => run({ coverMonths: 0.99 })).toThrow(InputValidationError);
  });

  it("S11 4.5 months of cover: needed ₹1,80,000, reached after 13 months", () => {
    expect(item(run({ coverMonths: 4.5 }), "needed").value).toBe(180_000);
    expect(reachedAt({ coverMonths: 4.5 })).toBe(13);
    expect(headlineFor(inputsOf({ coverMonths: 4.5 }))).toBe("You will reach your ₹1,80,000 emergency fund in 1 year 1 month.");
  });

  it("S12 monthly spending boundaries: 1 and ₹1,00,00,000 accepted, 0.99 and ₹1,00,00,001 rejected", () => {
    expect(() => run({ monthlySpend: 1 })).not.toThrow();
    expect(() => run({ monthlySpend: 10_000_000 })).not.toThrow();
    expect(() => run({ monthlySpend: 0.99 })).toThrow(InputValidationError);
    expect(() => run({ monthlySpend: 10_000_001 })).toThrow(InputValidationError);
  });

  it("S13 already saved, saving and return boundaries", () => {
    for (const ok of <InputValues[]>[{ alreadySaved: 0 }, { alreadySaved: 1e9 }, { monthlySaving: 0 }, { monthlySaving: 1e7 }, { returnPct: 0 }, { returnPct: 20 }]) {
      expect(() => run(ok), JSON.stringify(ok)).not.toThrow();
    }
    for (const bad of <InputValues[]>[{ alreadySaved: -1 }, { alreadySaved: 1e9 + 1 }, { monthlySaving: -1 }, { monthlySaving: 1e7 + 1 }, { returnPct: -0.01 }, { returnPct: 20.01 }]) {
      expect(() => run(bad), JSON.stringify(bad)).toThrow(InputValidationError);
    }
  });

  it("S14 already saved exactly the amount needed is enough; one rupee short is reached after 1 month", () => {
    expect(monthsToReach(inputsOf({ alreadySaved: 240_000 })).kind).toBe("enough");
    expect(reachedAt({ alreadySaved: 239_999 })).toBe(1);
  });

  it("S15 a blank in any of the five fields is rejected and never replaced by its default; out-of-range values are rejected", () => {
    for (const key of Object.keys(DEFAULTS)) expect(() => run({ [key]: null }), key).toThrow(new RegExp(key));
    for (const bad of <InputValues[]>[{ monthlySpend: 0 }, { coverMonths: 0 }, { returnPct: 21 }]) expect(() => run(bad)).toThrow(InputValidationError);
  });

  it("S16 decimals are accepted and used as typed (needed ₹2,40,003, reached after 18 months)", () => {
    const over = { monthlySpend: 40_000.5, alreadySaved: 49_999.5, monthlySaving: 9_999.75 };
    expect(item(run(over), "needed").value).toBeCloseTo(240_003, 6);
    expect(reachedAt(over)).toBe(18);
    expect(run(over).timeline[0].value).toBeCloseTo(49_999.5, 6);
  });

  it("S19 a fund completed exactly at month 24 (no return): 24 deposits, exit ₹2,40,000, no warning; a 23-month horizon gets the warning", () => {
    const over = { alreadySaved: 0, returnPct: 0 };
    const r = run(over);
    expect(reachedAt(over)).toBe(24);
    expect(deposits(r)).toHaveLength(24);
    expect(exitFlow(r).amount).toBeCloseTo(240_000, 9);
    expect(r.warnings).toEqual([]);
    const shorter = run(over, G(23));
    expect(shorter.warnings).toEqual([notCompleteWarning(23)]);
    expect(exitFlow(shorter).amount).toBeCloseTo(230_000, 9);
  });

  it("S20 a longer horizon (60 months): deposits stop at month 17, the balance keeps earning to month 60, no warning", () => {
    const r = run({}, G(60));
    expect(deposits(r)).toHaveLength(18);
    expect(r.timeline).toHaveLength(61);
    expect(exitFlow(r).month).toBe(60);
    expect(r.timeline[60].value).toBeGreaterThan(r.timeline[18].value);
    expect(exitFlow(r).amount).toBeCloseTo(r.timeline[60].value, 6);
    expect(r.warnings).toEqual([]);
  });

  it("S21 after tax at the 30% slab: interest ₹20,311.97, tax ₹6,093.59, after-tax exit ₹2,44,218.38; with return 0 there is no tax", () => {
    const r = run();
    const interest = r.summary.finalValue - r.summary.totalInvested;
    expect(interest).toBeCloseTo(20_311.97, 1);
    const taxedExit = r.afterTax.cashflows.find((c) => c.kind === "exit")!;
    expect(exitFlow(r).amount - taxedExit.amount).toBeCloseTo(6_093.59, 1);
    expect(taxedExit.amount).toBeCloseTo(244_218.38, 1);
    const none = run({ returnPct: 0 });
    expect(none.afterTax.cashflows.find((c) => c.kind === "exit")!.amount).toBeCloseTo(exitFlow(none).amount, 9);
  });

  it("S31 a tax slab of 0 leaves the exit untouched", () => {
    const r = run({}, G(24, { taxSlabPct: 0 }));
    expect(r.afterTax.cashflows.find((c) => c.kind === "exit")!.amount).toBeCloseTo(exitFlow(r).amount, 9);
  });

  it("S27 extreme values stay finite and the plan is already enough", () => {
    const over = { monthlySpend: 10_000_000, coverMonths: 36, alreadySaved: 1e9, monthlySaving: 1e7, returnPct: 20 };
    const r = run(over, G(480));
    expect(monthsToReach(inputsOf(over)).kind).toBe("enough");
    expect(Number.isFinite(r.summary.finalValue)).toBe(true);
    expect(Number.isFinite(r.summary.xirrPct)).toBe(true);
    const flowsFinite = r.cashflows.every((c) => Number.isFinite(c.amount));
    expect(flowsFinite).toBe(true);
  });

  it("S28 real value of the exit at 6% inflation over 24 months is ₹2,22,776.76", () => {
    expect(run().summary.realValue).toBeCloseTo(222_776.76, 1);
  });

  it("S30 believable range: months to reach between 1 and 600, and the balance then at least the amount and at most (needed + saving) × (1 + monthly rate)", () => {
    const plans: InputValues[] = [{}, { alreadySaved: 0 }, { coverMonths: 4.5 }, { monthlySaving: 1_000 }, { returnPct: 0 }, { returnPct: 12, alreadySaved: 0, monthlySpend: 10_000, monthlySaving: 19_626 }];
    for (const over of plans) {
      const k = reachedAt(over);
      expect(k).toBeGreaterThanOrEqual(1);
      expect(k).toBeLessThanOrEqual(600);
      const inputs = inputsOf(over);
      const r = emergencyFund.compute(inputs, G(Math.max(24, k)));
      const needed = (inputs.monthlySpend as number) * (inputs.coverMonths as number);
      const monthlyRate = Math.pow(1 + (inputs.returnPct as number) / 100, 1 / 12) - 1;
      expect(r.timeline[k].value).toBeGreaterThanOrEqual(needed - 0.005);
      expect(r.timeline[k].value).toBeLessThanOrEqual((needed + (inputs.monthlySaving as number)) * (1 + monthlyRate) + 1e-6);
    }
  });

  it("S32 a start date of 31 January: month 1 falls on 28 February and the cashflow dates agree with the timeline dates", () => {
    const r = run({}, G(24, { startDate: "2026-01-31" }));
    expect(r.cashflows.find((c) => c.label === "Monthly saving" && c.month === 1)!.date).toBe("2026-02-28");
    expect(r.timeline[1].date).toBe("2026-02-28");
  });

  it("S33 reached at exactly month 600 reads 50 years; ₹999 a month never gets there", () => {
    const over = { monthlySpend: 100_000, alreadySaved: 0, returnPct: 0 };
    expect(reachedAt({ ...over, monthlySaving: 1_000 })).toBe(600);
    expect(headlineFor(inputsOf({ ...over, monthlySaving: 1_000 }))).toBe("You will reach your ₹6,00,000 emergency fund in 50 years.");
    expect(run({ ...over, monthlySaving: 1_000 }).warnings).toEqual([notCompleteWarning(24)]);
    expect(monthsToReach(inputsOf({ ...over, monthlySaving: 999 })).kind).toBe("never");
    expect(headlineFor(inputsOf({ ...over, monthlySaving: 999 }))).toBe("You will not reach your ₹6,00,000 emergency fund within 50 years at this saving.");
  });
});

describe("Emergency fund page", () => {
  it("S25 year-by-month table: 24 months from April 2026 touch 3 calendar years, the first opens into 9 months (Apr to Dec), each year at most 12", async () => {
    renderView();
    const table = screen.getByRole("table", { name: /by year/i });
    const yearButtons = within(table).getAllByRole("button");
    expect(yearButtons).toHaveLength(3);
    await userEvent.click(yearButtons[0]);
    const labels = [...table.querySelectorAll("tr.rv-month th")].map((th) => th.textContent ?? "");
    expect(labels).toHaveLength(9);
    expect(labels[0].startsWith("Apr 2026")).toBe(true);
    expect(labels[8].startsWith("Dec 2026")).toBe(true);
    const lastYear = [...table.querySelectorAll("tr.rv-year")].at(-1)!;
    expect(lastYear.textContent).toMatch(/2,50,312/);
  });

  it("S26 mobile: the headline sits above the detail (the phone audit and the scenario runner check 360px and 390px)", () => {
    renderView();
    const headline = screen.getByText("You will reach your ₹2,40,000 emergency fund in 1 year 6 months.");
    expect(headline.className).toContain("rv-headline");
    const detail = screen.getByRole("table", { name: /by year/i });
    expect(headline.compareDocumentPosition(detail) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("S1 the page shows each figure once: three tiles (the target amount is also in the headline), the second line only for cases 2, 3 and 5", () => {
    renderView();
    expect(screen.getByText("₹2,40,000")).toBeTruthy();
    expect(screen.getByText("1.3 months")).toBeTruthy();
    expect(screen.getByText("₹1,90,000")).toBeTruthy();
    expect(screen.getByText(/saving goes in at the start of the month/i)).toBeTruthy();
    cleanup();
    renderView({ alreadySaved: 300_000 });
    expect(screen.getByText("You already have your ₹2,40,000 emergency fund.")).toBeTruthy();
    expect(screen.queryByText(/saving goes in at the start of the month/i)).toBeNull();
    expect(screen.queryByText(/savings grow at the return/i)).toBeNull();
    expect(screen.getByText("7.5 months")).toBeTruthy();
    expect(within(document.querySelector("dl.rv-tiles") as HTMLElement).getByText("₹0")).toBeTruthy();
    cleanup();
    renderView({ alreadySaved: 0, monthlySaving: 0 });
    expect(screen.queryByText(/saving goes in at the start of the month/i)).toBeNull();
    expect(screen.queryByText(/savings grow at the return/i)).toBeNull();
    cleanup();
    renderView({ monthlySpend: 1_000_000, coverMonths: 36, alreadySaved: 0, monthlySaving: 1_000 });
    expect(screen.getByText(/saving goes in at the start of the month/i)).toBeTruthy();
    cleanup();
    renderView({ monthlySaving: 0 });
    expect(screen.getByText("Nothing more is added; your savings grow at the return you typed.")).toBeTruthy();
    expect(screen.queryByText(/saving goes in at the start of the month/i)).toBeNull();
  });

  it("the headline names the rupee amount and never a bare 'months of cover' that reads like the time to reach it", () => {
    for (const over of [{} as Record<string, number>, { alreadySaved: 300_000 }, { monthlySaving: 0 }, { alreadySaved: 0, monthlySaving: 0 }, { monthlySaving: 1 }]) {
      const text = headlineFor(inputsOf(over));
      expect(text).toMatch(/your ₹[\d,]+ emergency fund/);
      expect(text).not.toMatch(/of cover/);
    }
  });

  it("S29 the not-complete warning is drawn by the shared card, never printed by the view", () => {
    renderView({ monthlySaving: 1_000 });
    expect(document.body.textContent).not.toMatch(/not complete within/);
  });

  it("S2 the labels, units and help texts are plain, with four main fields and one advanced field", () => {
    const byKey = Object.fromEntries(emergencyFund.schema.map((f) => [f.key, f]));
    expect(byKey.monthlySpend.label).toBe("Monthly spending");
    expect(byKey.coverMonths.label).toBe("Months of cover");
    expect(byKey.alreadySaved.label).toBe("Already saved");
    expect(byKey.monthlySaving.label).toBe("Monthly saving");
    expect(byKey.returnPct.label).toBe("Return on savings");
    expect(byKey.monthlySpend.help).toBe("Everything you spend in a month, including rent and EMIs.");
    expect(byKey.coverMonths.help).toBe("How many months of spending you want to keep aside, for example 6.");
    expect(byKey.alreadySaved.help).toBe("Money you have kept aside for this already. Type 0 if none.");
    expect(byKey.monthlySaving.help).toBe("What you can put in every month. Type 0 if nothing yet.");
    expect(emergencyFund.schema).toHaveLength(5);
    expect(emergencyFund.schema.filter((f) => "advanced" in f && f.advanced).map((f) => f.key)).toEqual(["returnPct"]);
    expect(JSON.stringify(emergencyFund.schema)).not.toMatch(/most people|typical|usually/i);
  });

  it("S3 the contract fields: risk low, liquidity 1 day, opens at a 2-year horizon, no securities flag, not standalone, breakdown keys and cashflow labels", () => {
    const r = run();
    expect(r.summary.risk).toBe("low");
    expect(r.summary.liquidityDays).toBe(1);
    expect(emergencyFund.manifest.defaultHorizonYears).toBe(2);
    expect(emergencyFund.manifest.securitiesExposure).toBeFalsy();
    expect(emergencyFund.manifest.standalone).toBeFalsy();
    expect(r.breakdown.map((b) => b.key)).toEqual(["needed", "coveredNow", "stillToSave", "reachIn"]);
  });

  it("extra duration and cover wording", () => {
    expect(durationText(1)).toBe("1 month");
    expect(durationText(11)).toBe("11 months");
    expect(durationText(12)).toBe("1 year");
    expect(durationText(13)).toBe("1 year 1 month");
    expect(durationText(24)).toBe("2 years");
    expect(durationText(324)).toBe("27 years");
    expect(durationText(115)).toBe("9 years 7 months");
    expect(coverText(1)).toBe("1 month");
    expect(coverText(6)).toBe("6 months");
    expect(coverText(4.5)).toBe("4.5 months");
    expect(coverText(1.25)).toBe("1.3 months");
    expect(coverText(0)).toBe("0 months");
    expect(coverText(0.15)).toBe("0.2 months");
  });
});

describe("Emergency fund in the Workspace and Compare", () => {
  const horizon2 = () => {
    const ws = createWorkspace(new Date("2026-04-01"));
    return { ...ws, assumptions: { ...ws.assumptions, horizonYears: 2 } };
  };

  it("S22a an FD added beside the default plan is funded from it by the shared Workspace, every metric row filled, no NaN", () => {
    let ws = addInstance(horizon2(), "emergency-fund");
    ws = addInstance(ws, "fd");
    expect(Object.keys(ws.instances[1].links ?? {})).toEqual(["funding"]);
    const runs = runWorkspace(ws);
    const cmp = compareResults(runs.map((x) => ({ instanceId: x.instance.instanceId, name: x.instance.name, result: x.result! })));
    expect(cmp.metrics.every((m) => m.values.every((v) => typeof v.value === "string" || Number.isFinite(v.value)))).toBe(true);
    expect(cmp.cashflowRows[0].month).toBe(0);
  });

  it("S22b with the FD on its own inputs: liquidity highlights the emergency fund (1 day against 3), risk is not highlighted, the FD's own inputs decide the value rows", () => {
    let ws = addInstance(horizon2(), "emergency-fund");
    ws = addInstance(ws, "fd");
    ws = updateInstance(ws, ws.instances[1].instanceId, { links: {}, inputs: { principal: 1_000_000, tenureYears: 2 } });
    const runs = runWorkspace(ws);
    const entries = runs.map((x) => ({ instanceId: x.instance.instanceId, name: x.instance.name, result: x.result! }));
    const cmp = compareResults(entries);
    const row = (key: string) => cmp.metrics.find((m) => m.metric.key === key)!;
    expect(row("liquidityDays").winnerIds).toEqual([entries[0].instanceId]);
    expect(row("risk").winnerIds).toEqual([]);
    expect(row("finalValue").winnerIds).toEqual([entries[1].instanceId]);
  });

  it("S22c with nothing paid out each month (already enough, or nothing saved) an added FD is not linked", () => {
    for (const over of <InputValues[]>[{ alreadySaved: 300_000 }, { alreadySaved: 0, monthlySaving: 0 }]) {
      let ws = addInstance(horizon2(), "emergency-fund");
      ws = updateInstance(ws, ws.instances[0].instanceId, { inputs: over });
      ws = addInstance(ws, "fd");
      expect(Object.keys(ws.instances[1].links ?? {})).toEqual([]);
    }
  });

  it("S23 six cards (two emergency funds, FD, SIP, SWP, CAGR): the table fills, XIRR is n/a only for the card with nothing invested", () => {
    const entries = [
      { instanceId: "e1", name: "Emergency fund 1", result: run() },
      { instanceId: "e2", name: "Emergency fund 2", result: run({ alreadySaved: 0, monthlySaving: 0 }) },
      { instanceId: "fd", name: "FD", result: fd.compute({}, G24) },
      { instanceId: "sip", name: "SIP", result: sip.compute({}, G24) },
      { instanceId: "swp", name: "SWP", result: swp.compute({}, G24) },
      { instanceId: "cagr", name: "CAGR", result: cagr.compute({}, G24) },
    ];
    const cmp = compareResults(entries);
    expect(cmp.metrics.every((m) => m.values.length === 6)).toBe(true);
    const xirrRow = cmp.metrics.find((m) => m.metric.key === "xirrPct")!;
    expect(xirrRow.values.filter((v) => v.notApplicable).map((v) => v.instanceId)).toContain("e2");
    expect(xirrRow.values.find((v) => v.instanceId === "e1")!.notApplicable).toBeFalsy();
  });

  it("S24 a shared link with an emergency fund card restores its five inputs", () => {
    let ws = addInstance(createWorkspace(new Date("2026-04-01")), "emergency-fund");
    const typed = { monthlySpend: 55_000, coverMonths: 9, alreadySaved: 120_000, monthlySaving: 15_000, returnPct: 7 };
    ws = updateInstance(ws, ws.instances[0].instanceId, { inputs: typed });
    const back = parseWorkspace(serializeWorkspace(ws))!;
    expect(back.instances[0].inputs).toEqual(typed);
  });

  it("S31 with Show tax impact the after-tax gain is below the pre-tax gain when there is interest", () => {
    const r = run();
    expect(r.afterTax.summary.totalGain).toBeLessThan(r.summary.totalGain);
    expect(r.afterTax.summary.totalGain).toBeCloseTo(r.summary.totalGain - 6_093.59, 1);
  });
});
