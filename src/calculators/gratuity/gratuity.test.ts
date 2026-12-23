import { createElement } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import fd from "../fd";
import { compareResults } from "../core/comparison";
import { getCalculatorView } from "../core/views";
import { addInstance, createWorkspace, parseWorkspace, runWorkspace, serializeWorkspace, updateInstance } from "../core/workspace";
import { defaultsFor } from "../core/schema-validation";
import { InputValidationError, type GlobalAssumptions, type InputValues, type StandardResult } from "../core/types";
import gratuity, { headlineFor } from "./index";

const G = (horizonMonths: number, over: Partial<GlobalAssumptions> = {}): GlobalAssumptions => ({ startDate: "2026-04-01", horizonMonths, inflationPct: 6, taxSlabPct: 30, ...over });
const G10 = G(120);
const run = (inputs: InputValues, globals = G10): StandardResult => gratuity.compute(inputs, globals);
const received = (r: StandardResult): number => r.summary.moneyReceived;
const item = (r: StandardResult, key: string) => r.breakdown.find((b) => b.key === key);
const value = (r: StandardResult, key: string): number => Number(item(r, key)?.value);
const text = (r: StandardResult, key: string): string => String(item(r, key)?.value);
const headline = (inputs: InputValues, globals = G10): string => headlineFor({ ...defaults(), ...inputs }, globals);
const defaults = (): InputValues => defaultsFor(gratuity.schema);
const exitFlow = (r: StandardResult) => r.cashflows.filter((c) => c.kind === "exit");
/** Independent oracle: wages x 15 / divisor x years counted (hand arithmetic in each case below). */
const formula = (wages: number, divisor: number, years: number): number => (wages * 15) / divisor * years;

