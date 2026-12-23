import { createElement } from "react";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import fd from "../fd";
import sip from "../sip";
import swp from "../swp";
import { compareResults } from "../core/comparison";
import { addInstance, createWorkspace, parseWorkspace, runWorkspace, serializeWorkspace, updateInstance } from "../core/workspace";
import { InputValidationError, type GlobalAssumptions, type InputValues, type StandardResult } from "../core/types";
import cagr, { cagrPct, headlineFor } from "./index";
import { cagrText, gainTileText, growthTileText, percentText } from "./format";
import CagrView from "./view";

afterEach(cleanup);

const G = (horizonMonths: number, over: Partial<GlobalAssumptions> = {}): GlobalAssumptions => ({ startDate: "2026-04-01", horizonMonths, inflationPct: 6, taxSlabPct: 30, ...over });
const G60 = G(60);
const inputsOf = (startValue: number, endValue: number, periodYears: number): InputValues => ({ startValue, endValue, periodYears });
const run = (inputs: InputValues = {}, globals = G60): StandardResult => cagr.compute(inputs, globals);
const item = (r: StandardResult, key: string) => r.breakdown.find((b) => b.key === key)!;
const exitFlow = (r: StandardResult) => r.cashflows.find((c) => c.kind === "exit")!;

function renderView(inputs: InputValues, globals = G60) {
  const full = { startValue: 100_000, endValue: 200_000, periodYears: 5, ...inputs };
  const result = cagr.compute(full, globals);
  return render(createElement(CagrView, { instanceName: "CAGR 1", inputs: full, globals, result, peers: [], showTax: false, whatIf: () => [] }));
}

describe("CAGR reference cases", () => {
  it("S33 sample A: ₹1,00,000 to ₹2,00,000 in 5 years is 14.87%", () => {
    const ref = { source: "live run 2026-12-23: Groww 14.87%, 5paisa 14.87%, Aditya Birla Capital 14.9%; hand: 2^(1/5) - 1" };
    expect(ref.source).toBeTruthy();
    expect(cagrPct(inputsOf(100_000, 200_000, 5))).toBeCloseTo(14.8698355, 6);
    expect(item(run(), "cagr").value).toBe("14.87%");
  });

  it("S33 sample B: a loss from ₹50,000 to ₹40,000 in 3 years is −7.17%", () => {
    const ref = { source: "live run 2026-12-23: Groww -7.17%, 5paisa -7.17%, Aditya Birla Capital -7.2%" };
    expect(ref.source).toBeTruthy();
    expect(cagrPct(inputsOf(50_000, 40_000, 3))).toBeCloseTo(-7.1682233, 6);
    expect(item(run(inputsOf(50_000, 40_000, 3)), "cagr").value).toBe("−7.17%");
  });

  it("S33 sample C: ₹10,00,000 to ₹15,00,000 in 1.5 years is 31.04%", () => {
    const ref = { source: "live run 2026-12-23: Groww 31.04%, 5paisa 31.04% (Aditya Birla Capital read 1.5 years as 1 year and showed 50.0%, wrong)" };
    expect(ref.source).toBeTruthy();
    expect(cagrPct(inputsOf(1_000_000, 1_500_000, 1.5))).toBeCloseTo(31.0370697, 6);
  });

  it("S33 two-year cases from the live sites", () => {
    const ref = { source: "live run 2026-12-23: Groww 41.42% (1,00,000 to 2,00,000 in 2 years); 5paisa 22.47% (10,00,000 to 15,00,000 in 2 years) and 14.47% in 3 years" };
    expect(ref.source).toBeTruthy();
    expect(cagrPct(inputsOf(100_000, 200_000, 2))).toBeCloseTo(41.4213562, 6);
    expect(cagrPct(inputsOf(1_000_000, 1_500_000, 2))).toBeCloseTo(22.4744871, 6);
    expect(cagrPct(inputsOf(1_000_000, 1_500_000, 3))).toBeCloseTo(14.4714243, 6);
  });

  it("S10 period of exactly 1 year: the CAGR equals the total growth", () => {
    const ref = { source: "hand-derived: (end/start)^(1/1) - 1 = end/start - 1, so 1,00,000 to 2,00,000 in 1 year is 100%" };
    expect(ref.source).toBeTruthy();
    expect(cagrPct(inputsOf(100_000, 200_000, 1))).toBeCloseTo(100, 9);
    expect(item(run(inputsOf(100_000, 200_000, 1), G(12)), "totalGrowth").value).toBeCloseTo(100, 9);
  });

  it("S7 period under a year (6 months, ₹1,00,000 to ₹1,20,000): 44.00% annualised, the cashflow ends on month 6 and the under-a-year line shows", () => {
    const ref = { source: "hand-derived: 1.2^(1/0.5) - 1 = 1.2^2 - 1 = 0.44" };
    expect(ref.source).toBeTruthy();
    const inputs = inputsOf(100_000, 120_000, 0.5);
    expect(cagrPct(inputs)).toBeCloseTo(44, 9);
    expect(exitFlow(run(inputs)).month).toBe(6);
    renderView(inputs);
    expect(screen.getByText(/yearly rate if the same growth went on for a full year/i)).toBeTruthy();
  });
});