describe("Gratuity reference cases", () => {
  it("S1 default inputs: 10 years of service at exit, ₹3,46,153.85, one exit cashflow at month 60", () => {
    const ref = { source: "hand-derived: 60,000 x 15 / 26 x 10 = 3,46,153.85; Groww, Kotak Neo and Business Today give ₹3,46,154 for 60,000 and 10 years (BT live run 2026-12-23)" };
    expect(ref.source).toBeTruthy();
    const r = run({});
    expect(received(r)).toBeCloseTo(346_153.85, 2);
    expect(received(r)).toBeGreaterThan(100_000);
    expect(received(r)).toBeLessThan(5_000_000);
    expect(exitFlow(r)).toHaveLength(1);
    expect(r.cashflows).toHaveLength(1);
    expect(r.cashflows[0].month).toBe(60);
    expect(r.timeline).toHaveLength(121);
    expect(headline({})).toBe("You get ₹3,46,154 gratuity when you leave.");
  });

  it("S2 sample A: ₹60,000, 20 years, covered: ₹6,92,307.69 at month 0 on the start date", () => {
    const ref = { source: "Groww, Kotak Neo and Business Today all show ₹6,92,308 for 60,000 and 20 years (live runs 2026-12-23); hand-derived 692,307.69" };
    expect(ref.source).toBeTruthy();
    const r = run({ serviceSoFarYears: 20, yearsToStay: 0 });
    expect(received(r)).toBeCloseTo(692_307.69, 2);
    expect(r.cashflows[0].month).toBe(0);
    expect(r.cashflows[0].date).toBe("2026-04-01");
  });

  it("S3 sample B: ₹1,00,000, 10 years, covered: ₹5,76,923.08", () => {
    const ref = { source: "Groww, Kotak Neo and Business Today all show ₹5,76,923 (live runs 2026-12-23)" };
    expect(ref.source).toBeTruthy();
    expect(received(run({ basicPay: 100_000, serviceSoFarYears: 10, yearsToStay: 0 }))).toBeCloseTo(576_923.08, 2);
  });

  it("S4 covered, 7 years 6 months: counted as 7 years, ₹4,03,846.15 on ₹1,00,000", () => {
    const ref = { source: "Business Today live run: 7.5 years on 1,00,000 gives ₹4,03,846 (2026-12-23); Labour ministry FAQ Q12 part year only above 6 months" };
    expect(ref.source).toBeTruthy();
    const r = run({ basicPay: 100_000, serviceSoFarYears: 7.5, yearsToStay: 0 });
    expect(received(r)).toBeCloseTo(403_846.15, 2);
    expect(value(r, "yearsCounted")).toBe(7);
  });

  it("S5 covered, 7 years 7 months: counted as 8 years, ₹4,61,538.46", () => {
    const ref = { source: "Business Today live run: 7.6 years on 1,00,000 gives ₹4,61,538 (2026-12-23)" };
    expect(ref.source).toBeTruthy();
    const r = run({ basicPay: 100_000, serviceSoFarYears: 7.58333, yearsToStay: 0 });
    expect(received(r)).toBeCloseTo(461_538.46, 2);
    expect(value(r, "yearsCounted")).toBe(8);
    expect(text(r, "service")).toBe("7 years 7 months");
  });

  it("S6 not covered, ₹70,000, 8 years: ₹2,80,000 (divisor 30); covered gives ₹3,23,076.92", () => {
    const ref = { source: "Business Today live run 2026-12-23: not covered 2,80,000, covered 3,23,077" };
    expect(ref.source).toBeTruthy();
    expect(received(run({ basicPay: 70_000, serviceSoFarYears: 8, yearsToStay: 0, employer: "small" }))).toBeCloseTo(280_000, 2);
    expect(received(run({ basicPay: 70_000, serviceSoFarYears: 8, yearsToStay: 0 }))).toBeCloseTo(323_076.92, 2);
  });

  it("S7 not covered, ₹70,000, service rounding to 95 months: 7 completed years, ₹2,45,000", () => {
    const r = run({ basicPay: 70_000, serviceSoFarYears: 7.91667, yearsToStay: 0, employer: "small" });
    expect(received(r)).toBeCloseTo(245_000, 2);
    expect(value(r, "yearsCounted")).toBe(7);
  });

  it("S8 cap binds: ₹3,00,000, 40 years, covered: ₹20,00,000 with a warning and the formula amount in the breakdown only", () => {
    const ref = { source: "Business Today live run 2026-12-23: formula 69,23,077, payable 20,00,000; Labour ministry FAQ Q12 maximum currently ₹20 lakh" };
    expect(ref.source).toBeTruthy();
    const r = run({ basicPay: 300_000, serviceSoFarYears: 20, yearsToStay: 20 }, G(480));
    expect(received(r)).toBeCloseTo(2_000_000, 2);
    expect(value(r, "formulaAmount")).toBeCloseTo(6_923_076.92, 2);
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0]).toMatch(/legal maximum of ₹20 lakh/);
    expect(r.warnings[0]).not.toMatch(/69,23,077|6923077/);
  });

  it("S9 the cap binds only when the formula is above ₹20,00,000 by more than half a paisa", () => {
    const at = run({ basicPay: 400_000, serviceSoFarYears: 10, yearsToStay: 0, employer: "small" });
    expect(received(at)).toBeCloseTo(2_000_000, 2);
    expect(at.warnings).toHaveLength(0);
    expect(item(at, "formulaAmount")).toBeUndefined();
    const above = run({ basicPay: 400_000.2, serviceSoFarYears: 10, yearsToStay: 0, employer: "small" });
    expect(received(above)).toBeCloseTo(2_000_000, 2);
    expect(value(above, "formulaAmount")).toBeCloseTo(2_000_001, 2);
    expect(above.warnings).toHaveLength(1);
  });

  it("S10 not eligible (permanent, 4 years at exit): ₹0, a headline that says what is missing, a zero cashflow row", () => {
    const inputs = { serviceSoFarYears: 2, yearsToStay: 2 };
    const r = run(inputs);
    expect(received(r)).toBe(0);
    expect(r.cashflows).toHaveLength(1);
    expect(r.cashflows[0].label).toBe("Gratuity (not eligible yet)");
    expect(headline(inputs)).toBe("No gratuity if you leave then: you will have 4 years of service and need 5 years.");
    expect(value(r, "yearsCounted")).toBe(4);
  });

  it("S11 exactly 60 months at exit is eligible and 59 months is not", () => {
    expect(received(run({ serviceSoFarYears: 2, yearsToStay: 3 }))).toBeGreaterThan(0);
    expect(received(run({ serviceSoFarYears: 2, yearsToStay: 2.9167 }))).toBe(0);
  });

  it("S12 fixed-term: 1 year at exit is eligible (₹57,692.31 on ₹1,00,000), 11 months is not", () => {
    const ref = { source: "Code on Social Security 2020 section 53 as summarised by Taxmann and Business Today: fixed-term gratuity after one year, pro rata" };
    expect(ref.source).toBeTruthy();
    const one = run({ basicPay: 100_000, fixedTerm: true, serviceSoFarYears: 0, yearsToStay: 1 });
    expect(received(one)).toBeCloseTo(57_692.31, 2);
    const eleven = { basicPay: 100_000, fixedTerm: true, serviceSoFarYears: 0, yearsToStay: 0.9167 };
    expect(received(run(eleven))).toBe(0);
    expect(headline(eleven)).toBe("No gratuity if you leave then: you will have 11 months of service and need 1 year.");
  });

  it("S13 fixed-term on, 4 years: eligible, ₹2,30,769.23; with 5 years or more it equals fixed-term off", () => {
    expect(received(run({ basicPay: 100_000, fixedTerm: true, serviceSoFarYears: 2, yearsToStay: 2 }))).toBeCloseTo(230_769.23, 2);
    expect(received(run({ fixedTerm: true }))).toBeCloseTo(received(run({ fixedTerm: false })), 6);
  });

  it("S14 fixed-term off, 3 years: not eligible and the headline needs 5 years; fixed-term on with no service says 1 year", () => {
    expect(headline({ serviceSoFarYears: 1, yearsToStay: 2 })).toBe("No gratuity if you leave then: you will have 3 years of service and need 5 years.");
    expect(headline({ fixedTerm: true, serviceSoFarYears: 0, yearsToStay: 0 })).toBe("No gratuity if you leave now: you have no service yet and need 1 year.");
  });

  it("S15 gross pay ₹2,00,000 on basic ₹60,000: wages ₹1,00,000 (the 50% rule wins), ₹5,76,923.08", () => {
    const r = run({ grossPay: 200_000 });
    expect(value(r, "wages")).toBeCloseTo(100_000, 6);
    expect(received(r)).toBeCloseTo(576_923.08, 2);
  });

  it("S16 gross pay ₹1,00,000 on basic ₹60,000: half of gross is lower, so wages stay ₹60,000", () => {
    const r = run({ grossPay: 100_000 });
    expect(value(r, "wages")).toBeCloseTo(60_000, 6);
    expect(received(r)).toBeCloseTo(received(run({})), 6);
  });

  it("S17 gross pay blank and 0 give identical results", () => {
    const blank = run({ grossPay: null });
    const zero = run({ grossPay: 0 });
    expect(received(zero)).toBeCloseTo(received(blank), 9);
    expect(value(zero, "wages")).toBeCloseTo(value(blank, "wages"), 9);
  });

  it("S18 raise 10% a year, 5 so far and 5 to go: wages ₹96,630.60 at exit, gratuity ₹5,57,484.23", () => {
    const r = run({ raisePct: 10 });
    expect(value(r, "wages")).toBeCloseTo(96_630.6, 2);
    expect(received(r)).toBeCloseTo(557_484.23, 2);
  });

  it("S19 raise at the maximum 50% over 40 years: finite, capped at ₹20,00,000", () => {
    const r = run({ raisePct: 50, serviceSoFarYears: 5, yearsToStay: 40 }, G(480));
    expect(received(r)).toBeCloseTo(2_000_000, 2);
    for (const p of r.timeline) expect(Number.isFinite(p.value)).toBe(true);
    expect(Number.isFinite(value(r, "wages"))).toBe(true);
  });

  it("S20 raise blank and 0 give identical results", () => {
    expect(received(run({ raisePct: 0 }))).toBeCloseTo(received(run({ raisePct: null })), 9);
  });

  it("S21 still to work 0: the cashflow is at month 0 and the headline says if you leave now", () => {
    const inputs = { serviceSoFarYears: 8, yearsToStay: 0 };
    expect(run(inputs).cashflows[0].month).toBe(0);
    expect(headline(inputs)).toMatch(/^You get ₹[\d,]+ gratuity if you leave now\.$/);
  });

  it("S22 service 0 so far and 0 to go: not eligible, no NaN anywhere", () => {
    const inputs = { serviceSoFarYears: 0, yearsToStay: 0 };
    const r = run(inputs);
    expect(received(r)).toBe(0);
    expect(headline(inputs)).toBe("No gratuity if you leave now: you have no service yet and need 5 years.");
    for (const v of Object.values(r.summary)) if (typeof v === "number") expect(Number.isFinite(v)).toBe(true);
  });

  it("S23 leaving after the horizon: the inflow at month H is Gratuity(H), the headline uses the real exit, a warning is shown", () => {
    const inputs = { serviceSoFarYears: 5, yearsToStay: 20 };
    const r = run(inputs);
    expect(exitFlow(r)).toHaveLength(1);
    expect(r.cashflows[0].month).toBe(120);
    expect(received(r)).toBeCloseTo(519_230.77, 2);
    expect(r.cashflows[0].label).toBe("Gratuity if you left at the end of the horizon");
    expect(headline(inputs)).toBe("You get ₹8,65,385 gratuity when you leave.");
    expect(r.warnings.join(" ")).toMatch(/after the horizon/);
    const peak = Math.max(...r.timeline.map((p) => p.value));
    expect(peak).toBeCloseTo(519_230.77, 2);
  });

  it("S24 leaving exactly at the horizon: the inflow at month H with the plain label and no horizon warning", () => {
    const r = run({ serviceSoFarYears: 5, yearsToStay: 10 });
    expect(r.cashflows[0].month).toBe(120);
    expect(r.cashflows[0].label).toBe("Gratuity");
    expect(received(r)).toBeCloseTo(519_230.77, 2);
    expect(r.warnings).toHaveLength(0);
  });

  it("S25 timeline is 0 until eligible, jumps with the first eligible value, never decreases and stays flat after exit", () => {
    const r = run({ serviceSoFarYears: 2, yearsToStay: 6 });
    const t = r.timeline.map((p) => p.value);
    expect(t[35]).toBe(0);
    expect(t[36]).toBeCloseTo(173_076.92, 2);
    expect(t[42]).toBeCloseTo(173_076.92, 2);
    expect(t[43]).toBeCloseTo(207_692.31, 2);
    expect(t[72]).toBeCloseTo(276_923.08, 2);
    expect(t[120]).toBeCloseTo(276_923.08, 2);
    for (let m = 1; m < t.length; m++) expect(t[m]).toBeGreaterThanOrEqual(t[m - 1] - 1e-9);
  });

  it("S26 basic pay 0 with no gross: ₹0 and an enter-pay headline; with gross ₹1,00,000 wages are ₹50,000", () => {
    const zero = { basicPay: 0, grossPay: null };
    const r = run(zero);
    expect(received(r)).toBe(0);
    expect(r.cashflows[0].label).toBe("Gratuity");
    expect(headline(zero)).toBe("Enter your monthly basic + DA to see your gratuity");
    const lifted = run({ basicPay: 0, grossPay: 100_000 });
    expect(value(lifted, "wages")).toBeCloseTo(50_000, 6);
    expect(received(lifted)).toBeCloseTo(288_461.54, 2);
  });

  it("S27 maximum inputs: finite and equal to the cap", () => {
    const r = run({ basicPay: 10_000_000, grossPay: 10_000_000, serviceSoFarYears: 50, yearsToStay: 50, raisePct: 50 }, G(480));
    expect(received(r)).toBeCloseTo(2_000_000, 2);
    for (const p of r.timeline) expect(Number.isFinite(p.value)).toBe(true);
  });

  it("S28 values outside the limits are rejected with a message naming the field", () => {
    const bad: InputValues[] = [{ basicPay: -1 }, { serviceSoFarYears: 51 }, { yearsToStay: 51 }, { raisePct: 51 }, { grossPay: 10_000_001 }, { basicPay: 10_000_001 }, { serviceSoFarYears: -1 }];
    for (const b of bad) {
      expect(() => gratuity.compute(b, G10)).toThrow(InputValidationError);
      expect(() => gratuity.compute(b, G10)).toThrow(new RegExp(Object.keys(b)[0]));
    }
  });

  it("S29 a blank required field is rejected, blank optional fields are valid", () => {
    for (const key of ["basicPay", "serviceSoFarYears", "yearsToStay"]) {
      expect(() => gratuity.compute({ [key]: null as unknown as number }, G10)).toThrow(new RegExp(key));
    }
    expect(() => gratuity.compute({ grossPay: null, raisePct: null }, G10)).not.toThrow();
  });

  it("S30 decimals are used as typed: ₹52,500.50 and 6.25 years is 6 completed years, ₹1,81,732.50", () => {
    expect(received(run({ basicPay: 52_500.5, serviceSoFarYears: 6.25, yearsToStay: 0 }))).toBeCloseTo(181_732.5, 2);
  });

  it("S31 tax: with gross blank the tax line is ₹0 and after-tax equals pre-tax; with gross ₹2,00,000 on basic ₹60,000 the excess over the basic-based exemption is taxed at the slab", () => {
    const ref = { source: "hand-derived: exempt = 60,000 x 15 / 26 x 10 = 3,46,153.85 of 5,76,923.08 received; taxable 2,30,769.23 x 30% = 69,230.77 (Income Tax Department, Income-tax Act 2025 section 19, serial 5)" };
    expect(ref.source).toBeTruthy();
    const plain = run({});
    expect(value(plain, "tax")).toBe(0);
    expect(plain.afterTax.cashflows[0].amount).toBeCloseTo(received(plain), 6);
    const lifted = run({ grossPay: 200_000 });
    expect(value(lifted, "tax")).toBeCloseTo(69_230.77, 2);
    expect(lifted.afterTax.cashflows[0].amount).toBeCloseTo(507_692.31, 2);
    expect(received(lifted) - lifted.afterTax.cashflows[0].amount).toBeCloseTo(value(lifted, "tax"), 6);
  });

  it("S32 return shows n/a beside an FD: nothing invested, XIRR not applicable, not highlighted; money received is still compared", () => {
    const g = run({ serviceSoFarYears: 20, yearsToStay: 0 });
    const f = fd.compute({}, G10);
    const c = compareResults([{ instanceId: "g", name: "Gratuity", result: g }, { instanceId: "f", name: "FD", result: f }], { taxImpact: true });
    for (const key of ["xirrPct", "afterTaxXirrPct"]) {
      const row = c.metrics.find((m) => m.metric.key === key)!;
      expect(row.values.find((v) => v.instanceId === "g")!.notApplicable).toBe(true);
      expect(row.winnerIds).not.toContain("g");
    }
    expect(g.summary.totalInvested).toBe(0);
    expect(c.metrics.find((m) => m.metric.key === "moneyReceived")!.values).toHaveLength(2);
  });

  it("S33 two Gratuity cards in one Workspace, then with four others (five in all): the table fills and nothing is NaN", () => {
    let ws = createWorkspace(new Date("2026-04-01"));
    ws = addInstance(addInstance(ws, "gratuity"), "gratuity");
    ws = updateInstance(ws, ws.instances[1].instanceId, { inputs: { basicPay: 90_000 } });
    const two = runWorkspace(ws);
    expect(received(two[0].result!)).not.toBe(received(two[1].result!));
    expect(two[0].instance.name).not.toBe(two[1].instance.name);
    for (const id of ["fd", "sip", "swp"]) ws = addInstance(ws, id);
    const entries = runWorkspace(ws).map((x) => ({ instanceId: x.instance.instanceId, name: x.instance.name, result: x.result! }));
    expect(entries).toHaveLength(5);
    const five = compareResults(entries);
    expect(five.metrics.every((m) => m.values.length === 5)).toBe(true);
    for (const m of five.metrics) for (const v of m.values) if (typeof v.value === "number") expect(Number.isFinite(v.value)).toBe(true);
  });

  it("S34 a shared link restores a Gratuity card including the advanced fields", () => {
    let ws = addInstance(createWorkspace(new Date("2026-04-01")), "gratuity");
    ws = updateInstance(ws, ws.instances[0].instanceId, { inputs: { fixedTerm: true, grossPay: 200_000, raisePct: 7, employer: "small" } });
    const back = parseWorkspace(serializeWorkspace(ws))!;
    expect(back.instances[0].inputs).toEqual({ fixedTerm: true, grossPay: 200_000, raisePct: 7, employer: "small" });
  });

  it("S35 the page shows the table by year and a year opens into at most 12 months with the received amount in the exit month", () => {
    const View = getCalculatorView("gratuity")!;
    render(createElement(View, { instanceName: "Gratuity", inputs: {}, globals: G10, result: run({}), peers: [], showTax: false, whatIf: () => [] }));
    const table = screen.getByRole("table", { name: "Gratuity by year" });
    expect(within(table).queryByText("Apr 2031")).toBeNull();
    fireEvent.click(within(table).getByRole("button", { name: "Months of 2031" }));
    const exit = within(table).getByText("Apr 2031").closest("tr")!;
    expect(within(exit).getAllByText("₹3,46,154").length).toBeGreaterThan(0);
    const monthRows = within(table).getAllByRole("row").filter((row) => /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) 2031/.test(row.textContent ?? ""));
    expect(monthRows.length).toBeLessThanOrEqual(12);
  });

  it("S36 a start date on the 31st or 29 February: month dates clamp to the month length and raise steps follow the start date", () => {
    const jan31 = run({ serviceSoFarYears: 5, yearsToStay: 1 / 12 }, G(120, { startDate: "2026-01-31" }));
    expect(jan31.cashflows[0].date).toBe("2026-02-28");
    const leap = run({ serviceSoFarYears: 5, yearsToStay: 1, raisePct: 10 }, G(120, { startDate: "2028-02-29" }));
    expect(leap.cashflows[0].date).toBe("2029-02-28");
    expect(value(leap, "wages")).toBeCloseTo(66_000, 6);
  });

  it("S37 beside an FD of ₹6,92,308 the FD received more, so Money received highlights the FD and the gratuity XIRR is n/a", () => {
    const g = run({ serviceSoFarYears: 20, yearsToStay: 0 });
    const f = fd.compute({ principal: 692_308, tenureYears: 10, ratePct: 7.1 }, G10);
    const c = compareResults([{ instanceId: "g", name: "Gratuity", result: g }, { instanceId: "f", name: "FD", result: f }]);
    expect(c.metrics.find((m) => m.metric.key === "moneyReceived")!.winnerIds).toEqual(["f"]);
    expect(c.metrics.find((m) => m.metric.key === "xirrPct")!.values.find((v) => v.instanceId === "g")!.notApplicable).toBe(true);
  });

  it("S38 mobile: the form is generated from the schema only (field types the shared form already styles at 16px and 44px)", () => {
    expect(gratuity.schema.every((f) => ["amount", "percent", "duration", "select", "toggle"].includes(f.type))).toBe(true);
    expect(gratuity.schema.map((f) => f.key)).toEqual(["basicPay", "serviceSoFarYears", "yearsToStay", "employer", "grossPay", "fixedTerm", "raisePct"]);
  });

  it("S39 the page says the rules and the field helps say what the numbers mean", () => {
    const View = getCalculatorView("gratuity")!;
    render(createElement(View, { instanceName: "Gratuity", inputs: {}, globals: G10, result: run({}), peers: [], showTax: false, whatIf: () => [] }));
    const body = document.body.textContent ?? "";
    for (const piece of ["5 years of service", "1 year on a fixed-term contract", "21 Nov 2025", "at least half of total pay", "₹20 lakh", "Rates as of 23 Dec 2026", "Ministry of Labour", "government employees are paid under pension rules"]) {
      expect(body).toContain(piece);
    }
    const help = (key: string): string => String(gratuity.schema.find((f) => f.key === key)!.help);
    expect(help("serviceSoFarYears")).toContain("7 years 8 months is 7.67");
    expect(help("grossPay")).toMatch(/at least half/);
    expect(help("employer")).toMatch(/Government employees are paid under pension rules/);
    expect(help("fixedTerm")).toMatch(/after 1 year of service instead of 5/);
  });

  it("S40 a mechanical combination: not covered, fixed-term, the 50% rule and a raise together give ₹1,81,500", () => {
    const r = run({ basicPay: 60_000, grossPay: 200_000, employer: "small", fixedTerm: true, raisePct: 10, serviceSoFarYears: 1, yearsToStay: 2 });
    expect(value(r, "wages")).toBeCloseTo(121_000, 6);
    expect(received(r)).toBeCloseTo(181_500, 2);
  });

  it("S41 leaving one month after the horizon: the inflow is Gratuity(H), the headline is Gratuity(E), the cap and formula are judged at E", () => {
    const inputs = { serviceSoFarYears: 5.5, yearsToStay: 121 / 12 };
    const r = run(inputs);
    expect(r.cashflows[0].month).toBe(120);
    expect(received(r)).toBeCloseTo(519_230.77, 2);
    expect(headline(inputs)).toBe("You get ₹5,53,846 gratuity when you leave.");
    expect(r.warnings.join(" ")).toMatch(/after the horizon/);
  });

  it("S42 eligible at exit but not at the horizon (to go 20, horizon 1 year): the headline gives the real gratuity, the cashflow row is 0", () => {
    const inputs = { serviceSoFarYears: 0, yearsToStay: 20 };
    const r = run(inputs, G(12));
    expect(headline(inputs, G(12))).toBe("You get ₹6,92,308 gratuity when you leave.");
    expect(r.cashflows).toHaveLength(1);
    expect(r.cashflows[0].month).toBe(12);
    expect(r.cashflows[0].amount).toBe(0);
    expect(r.cashflows[0].label).toBe("Gratuity (not eligible yet)");
    expect(r.warnings.join(" ")).toMatch(/after the horizon/);
  });

  it("S43 every field at its minimum and maximum gives finite numbers", () => {
    const mins = { basicPay: 0, serviceSoFarYears: 0, yearsToStay: 0, grossPay: 0, raisePct: 0 };
    const maxs = { basicPay: 10_000_000, serviceSoFarYears: 50, yearsToStay: 50, grossPay: 10_000_000, raisePct: 50 };
    for (const inputs of [mins, maxs]) {
      const r = run(inputs, G(480));
      for (const v of Object.values(r.summary)) if (typeof v === "number") expect(Number.isFinite(v)).toBe(true);
      for (const b of r.breakdown) if (typeof b.value === "number") expect(Number.isFinite(b.value)).toBe(true);
    }
  });

  it("S44 gross exactly twice basic + DA: wages are basic + DA (tie)", () => {
    expect(value(run({ grossPay: 120_000 }), "wages")).toBeCloseTo(60_000, 6);
  });

  it("S45 an invalid value in an Advanced field is rejected as well, collapsed or not", () => {
    expect(() => gratuity.compute({ grossPay: 20_000_000 }, G10)).toThrow(/grossPay/);
    expect(() => gratuity.compute({ raisePct: 60 }, G10)).toThrow(/raisePct/);
    expect(gratuity.schema.filter((f) => f.advanced).map((f) => f.key)).toEqual(["grossPay", "fixedTerm", "raisePct"]);
  });

  it("S46 service months come from decimals: 7.58333 is 91 months, 4.9999 is 60 (eligible), 4.9583 is 59 (not eligible)", () => {
    expect(text(run({ serviceSoFarYears: 7.58333, yearsToStay: 0 }), "service")).toBe("7 years 7 months");
    expect(received(run({ serviceSoFarYears: 4.9999, yearsToStay: 0 }))).toBeGreaterThan(0);
    expect(received(run({ serviceSoFarYears: 4.9583, yearsToStay: 0 }))).toBe(0);
    expect(received(run({ serviceSoFarYears: 5, yearsToStay: 0 }))).toBeGreaterThan(0);
  });

  it("S47 tax, not covered: basic ₹60,000, gross ₹2,00,000, 10 years: received ₹5,00,000, exempt ₹3,00,000, tax ₹60,000", () => {
    const r = run({ grossPay: 200_000, employer: "small", serviceSoFarYears: 5, yearsToStay: 5 });
    expect(received(r)).toBeCloseTo(formula(100_000, 30, 10), 2);
    expect(value(r, "tax")).toBeCloseTo(60_000, 2);
  });

  it("S48 tax with a raise: wages ₹1,61,051, received ₹9,29,140.38, exempt ₹5,57,484.23, tax ₹1,11,496.85", () => {
    const r = run({ grossPay: 200_000, raisePct: 10 });
    expect(value(r, "wages")).toBeCloseTo(161_051, 2);
    expect(received(r)).toBeCloseTo(929_140.38, 2);
    expect(value(r, "tax")).toBeCloseTo(111_496.85, 2);
  });

  it("S49 tax when the cap sits inside the exemption: received ₹20,00,000, exempt ₹20,00,000, tax 0", () => {
    const r = run({ basicPay: 300_000, grossPay: 800_000, serviceSoFarYears: 40, yearsToStay: 0 });
    expect(received(r)).toBeCloseTo(2_000_000, 2);
    expect(value(r, "formulaAmount")).toBeCloseTo(9_230_769.23, 2);
    expect(value(r, "tax")).toBe(0);
  });

  it("S50 tax when leaving after the horizon: the after-tax cashflow uses tax(H) and the breakdown line tax(E)", () => {
    const r = run({ grossPay: 200_000, serviceSoFarYears: 5, yearsToStay: 20 });
    expect(received(r)).toBeCloseTo(865_384.62, 2);
    expect(r.afterTax.cashflows[0].amount).toBeCloseTo(865_384.62 - 103_846.15, 1);
    expect(value(r, "tax")).toBeCloseTo(173_076.92, 2);
  });

  it("S51 the tax line and every pre-tax figure are the same with the tax impact view on or off; only the after-tax rows are added", () => {
    const r = run({ grossPay: 200_000 });
    const entries = [{ instanceId: "g", name: "Gratuity", result: r }];
    const off = compareResults(entries);
    const on = compareResults(entries, { taxImpact: true });
    expect(on.metrics.length).toBeGreaterThan(off.metrics.length);
    expect(off.metrics.find((m) => m.metric.key === "totalGain")!.values[0].value).toBe(on.metrics.find((m) => m.metric.key === "totalGain")!.values[0].value);
    expect(value(r, "tax")).toBeCloseTo(69_230.77, 2);
  });

  it("S52 not eligible with the formula above the cap: ₹0, no cap warning, no formula line, years counted 4, tax 0", () => {
    const inputs = { basicPay: 10_000_000, serviceSoFarYears: 2, yearsToStay: 2 };
    const r = run(inputs);
    expect(received(r)).toBe(0);
    expect(r.warnings).toHaveLength(0);
    expect(item(r, "formulaAmount")).toBeUndefined();
    expect(value(r, "yearsCounted")).toBe(4);
    expect(value(r, "tax")).toBe(0);
    expect(headline(inputs)).toBe("No gratuity if you leave then: you will have 4 years of service and need 5 years.");
  });

  it("S53 beside an FD the money-received, net gain, value at horizon and real value rows are compared; XIRR is n/a and never highlighted", () => {
    const g = run({ serviceSoFarYears: 20, yearsToStay: 0 });
    const f = fd.compute({}, G10);
    const c = compareResults([{ instanceId: "g", name: "Gratuity", result: g }, { instanceId: "f", name: "FD", result: f }]);
    for (const key of ["moneyReceived", "totalGain", "finalValue", "realValue"]) {
      const row = c.metrics.find((m) => m.metric.key === key)!;
      expect(row.values.every((v) => !v.notApplicable)).toBe(true);
    }
    expect(c.metrics.find((m) => m.metric.key === "xirrPct")!.winnerIds).toEqual([]);
  });
});

describe("Gratuity page details", () => {
  it("S35 the page shows the tax line, wages and years counted from the breakdown", () => {
    const View = getCalculatorView("gratuity")!;
    render(createElement(View, { instanceName: "Gratuity", inputs: {}, globals: G10, result: run({}), peers: [], showTax: false, whatIf: () => [] }));
    const body = document.body.textContent ?? "";
    for (const piece of ["Tax on this gratuity", "Pay counted as wages when you leave", "Years counted in the formula", "Service when you leave", "10 years"]) expect(body).toContain(piece);
  });
});