describe("CAGR scenarios in compute", () => {
  it("S1 default inputs: 14.87%, two cashflows, 61 timeline points, total growth 100% and gain ₹1,00,000", () => {
    const r = run();
    expect(r.cashflows.map((c) => [c.month, c.amount, c.date])).toEqual([[0, -100_000, "2026-04-01"], [60, 200_000, "2031-04-01"]]);
    expect(exitFlow(r).month).toBe(60);
    expect(r.timeline).toHaveLength(61);
    expect(r.warnings).toHaveLength(0);
    expect(item(r, "totalGrowth").value).toBeCloseTo(100, 9);
    expect(item(r, "gain").value).toBeCloseTo(100_000, 6);
    expect(headlineFor({})).toBe("Your money grew 14.87% a year.");
  });

  it("S2 a loss (₹50,000 to ₹40,000 in 3 years): headline says shrank 7.17%, gain −₹10,000", () => {
    const inputs = inputsOf(50_000, 40_000, 3);
    expect(headlineFor(inputs)).toBe("Your money shrank 7.17% a year.");
    expect(item(run(inputs, G(36)), "gain").value).toBeCloseTo(-10_000, 6);
  });

  it("S3 period 1.5 years: the cashflow end sits on month 18 and the CAGR is 31.04%", () => {
    const r = run(inputsOf(1_000_000, 1_500_000, 1.5), G(18));
    expect(exitFlow(r).month).toBe(18);
    expect(headlineFor(inputsOf(1_000_000, 1_500_000, 1.5))).toBe("Your money grew 31.04% a year.");
  });

  it("S4 equal start and end: 0%, did not grow, gain 0, no sign on the zero", () => {
    const inputs = inputsOf(100_000, 100_000, 5);
    expect(cagrPct(inputs)).toBe(0);
    expect(headlineFor(inputs)).toBe("Your money did not grow.");
    expect(gainTileText(0)).toBe("₹0");
    expect(growthTileText(0)).toBe("0.00%");
  });

  it("S5 end value 0: −100%, fell to zero, the exit row is kept at 0, XIRR −100 in both layers, a straight line down", () => {
    const inputs = inputsOf(100_000, 0, 5);
    const r = run(inputs);
    expect(cagrPct(inputs)).toBe(-100);
    expect(headlineFor(inputs)).toBe("Your money fell to zero.");
    expect(item(r, "cagr").value).toBe("−100.00%");
    expect(r.cashflows).toHaveLength(2);
    expect(exitFlow(r).amount).toBe(0);
    expect(r.summary.moneyReceived).toBe(0);
    expect(r.summary.xirrPct).toBe(-100);
    expect(r.afterTax.summary.xirrPct).toBe(-100);
    expect(r.timeline[0].value).toBeCloseTo(100_000, 6);
    expect(r.timeline[30].value).toBeCloseTo(50_000, 6);
    expect(r.timeline[60].value).toBeCloseTo(0, 6);
    const longer = run(inputsOf(100_000, 0, 10));
    expect(exitFlow(longer).amount).toBeCloseTo(50_000, 6);
    expect(longer.summary.finalValue).toBeCloseTo(50_000, 6);
    expect(longer.warnings).toHaveLength(1);
  });

  it("S6 a rate that rounds to −0.00% reads did not grow, with no minus zero in the headline, tiles or year table", () => {
    const inputs = inputsOf(100_000, 99_999.99, 5);
    expect(headlineFor(inputs)).toBe("Your money did not grow.");
    renderView(inputs);
    expect(document.body.textContent).not.toMatch(/[−-]0\.00%/);
    expect(document.body.textContent).not.toMatch(/[−-]₹0(?!\d)/);
    expect(gainTileText(-0.004)).toBe("₹0");
  });

  it("S8 period at the minimum 0.25 years is accepted and ends on month 3", () => {
    const r = run(inputsOf(100_000, 120_000, 0.25));
    expect(exitFlow(r).month).toBe(3);
    expect(cagrPct(inputsOf(100_000, 120_000, 0.25))).toBeCloseTo((Math.pow(1.2, 4) - 1) * 100, 6);
  });

  it("S9 period 0.24 and the other boundaries are rejected, the exact limits are accepted", () => {
    const bad: InputValues[] = [{ periodYears: 0.24 }, { startValue: 0.99 }, { endValue: -1 }, { startValue: 100e7 + 1 }, { endValue: 1000e7 + 1 }, { periodYears: 50.01 }];
    for (const b of bad) expect(() => run(b), JSON.stringify(b)).toThrow(InputValidationError);
    for (const ok of <InputValues[]>[{ periodYears: 0.25 }, { startValue: 1 }, { endValue: 0 }, { startValue: 100e7 }, { endValue: 1000e7 }, { periodYears: 50 }]) {
      expect(() => run(ok), JSON.stringify(ok)).not.toThrow();
    }
  });

  it("S11 period 50 years longer than the 5-year horizon: 8.14%, exit on the line at month 60 (₹1,47,876), warning in plain words", () => {
    const inputs = inputsOf(100_000, 5_000_000, 50);
    const r = run(inputs);
    expect(cagrPct(inputs)).toBeCloseTo(8.1382657, 6);
    expect(exitFlow(r).month).toBe(60);
    expect(exitFlow(r).amount).toBeCloseTo(147_875.76, 1);
    expect(r.summary.finalValue).toBeCloseTo(147_875.76, 1);
    expect(r.warnings).toEqual(["This period is 600 months, but you are comparing over 60 months, so the figures stop at month 60 on the same growth line."]);
    expect(headlineFor(inputs)).toBe("Your money grew 8.14% a year.");
  });

  it("S12 period 3 years shorter than the 5-year horizon: end value at month 36 held to month 60, warning, flat timeline", () => {
    const inputs = inputsOf(100_000, 200_000, 3);
    const r = run(inputs);
    expect(cagrPct(inputs)).toBeCloseTo(25.992105, 5);
    expect(exitFlow(r).month).toBe(36);
    expect(r.timeline).toHaveLength(61);
    expect(r.timeline[36].value).toBeCloseTo(200_000, 6);
    expect(r.timeline[60].value).toBeCloseTo(200_000, 6);
    expect(r.warnings).toEqual(["This period ended at month 36, before the 60 months you are comparing. The end value is kept as it is (not invested again) until month 60."]);
  });

  it("S13 period equal to the horizon: no warning and the exit lands on the last month", () => {
    const r = run();
    expect(r.warnings).toHaveLength(0);
    expect(exitFlow(r).month).toBe(r.horizonMonths);
  });

  it("S14 period 10 longer than the 5-year horizon: 7.18%, exit ₹1,41,421 at month 60, Gain tile ₹1,00,000, summary gain ₹41,421", () => {
    const inputs = inputsOf(100_000, 200_000, 10);
    const r = run(inputs);
    expect(cagrPct(inputs)).toBeCloseTo(7.1773463, 6);
    expect(exitFlow(r).amount).toBeCloseTo(141_421.36, 1);
    expect(r.warnings).toHaveLength(1);
    expect(item(r, "gain").value).toBeCloseTo(100_000, 6);
    expect(r.summary.totalGain).toBeCloseTo(41_421.36, 1);
    renderView(inputs);
    expect(screen.getByText("+₹1,00,000")).toBeTruthy();
  });

  it("S15 a start value of 0 is rejected naming the field", () => {
    expect(() => run({ startValue: 0 })).toThrow(/startValue/);
  });

  it("S16 start ₹1 and end ₹1,000 crore over 5 years: 9,900.00% shown with grouping and no exponent", () => {
    const inputs = inputsOf(1, 1000e7, 5);
    expect(cagrPct(inputs)).toBeCloseTo(9900, 6);
    expect(item(run(inputs), "cagr").value).toBe("9,900.00%");
    expect(headlineFor(inputs)).toBe("Your money grew 9,900.00% a year.");
    expect(growthTileText(999_999_999_900)).toBe("+9,99,99,99,99,900.00%");
  });

  it("S17 the huge case (₹1 to ₹1,000 crore in 0.25 years): headline over 10,00,000%, XIRR capped at 10,00,000, all numbers finite", () => {
    const inputs = inputsOf(1, 1000e7, 0.25);
    const r = run(inputs, G(3));
    expect(headlineFor(inputs)).toBe("Your money grew more than 10,00,000% a year.");
    expect(item(r, "cagr").value).toBe("more than 10,00,000%");
    expect(r.summary.xirrPct).toBe(1_000_000);
    expect(r.afterTax.summary.xirrPct).toBe(1_000_000);
    expect(Number.isFinite(cagrPct(inputs))).toBe(true);
    expect(r.timeline.every((p) => Number.isFinite(p.value))).toBe(true);
    expect(JSON.stringify(r)).not.toMatch(/e\+|Infinity|NaN/);
    expect(cagrText(1_000_000)).toBe("10,00,000.00%");
    expect(cagrText(1_000_000.01)).toBe("more than 10,00,000%");
  });

  it("S18 start ₹100 crore, end ₹1,000 crore in 1 year: 900% shown normally", () => {
    const inputs = inputsOf(100e7, 1000e7, 1);
    expect(cagrPct(inputs)).toBeCloseTo(900, 9);
    expect(item(run(inputs, G(12)), "cagr").value).toBe("900.00%");
  });

  it("S19 a blank field is rejected, never replaced by its default", () => {
    for (const key of ["startValue", "endValue", "periodYears"]) {
      expect(() => run({ [key]: null }), key).toThrow(new RegExp(key));
    }
  });

  it("S20 values outside the limits are rejected with a message and no result", () => {
    for (const bad of <InputValues[]>[{ startValue: 100e7 + 1 }, { endValue: 1000e7 + 1 }, { periodYears: 51 }, { endValue: -5 }, { startValue: -1 }]) {
      expect(() => run(bad)).toThrow(InputValidationError);
    }
  });

  it("S21 a non-number in a number field is rejected like a blank", () => {
    expect(() => run({ startValue: "abc" as unknown as number })).toThrow(/startValue/);
  });

  it("S22 decimals are accepted and used as typed", () => {
    const inputs = inputsOf(99_999.5, 200_000.75, 4.75);
    expect(cagrPct(inputs)).toBeCloseTo((Math.pow(200_000.75 / 99_999.5, 1 / 4.75) - 1) * 100, 9);
    expect(exitFlow(run(inputs, G(57))).amount).toBeCloseTo(200_000.75, 6);
  });

  it("S23 a period that is not a whole number of months (1.04 years, ₹1,00,000 to ₹1,10,000): headline 9.60%, cashflow on month 12, XIRR near 10.0%", () => {
    const inputs = inputsOf(100_000, 110_000, 1.04);
    const r = run(inputs, G(13));
    expect(cagrPct(inputs)).toBeCloseTo(9.5975028, 6);
    expect(headlineFor(inputs)).toBe("Your money grew 9.60% a year.");
    expect(exitFlow(r).month).toBe(12);
    expect(r.summary.xirrPct).toBeCloseTo(10, 1);
    expect(Math.abs(r.summary.xirrPct - cagrPct(inputs))).toBeLessThan(0.5);
  });

  it("S24 year-by-month table: 60 rows touch 6 calendar years, the first and last partial, each opens into at most 12 months, value ends at the end value", async () => {
    renderView({}, G60);
    const table = screen.getByRole("table", { name: /growth and value by year/i });
    const yearButtons = within(table).getAllByRole("button");
    expect(yearButtons).toHaveLength(6);
    await userEvent.click(yearButtons[0]);
    const monthRows = table.querySelectorAll("tr.rv-month");
    expect(monthRows.length).toBeGreaterThan(0);
    expect(monthRows.length).toBeLessThanOrEqual(12);
    const lastYear = [...table.querySelectorAll("tr.rv-year")].at(-1)!;
    expect(lastYear.textContent).toMatch(/2,00,000/);
  });

  it("S25 a start on 15 November 2026: the first year row holds 2 months, the last holds 10, labels run Nov 2026 to Oct 2031", async () => {
    renderView({}, G(60, { startDate: "2026-11-15" }));
    const table = screen.getByRole("table", { name: /growth and value by year/i });
    const buttons = within(table).getAllByRole("button");
    await userEvent.click(buttons[0]);
    await userEvent.click(buttons[buttons.length - 1]);
    const labels = [...table.querySelectorAll("tr.rv-month th")].map((th) => th.textContent ?? "");
    expect(labels.some((l) => l.startsWith("Nov 2026"))).toBe(true);
    expect(labels.some((l) => l.startsWith("Oct 2031"))).toBe(true);
    expect(labels).toHaveLength(12);
  });
});

describe("CAGR in the Workspace and Compare", () => {
  it("S26 two CAGR cards with different inputs both run and keep their own inputs (14.87% and 8.45%)", () => {
    let ws = createWorkspace(new Date("2026-04-01"));
    ws = { ...ws, assumptions: { ...ws.assumptions, horizonYears: 5 } };
    ws = addInstance(addInstance(ws, "cagr"), "cagr");
    ws = updateInstance(ws, ws.instances[1].instanceId, { inputs: { endValue: 150_000 } });
    const runs = runWorkspace(ws);
    expect(runs).toHaveLength(2);
    expect(item(runs[0].result!, "cagr").value).toBe("14.87%");
    expect(item(runs[1].result!, "cagr").value).toBe("8.45%");
    expect(runs[0].instance.name).not.toBe(runs[1].instance.name);
  });

  it("S27 CAGR next to an FD of the same start, period and equivalent rate: the FD matures to the CAGR end value within ₹1", () => {
    const g = G60;
    const rate = 4 * (Math.pow(1 + cagrPct(inputsOf(100_000, 200_000, 5)) / 100, 0.25) - 1) * 100;
    expect(rate).toBeCloseTo(14.106, 3);
    const fdRun = fd.compute({ principal: 100_000, ratePct: rate, tenureYears: 5, compounding: "quarterly", payout: "cumulative" }, g);
    const cagrRun = run({}, g);
    expect(Math.abs(fdRun.summary.finalValue - cagrRun.summary.finalValue)).toBeLessThan(1);
    const both = compareResults([{ instanceId: "a", name: "FD", result: fdRun }, { instanceId: "b", name: "CAGR", result: cagrRun }]);
    expect(both.timelines).toHaveLength(2);
    expect(both.cashflowRows.map((r) => r.month)).toEqual([0, 60]);
  });

  it("S28 five cards: the table fills, the FD wins on risk, and the return winner is the card with the highest XIRR", () => {
    const g = G60;
    const entries = [
      { instanceId: "c1", name: "CAGR 1", result: run({}, g) },
      { instanceId: "fd", name: "FD", result: fd.compute({ ratePct: 7.1, tenureYears: 5 }, g) },
      { instanceId: "sip", name: "SIP", result: sip.compute({}, g) },
      { instanceId: "swp", name: "SWP", result: swp.compute({}, g) },
      { instanceId: "c2", name: "CAGR 2", result: run({ endValue: 150_000 }, g) },
    ];
    const cmp = compareResults(entries);
    expect(cmp.metrics.every((m) => m.values.length === 5)).toBe(true);
    expect(cmp.metrics.every((m) => m.values.every((v) => !v.notApplicable))).toBe(true);
    expect(cmp.metrics.find((m) => m.metric.key === "risk")!.winnerIds).toEqual(["fd"]);
    const best = [...entries].sort((a, b) => b.result.summary.xirrPct - a.result.summary.xirrPct)[0].instanceId;
    expect(cmp.metrics.find((m) => m.metric.key === "xirrPct")!.winnerIds).toEqual([best]);
    expect(Math.abs(entries[0].result.summary.xirrPct - 14.87)).toBeLessThan(0.1);
  });

  it("S29 a shared link with a CAGR card restores its inputs", () => {
    let ws = addInstance(createWorkspace(new Date("2026-04-01")), "cagr");
    ws = updateInstance(ws, ws.instances[0].instanceId, { inputs: { startValue: 250_000, endValue: 90_000, periodYears: 2.5 } });
    const back = parseWorkspace(serializeWorkspace(ws))!;
    expect(back.instances[0].inputs).toEqual({ startValue: 250_000, endValue: 90_000, periodYears: 2.5 });
  });

  it("S30 with Show tax impact the after-tax figures equal the pre-tax ones and nothing throws", () => {
    const r = run();
    expect(r.afterTax.summary.totalGain).toBeCloseTo(r.summary.totalGain, 6);
    expect(r.afterTax.summary.xirrPct).toBeCloseTo(r.summary.xirrPct, 9);
    expect(r.afterTax.cashflows.map((c) => c.amount)).toEqual(r.cashflows.map((c) => c.amount));
  });

  it("S31 with 6% inflation the real value of the end value is below the nominal end value", () => {
    const r = run();
    expect(r.summary.realValue).toBeLessThan(r.summary.moneyReceived);
    expect(r.summary.realValue).toBeCloseTo(200_000 / Math.pow(1.06, 5), 4);
  });
});

describe("CAGR page, formats and manifest", () => {
  it("S32 mobile: the page shows the headline above the detail (the phone audit and the scenario runner check 360px and 390px)", () => {
    renderView({});
    const headline = screen.getByText("Your money grew 14.87% a year.");
    expect(headline.className).toContain("rv-headline");
    expect(screen.getByText("Same growth every year, before tax.")).toBeTruthy();
    const detail = screen.getByRole("table", { name: /growth and value by year/i });
    expect(headline.compareDocumentPosition(detail) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("S1 the page shows the CAGR once: only in the headline, with the two tiles and no breakdown list", () => {
    renderView({});
    expect(document.body.textContent!.match(/14\.87%/g)).toHaveLength(1);
    expect(screen.getByText("+100.00%")).toBeTruthy();
    expect(screen.getByText("+₹1,00,000")).toBeTruthy();
  });

  it("S2 the headline cases are checked in order: end 0, huge, rounds to zero, positive, negative, and 99.99% is the floor for a near-total loss", () => {
    expect(headlineFor(inputsOf(100_000_000, 1, 1))).toBe("Your money shrank 99.99% a year.");
    expect(cagrText(-99.999)).toBe("−99.99%");
    expect(growthTileText(-99.9999)).toBe("−99.99%");
    expect(growthTileText(-100)).toBe("−100.00%");
    expect(percentText(-0.001)).toBe("0.00%");
    expect(percentText(-7.168)).toBe("−7.17%");
    expect(growthTileText(100)).toBe("+100.00%");
    expect(gainTileText(-10_000)).toBe("−₹10,000");
    expect(gainTileText(100_000)).toBe("+₹1,00,000");
  });

  it("S3 the labels, units and help texts are plain and present", () => {
    const byKey = Object.fromEntries(cagr.schema.map((f) => [f.key, f]));
    expect(byKey.startValue.label).toBe("Start value");
    expect(byKey.endValue.label).toBe("End value");
    expect(byKey.periodYears.label).toBe("Period");
    expect(byKey.startValue.help).toBe("What your money was worth at the start.");
    expect(byKey.endValue.help).toBe("What it is worth now, or at the end.");
    expect(byKey.periodYears.help).toBe("How many years it took. Use decimals: 0.5 is 6 months.");
    expect(cagr.schema).toHaveLength(3);
    expect(cagr.schema.some((f) => "advanced" in f && f.advanced)).toBe(false);
  });

  it("S4 the contract fields: risk medium, liquidity 3 days, opens at a 5-year horizon, no securities flag, not standalone, non-empty breakdown", () => {
    const r = run();
    expect(r.summary.risk).toBe("medium");
    expect(r.summary.liquidityDays).toBe(3);
    expect(cagr.manifest.defaultHorizonYears).toBe(5);
    expect(cagr.manifest.securitiesExposure).toBeFalsy();
    expect(cagr.manifest.standalone).toBeFalsy();
    expect(r.breakdown.map((b) => b.key)).toEqual(["cagr", "totalGrowth", "gain"]);
    expect(r.cashflows.map((c) => c.label)).toEqual(["Start value", "End value"]);
  });
});

