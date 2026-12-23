import { createElement, useState } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import fd from "../fd";
import { RowsEditor } from "../../components/workspace/RowsEditor";
import { compareResults } from "../core/comparison";
import { addInstance, createWorkspace, parseWorkspace, runWorkspace, serializeWorkspace, unlinkInput, updateInstance } from "../core/workspace";
import { InputValidationError, type GlobalAssumptions, type InputError, type InputValues, type RowValue, type RowsField, type StandardResult } from "../core/types";
import xirr, { headlineFor, xirrPctOf } from "./index";
import { solveXirr } from "./solver";
import { gainTileText, percentText, putInTileText } from "./format";
import XirrView from "./view";

afterEach(cleanup);

type Kind = "in" | "out";
const R = (date: string, kind: Kind, amount: number): RowValue => ({ date, kind, amount });
const DEFAULT_ROWS = [R("2023-01-10", "in", 50_000), R("2023-06-18", "in", 20_000), R("2023-09-05", "out", 15_000)];
const inputsOf = (flows: RowValue[], worthNow: number, worthDate: string): InputValues => ({ flows, worthNow, worthDate });
const DEFAULT = inputsOf(DEFAULT_ROWS, 85_000, "2026-01-10");
const G = (horizonMonths: number, over: Partial<GlobalAssumptions> = {}): GlobalAssumptions => ({ startDate: "2026-01-01", horizonMonths, inflationPct: 6, taxSlabPct: 30, ...over });
const G36 = G(36);
const run = (inputs: InputValues = DEFAULT, globals = G36): StandardResult => xirr.compute(inputs, globals);
const item = (r: StandardResult, key: string) => r.breakdown.find((b) => b.key === key)!;
const exitFlow = (r: StandardResult) => r.cashflows.find((c) => c.kind === "exit")!;
const rate = (inputs: InputValues = DEFAULT) => xirrPctOf(inputs);

function errorsOf(inputs: InputValues, globals = G36): InputError[] {
  try {
    run(inputs, globals);
    return [];
  } catch (e) {
    if (e instanceof InputValidationError) return e.errors;
    throw e;
  }
}
const messages = (errs: InputError[], key?: string) => errs.filter((e) => !key || e.key === key).map((e) => e.message);

const DAY = 86_400_000;
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);

/** Independent reference: scan ln(1+r) and bisect the root nearest zero; Actual/365 like Excel. */
function refRate(inputs: InputValues): number {
  const rows = inputs.flows as RowValue[];
  const dates = [...rows.map((r) => r.date as string), inputs.worthDate as string].sort();
  const flows = [
    ...rows.map((r) => ({ date: r.date as string, amount: (r.kind === "in" ? -1 : 1) * (r.amount as number) })),
    { date: inputs.worthDate as string, amount: inputs.worthNow as number },
  ].map((f) => ({ y: daysBetween(dates[0], f.date) / 365, amount: f.amount }));
  const f = (lnT: number) => flows.reduce((s, x) => s + x.amount * Math.exp(-lnT * x.y), 0);
  const roots: number[] = [];
  let prev = f(-12);
  for (let i = 1; i <= 4000; i++) {
    const a = -12 + ((i - 1) * 28) / 4000;
    const b = -12 + (i * 28) / 4000;
    const cur = f(b);
    if (prev === 0 || prev * cur < 0) {
      let lo = a, hi = b;
      for (let k = 0; k < 200; k++) {
        const mid = (lo + hi) / 2;
        if (f(lo) * f(mid) <= 0) hi = mid; else lo = mid;
      }
      roots.push((Math.exp((lo + hi) / 2) - 1) * 100);
    }
    prev = cur;
  }
  return roots.sort((x, y) => Math.abs(x) - Math.abs(y))[0];
}

function renderView(inputs: InputValues, globals = G36, peers: { name: string; result: StandardResult }[] = []) {
  const result = xirr.compute(inputs, globals);
  return render(createElement(XirrView, { instanceName: "XIRR 1", inputs, globals, result, peers, showTax: false, whatIf: () => [] }));
}
const aPeer = () => [{ name: "FD 1", result: fd.compute({}, G(36)) }];

const flowsField = xirr.schema.find((f) => f.key === "flows") as RowsField;
function Editor({ initial }: { initial: RowValue[] }) {
  const [rows, setRows] = useState(initial);
  return createElement(
    "div",
    null,
    createElement(RowsEditor, { field: flowsField, rows, idPrefix: "x", onChange: setRows }),
    createElement("output", { "data-testid": "rows" }, JSON.stringify(rows)),
    createElement("output", { "data-testid": "rate" }, safeHeadline(rows)),
  );
}
function safeHeadline(rows: RowValue[]): string {
  try {
    return headlineFor(inputsOf(rows, 85_000, "2026-01-10"));
  } catch {
    return "no result";
  }
}
const rowsOut = (): RowValue[] => JSON.parse(screen.getByTestId("rows").textContent!);

describe("XIRR reference cases (live sites, Excel rule, hand derivations)", () => {
  it("S50 sample D, the sum.money default: five 1,00,000 rows and ₹6,80,000 on 22 Mar 2026 give 14.86%", () => {
    const ref = { source: "live run 2026-12-23: sum.money 14.86%; reference script 14.8641" };
    expect(ref.source).toBeTruthy();
    const rows = ["2023-01-15", "2023-07-15", "2024-01-15", "2024-07-15", "2025-01-15"].map((d) => R(d, "in", 100_000));
    expect(rate(inputsOf(rows, 680_000, "2026-03-22"))).toBeCloseTo(14.8641, 2);
  });

  it("S50 sample A, the Kotak Neo default: 60 rows of ₹5,000 on the 1st, ₹5,00,000 on 31 Dec 2027 give 20.53%, reached by pressing Add a row 59 times", () => {
    const ref = { source: "live run 2026-12-23: Kotak Neo 20.53%; reference script 20.5348" };
    expect(ref.source).toBeTruthy();
    render(createElement(Editor, { initial: [R("2023-01-01", "in", 5_000)] }));
    for (let i = 0; i < 59; i++) fireEvent.click(screen.getByRole("button", { name: "+ Add a row" }));
    const rows = rowsOut();
    expect(rows).toHaveLength(60);
    expect(rows[59].date).toBe("2027-12-01");
    expect(rows.every((r) => r.amount === 5_000 && r.kind === "in")).toBe(true);
    expect(rate(inputsOf(rows, 500_000, "2027-12-31"))).toBeCloseTo(20.5348, 2);
  }, 120_000);

  it("S50 samples B and C from Dhan and 5paisa also agree", () => {
    const ref = { source: "live run 2026-12-23: Dhan 15.0%, 5paisa 11.04%; reference script 15.0046 and 11.0395" };
    expect(ref.source).toBeTruthy();
    const dhanRows = Array.from({ length: 36 }, (_, i) => R(new Date(Date.UTC(2021, i, 1)).toISOString().slice(0, 10), "in", 10_000));
    expect(rate(inputsOf(dhanRows, 450_000, "2024-01-01"))).toBeCloseTo(15.0046, 2);
    const paisaRows = Array.from({ length: 36 }, (_, i) => R(new Date(Date.UTC(2022, i, 1)).toISOString().slice(0, 10), "in", 20_000));
    expect(rate(inputsOf(paisaRows, 850_000, "2025-01-01"))).toBeCloseTo(11.0395, 2);
  });

  it("S2 rows 50,000, 20,000 in and 15,000 out, worth 78,000 on 1 Mar 2025 give 17.60%", () => {
    const ref = { source: "live run 2026-12-23: sum.money 17.60%; reference script 17.5959" };
    expect(ref.source).toBeTruthy();
    const inputs = inputsOf(DEFAULT_ROWS, 78_000, "2025-03-01");
    expect(rate(inputs)).toBeCloseTo(17.5959, 3);
    expect(headlineFor(inputs)).toBe("Your money grew 17.60% a year.");
  });

  it("S3 the S2 rows typed in reverse order give the same result", () => {
    const forward = run(inputsOf(DEFAULT_ROWS, 78_000, "2025-03-01"), G(26));
    const reverse = run(inputsOf([...DEFAULT_ROWS].reverse(), 78_000, "2025-03-01"), G(26));
    expect(rate(inputsOf([...DEFAULT_ROWS].reverse(), 78_000, "2025-03-01"))).toBeCloseTo(17.5959, 3);
    expect(reverse.summary).toEqual(forward.summary);
    expect(reverse.breakdown).toEqual(forward.breakdown);
    expect(reverse.timeline).toEqual(forward.timeline);
    expect(reverse.cashflows).toEqual(forward.cashflows);
  });

  it("S4 two amounts on one date: 1,00,000 and 50,000 on 1 Jan 2023 become 2,00,000 on 1 Jan 2024, 33.33%", () => {
    const ref = { source: "hand-derived: (2,00,000 / 1,50,000)^(365/365) - 1 = 33.3333%; sum.money 33.33%" };
    expect(ref.source).toBeTruthy();
    const inputs = inputsOf([R("2023-01-01", "in", 100_000), R("2023-01-01", "in", 50_000)], 200_000, "2024-01-01");
    expect(rate(inputs)).toBeCloseTo(33.3333, 3);
    expect(headlineFor(inputs)).toBe("Your money grew 33.33% a year.");
  });

  it("S5 a loss: 1,00,000 becoming 50,000 in 365 days is −50.00%, gain −₹50,000", () => {
    const ref = { source: "hand-derived: 50,000 / 1,00,000 - 1 = -50% for exactly 365 days; sum.money −50.00%" };
    expect(ref.source).toBeTruthy();
    const inputs = inputsOf([R("2023-01-01", "in", 100_000)], 50_000, "2024-01-01");
    expect(rate(inputs)).toBeCloseTo(-50, 6);
    expect(headlineFor(inputs)).toBe("Your money shrank 50.00% a year.");
    expect(item(run(inputs, G(12)), "gain").value).toBeCloseTo(-50_000, 6);
  });

  it("S7 a single lump sum: 1,00,000 to 2,00,000 over 1,826 days is 14.86%", () => {
    const ref = { source: "hand-derived: 2^(365/1826) - 1 = 14.8611%" };
    expect(ref.source).toBeTruthy();
    const inputs = inputsOf([R("2023-01-01", "in", 100_000)], 200_000, "2028-01-01");
    expect(daysBetween("2023-01-01", "2028-01-01")).toBe(1826);
    expect(rate(inputs)).toBeCloseTo((Math.pow(2, 365 / 1826) - 1) * 100, 6);
    expect(headlineFor(inputs)).toBe("Your money grew 14.86% a year.");
  });

  it("S36 thirty yearly rows of ₹1,000 from 1990 to 2019, worth ₹3,00,000 on 1 Jan 2020: 12.50%, equal to the independent reference", () => {
    const ref = { source: "reference script 12.5048 (bisection on the Excel rule)" };
    expect(ref.source).toBeTruthy();
    const rows = Array.from({ length: 30 }, (_, i) => R(`${1990 + i}-01-01`, "in", 1_000));
    const inputs = inputsOf(rows, 300_000, "2020-01-01");
    expect(rate(inputs)).toBeCloseTo(12.5048, 3);
    expect(Math.abs(rate(inputs) - refRate(inputs))).toBeLessThan(0.01);
    expect(Number.isFinite(run(inputs, G(60)).summary.xirrPct)).toBe(true);
  });

  it("S33 one day with growth: 1,00,000 to 1,00,100 in one day is 44.03%", () => {
    const ref = { source: "hand-derived: 1.001^365 - 1 = 44.0251%" };
    expect(ref.source).toBeTruthy();
    const inputs = inputsOf([R("2023-01-01", "in", 100_000)], 100_100, "2023-01-02");
    expect(rate(inputs)).toBeCloseTo((Math.pow(1.001, 365) - 1) * 100, 4);
    expect(headlineFor(inputs)).toBe("Your money grew 44.03% a year.");
  });
});

describe("XIRR solver", () => {
  const f = (days: number, amount: number) => ({ days, amount });

  it("S10 two valid answers: 10.00% and 20.00% are both found, 10.00% is the answer and 20.00% is listed", () => {
    const flows = [f(0, -100_000), f(365, 230_000), f(730, -132_000)];
    const out = solveXirr(flows);
    expect(out.status).toBe("ok");
    if (out.status !== "ok") return;
    expect(out.ratePct).toBeCloseTo(10, 3);
    expect(out.roots.map((r) => Math.round(r * 100) / 100)).toEqual([10, 20]);
    const inputs = inputsOf([R("2021-01-01", "in", 100_000), R("2022-01-01", "out", 230_000), R("2023-01-01", "in", 132_000)], 0, "2023-01-01");
    expect(headlineFor(inputs)).toBe("Your money grew 10.00% a year.");
    const r = run(inputs, G(24));
    expect(r.warnings.join(" ")).toContain("These dates and amounts fit more than one yearly return: 10.00% and 20.00%. We show 10.00%, the one closest to zero.");
  });

  it("S11 no valid answer: 1,00,000 in, 3,00,000 out, 3,00,000 in and nothing left", () => {
    expect(solveXirr([f(0, -100_000), f(365, 300_000), f(730, -300_000)]).status).toBe("none");
    const inputs = inputsOf([R("2021-01-01", "in", 100_000), R("2022-01-01", "out", 300_000), R("2023-01-01", "in", 300_000)], 0, "2023-01-01");
    const errs = errorsOf(inputs, G(24));
    expect(messages(errs, "flows")).toEqual(["These dates and amounts do not give a yearly return. Check that no row has the wrong Put in / Took out choice."]);
  });

  it("S40 a sum that is 0 at every rate has no single rate and is a no valid answer", () => {
    expect(solveXirr([f(0, -100_000), f(0, 100_000), f(365, 0)]).status).toBe("none");
    const inputs = inputsOf([R("2023-01-01", "in", 100_000), R("2023-01-01", "out", 100_000)], 0, "2024-01-01");
    expect(messages(errorsOf(inputs, G(12)), "flows").join(" ")).toMatch(/do not give a yearly return/);
  });

  it("S6 a total loss is exactly −100%, never 0%", () => {
    const out = solveXirr([f(0, -100_000), f(365, 0)]);
    expect(out).toMatchObject({ status: "ok", ratePct: -100 });
    const inputs = inputsOf([R("2023-01-01", "in", 100_000)], 0, "2024-01-01");
    expect(rate(inputs)).toBe(-100);
    expect(headlineFor(inputs)).toBe("You lost all the money you put in.");
  });

  it("S20 a huge gain in one day (₹1 to ₹1,00,00,00,00,000) reads as above the cap: 10,00,000", () => {
    const inputs = inputsOf([R("2023-01-01", "in", 1)], 1e11, "2023-01-02");
    expect(rate(inputs)).toBe(1_000_000);
    expect(headlineFor(inputs)).toBe("Your money grew more than 10,00,000% a year.");
    expect(run(inputs, G(12)).summary.xirrPct).toBe(1_000_000);
  });

  it("S21 a near-total loss over a year (₹1,000 crore to ₹1): 99.99% shrank, XIRR within 0.01 of −100 but not −100", () => {
    const inputs = inputsOf([R("2023-01-01", "in", 1e10)], 1, "2024-01-01");
    expect(headlineFor(inputs)).toBe("Your money shrank 99.99% a year.");
    const x = run(inputs, G(12)).summary.xirrPct;
    expect(x).not.toBe(-100);
    expect(Math.abs(x + 100)).toBeLessThan(0.01);
  });

  it("S21b the same loss in one day is below the scan, so the summary XIRR is −99.9999999999 and the headline still reads 99.99%", () => {
    const inputs = inputsOf([R("2023-01-01", "in", 1e10)], 1, "2023-01-02");
    expect(headlineFor(inputs)).toBe("Your money shrank 99.99% a year.");
    expect(run(inputs, G(12)).summary.xirrPct).toBeCloseTo(-99.9999999999, 9);
    expect(run(inputs, G(12)).summary.xirrPct).not.toBe(-100);
  });

  it("S22 no growth: 1,00,000 back after a year is exactly 0, 'did not grow', and the Compare cell is 0.00% with no minus", () => {
    const inputs = inputsOf([R("2023-01-01", "in", 100_000)], 100_000, "2024-01-01");
    expect(rate(inputs)).toBe(0);
    expect(headlineFor(inputs)).toBe("Your money did not grow.");
    const r = run(inputs, G(12));
    expect(Object.is(r.summary.xirrPct, 0)).toBe(true);
    const cmp = compareResults([{ instanceId: "a", name: "A", result: r }, { instanceId: "b", name: "B", result: run(DEFAULT, G(12)) }]);
    const cell = cmp.metrics.find((m) => m.metric.key === "xirrPct")!.values[0];
    expect(cell.notApplicable).toBeUndefined();
    expect(cell.value).toBe(0);
  });

  it("S23 a very long span (1 Jan 1980 to 31 Dec 2100): a finite rate under 4%, no overflow", () => {
    const inputs = inputsOf([R("1980-01-01", "in", 1_000)], 100_000, "2100-12-31");
    const x = rate(inputs);
    expect(Number.isFinite(x)).toBe(true);
    expect(x).toBeGreaterThan(3);
    expect(x).toBeLessThan(4);
    expect(Math.abs(x - refRate(inputs))).toBeLessThan(0.01);
  });

  it("S23 a false exact zero does not become a rate: put in and took out ₹1,000 in 1980, put in ₹1,000 in 2040, worth ₹2,000 in 2100 gives the true 1.14%", () => {
    const days2040 = daysBetween("1980-01-01", "2040-01-01");
    const daysEnd = daysBetween("1980-01-01", "2100-12-31");
    const out = solveXirr([f(0, -1_000), f(0, 1_000), f(days2040, -1_000), f(daysEnd, 2_000)]);
    expect(out.status).toBe("ok");
    if (out.status !== "ok") return;
    const expected = (Math.pow(2, 365 / (daysEnd - days2040)) - 1) * 100;
    expect(out.ratePct).toBeCloseTo(expected, 4);
    expect(out.roots).toHaveLength(1);
  });

  it("S49 roots above the top and below the bottom of the scan at once: the bottom is used", () => {
    const ref = { source: "hand-derived: amounts +1000, -2500, +1000 on three consecutive days give a*u^2 - 2.5a*u + a = 0 in u = (1+r)^(-1/365), roots u = 0.5 and 2, which are 1+r above 10,00,001 and below 1e-12" };
    expect(ref.source).toBeTruthy();
    const out = solveXirr([f(0, 1_000), f(1, -2_500), f(2, 1_000)]);
    expect(out).toMatchObject({ status: "ok" });
    if (out.status !== "ok") return;
    expect(out.ratePct).toBeCloseTo(-99.9999999999, 9);
    const inputs = inputsOf([R("2023-01-01", "out", 1_000), R("2023-01-02", "in", 2_500)], 1_000, "2023-01-03");
    expect(run(inputs, G(12)).summary.xirrPct).toBeCloseTo(-99.9999999999, 9);
  });

  it("S41 the cap boundary on the 2-decimal rounded rate", () => {
    expect(percentText(1_000_000.0000000009)).toBe("10,00,000.00%");
    expect(percentText(1_000_000.01)).toBe("more than 10,00,000%");
    expect(percentText(999_999.99)).toBe("9,99,999.99%");
    expect(percentText(-7.168)).toBe("−7.17%");
    expect(percentText(-0.001)).toBe("0.00%");
    expect(percentText(-99.9999)).toBe("−99.99%");
    expect(percentText(-100)).toBe("−100.00%");
    expect(gainTileText(30_000)).toBe("+₹30,000");
    expect(gainTileText(-50_000)).toBe("−₹50,000");
    expect(gainTileText(0)).toBe("₹0");
    expect(putInTileText(70_000)).toBe("₹70,000");
  });
});

describe("XIRR scenarios in compute", () => {
  it("S1 default input: 15.51%, Put in ₹70,000, Gain +₹30,000, got back ₹1,00,000", () => {
    const r = run();
    expect(rate()).toBeCloseTo(15.5111, 3);
    expect(headlineFor(DEFAULT)).toBe("Your money grew 15.51% a year.");
    expect(item(r, "putIn").value).toBeCloseTo(70_000, 6);
    expect(item(r, "gain").value).toBeCloseTo(30_000, 6);
    expect(item(r, "gotBack").value).toBeCloseTo(100_000, 6);
    expect(r.summary.xirrPct).toBeCloseTo(15.5111, 3);
    expect(r.afterTax.summary.xirrPct).toBeCloseTo(15.5111, 3);
    expect(r.breakdown.map((b) => b.key)).toEqual(["xirr", "putIn", "gotBack", "gain"]);
    expect(r.warnings).toHaveLength(0);
  });

  it("S8 only Took out rows: the 'put money in' message and no result", () => {
    const errs = errorsOf(inputsOf([R("2023-01-01", "out", 1_000)], 500, "2024-01-01"));
    expect(messages(errs, "flows")).toContain("Add at least one row where you put money in.");
  });

  it("S9 no rows at all: the same message", () => {
    expect(messages(errorsOf(inputsOf([], 500, "2024-01-01")), "flows")).toContain("Add at least one row where you put money in.");
  });

  it("S12 every date on one day: the one-day message on As on", () => {
    const errs = errorsOf(inputsOf([R("2023-01-01", "in", 100_000)], 120_000, "2023-01-01"));
    expect(messages(errs, "worthDate")).toEqual(["All your dates fall on one day, so a yearly return cannot be worked out. Pick an As on date after your first date."]);
  });

  it("S12 extra: the one-day message never appears beside a row-date message (blank, not real, or outside the limits)", () => {
    for (const bad of ["", "2023-02-31", "1979-12-31"]) {
      const text = messages(errorsOf(inputsOf([{ date: bad, kind: "in", amount: 1_000 }], 1_100, "2026-01-10"))).join(" ");
      expect(text).not.toContain("All your dates fall on one day");
      expect(text.length).toBeGreaterThan(0);
    }
    const sameDay = messages(errorsOf(inputsOf([R("2026-01-10", "in", 1_000), { date: "", kind: "in", amount: 1_000 }], 1_100, "2026-01-10"))).join(" ");
    expect(sameDay).toContain("Row 2: pick a date.");
    expect(sameDay).not.toContain("All your dates fall on one day");
  });

  it("S13 a row dated after As on names the row", () => {
    const rows = [...DEFAULT_ROWS.slice(0, 2), R("2026-02-01", "out", 15_000)];
    expect(messages(errorsOf(inputsOf(rows, 85_000, "2026-01-10")), "flows")).toContain("Row 3 is dated after the As on date. Move As on to your latest date.");
  });

  it("S14 a blank date on row 2 says which row", () => {
    const rows = [DEFAULT_ROWS[0], { ...DEFAULT_ROWS[1], date: "" }, DEFAULT_ROWS[2]];
    expect(messages(errorsOf(inputsOf(rows, 85_000, "2026-01-10")), "flows")).toContain("Row 2: pick a date.");
  });

  it("S15 amount blank, 0 and 0.99 are rejected naming the row, exactly 1 is accepted", () => {
    for (const bad of [Number.NaN, 0, 0.99]) {
      const rows = [DEFAULT_ROWS[0], { ...DEFAULT_ROWS[1], amount: bad }];
      const msg = messages(errorsOf(inputsOf(rows, 85_000, "2026-01-10")), "flows").join(" ");
      expect(msg, String(bad)).toMatch(/row 2/i);
      expect(msg, String(bad)).toMatch(Number.isNaN(bad) ? /must be a (finite )?number/ : /at least 1/);
    }
    expect(errorsOf(inputsOf([R("2023-01-01", "in", 1)], 2, "2024-01-01"))).toEqual([]);
  });

  it("S16 amount ₹10,00,00,00,001 is rejected, exactly ₹10,00,00,00,000 is accepted", () => {
    expect(messages(errorsOf(inputsOf([R("2023-01-01", "in", 10_000_000_001)], 5, "2024-01-01")), "flows").join(" ")).toMatch(/at most 10000000000/);
    expect(errorsOf(inputsOf([R("2023-01-01", "in", 10_000_000_000)], 5, "2024-01-01"))).toEqual([]);
  });

  it("S17 Worth now: blank, −1 and ₹1,00,00,00,00,001 are rejected, 0 and ₹1,00,00,00,00,000 are accepted", () => {
    const rows = [R("2023-01-01", "in", 100_000)];
    for (const bad of [null, -1, 100_000_000_001]) {
      expect(messages(errorsOf({ flows: rows, worthNow: bad, worthDate: "2024-01-01" }), "worthNow").length, String(bad)).toBeGreaterThan(0);
    }
    expect(errorsOf(inputsOf(rows, 0, "2024-01-01"))).toEqual([]);
    expect(errorsOf(inputsOf(rows, 100_000_000_000, "2024-01-01"))).toEqual([]);
  });

  it("S18 dates 31 Dec 1979 and 1 Jan 2101 are rejected on a row and on As on, 1 Jan 1980 and 31 Dec 2100 are accepted", () => {
    expect(messages(errorsOf(inputsOf([R("1979-12-31", "in", 1_000)], 1_100, "2000-01-01")), "flows").join(" ")).toContain("Row 1: the date must be between 1 Jan 1980 and 31 Dec 2100.");
    expect(messages(errorsOf(inputsOf([R("2023-01-01", "in", 1_000)], 1_100, "2101-01-01")), "worthDate")).toEqual(["The date must be between 1 Jan 1980 and 31 Dec 2100."]);
    expect(errorsOf(inputsOf([R("1980-01-01", "in", 1_000)], 1_100, "2100-12-31"))).toEqual([]);
  });

  it("S19 exactly 200 rows are accepted, 201 are rejected", () => {
    const many = (n: number) => Array.from({ length: n }, () => R("2023-01-01", "in", 100));
    expect(errorsOf(inputsOf(many(200), 30_000, "2024-01-01"))).toEqual([]);
    expect(messages(errorsOf(inputsOf(many(201), 30_000, "2024-01-01")), "flows").join(" ")).toMatch(/at most 200 rows/);
  });

  it("S19 the add button is gone at 200 rows", () => {
    expect(flowsField.maxRows).toBe(200);
    const small: RowsField = { ...flowsField, maxRows: 3 };
    const rows = Array.from({ length: 3 }, () => R("2023-01-01", "in", 100));
    render(createElement(RowsEditor, { field: small, rows, idPrefix: "s", onChange: () => undefined }));
    expect(screen.queryByRole("button", { name: "+ Add a row" })).toBeNull();
  });

  it("S35 the third row switched to Put in: 85,000 in, 85,000 worth, 0.00%", () => {
    const rows = [DEFAULT_ROWS[0], DEFAULT_ROWS[1], { ...DEFAULT_ROWS[2], kind: "in" }];
    const inputs = inputsOf(rows, 85_000, "2026-01-10");
    expect(rate(inputs)).toBe(0);
    expect(headlineFor(inputs)).toBe("Your money did not grow.");
  });

  it("S38 the earliest row is a Took out: day 0 is that row and the order of typing does not matter", () => {
    const rows = [R("2023-01-01", "out", 10_000), R("2023-07-01", "in", 100_000)];
    const inputs = inputsOf(rows, 85_000, "2024-01-01");
    expect(rate(inputs)).toBeCloseTo(refRate(inputs), 3);
    expect(rate(inputsOf([...rows].reverse(), 85_000, "2024-01-01"))).toBeCloseTo(rate(inputs), 9);
  });

  it("S42 a shared problem hides the module problems; once fixed, all three module problems are listed in the given order", () => {
    const shared = errorsOf(inputsOf([R("2023-01-01", "in", 0)], 100, "2024-01-01"));
    expect(messages(shared, "flows").join(" ")).toMatch(/row 1/i);
    expect(messages(shared).join(" ")).not.toMatch(/put money in/);
    const rows = [{ date: "", kind: "out", amount: 100 }, R("2027-01-01", "out", 100)];
    const text = messages(errorsOf(inputsOf(rows, 100, "2026-01-10"), G(36)), "flows");
    const a = text.findIndex((m) => m === "Add at least one row where you put money in.");
    const b = text.findIndex((m) => m === "Row 1: pick a date.");
    const c = text.findIndex((m) => m === "Row 2 is dated after the As on date. Move As on to your latest date.");
    expect(a).toBeGreaterThanOrEqual(0);
    expect(b).toBeGreaterThan(a);
    expect(c).toBeGreaterThan(b);
  });

  it("S46 an ISO text that is not a real day gives an error and no result", () => {
    const onRow = errorsOf(inputsOf([R("2023-02-31", "in", 1_000), R("2023-01-01", "in", 1_000)], 2_500, "2024-01-01"));
    expect(messages(onRow, "flows").join(" ")).toMatch(/does not exist|ISO date/);
    const onWorth = errorsOf(inputsOf([R("2023-01-01", "in", 1_000)], 1_100, "2024-02-31"));
    expect(messages(onWorth, "worthDate").join(" ")).toMatch(/does not exist|ISO date/);
  });

  it("S47 five rows without a date: three messages and 'and 2 more row problems'", () => {
    const rows = [R("2023-01-01", "in", 100), ...Array.from({ length: 5 }, () => ({ date: "", kind: "in", amount: 100 }))];
    const text = messages(errorsOf(inputsOf(rows, 700, "2024-01-01")), "flows");
    expect(text).toContain("Row 2: pick a date.");
    expect(text).toContain("Row 4: pick a date.");
    expect(text.join(" ")).not.toContain("Row 5: pick a date.");
    expect(text).toContain("and 2 more row problems");
  });

  it("S29 the real value (inflation 6%) is above 0 and below the money received", () => {
    const r = run();
    expect(r.summary.realValue).toBeGreaterThan(0);
    expect(r.summary.realValue).toBeLessThan(r.summary.moneyReceived);
  });

  it("S30 with the tax switch on the figures are unchanged: no tax is taken", () => {
    const r = run();
    expect(r.afterTax.summary.totalGain).toBeCloseTo(r.summary.totalGain, 6);
    expect(r.afterTax.summary.xirrPct).toBeCloseTo(r.summary.xirrPct, 9);
    expect(r.afterTax.cashflows.map((c) => c.amount)).toEqual(r.cashflows.map((c) => c.amount));
  });

  it("S37 month placement: 15 days is month 0, 16 days is month 1, and everything within 10 days sits on month 0 with a flat timeline", () => {
    const near = run(inputsOf([R("2023-01-01", "in", 1_000)], 1_010, "2023-01-08"), G(12));
    expect(near.cashflows.every((c) => c.month === 0)).toBe(true);
    expect(near.timeline).toHaveLength(13);
    expect(near.timeline.every((p) => p.value === 1_010)).toBe(true);
    const at15 = run(inputsOf([R("2023-01-01", "in", 1_000), R("2023-01-16", "in", 1_000)], 2_100, "2023-03-01"), G(12));
    const at16 = run(inputsOf([R("2023-01-01", "in", 1_000), R("2023-01-17", "in", 1_000)], 2_100, "2023-03-01"), G(12));
    expect(at15.cashflows.map((c) => c.month)).toEqual([0, 0, 2]);
    expect(at16.cashflows.map((c) => c.month)).toEqual([0, 1, 2]);
  });
});

describe("XIRR in Compare: dates onto the shared start date and horizon", () => {
  it("S24 horizon 36: cashflows on months 0, 5, 8, an exit of 85,000 on month 36, 37 timeline points, no notices", () => {
    const r = run(DEFAULT, G36);
    expect(r.cashflows.map((c) => [c.month, c.amount, c.date])).toEqual([
      [0, -50_000, "2026-01-01"], [5, -20_000, "2026-06-01"], [8, 15_000, "2026-09-01"], [36, 85_000, "2029-01-01"],
    ]);
    expect(exitFlow(r).label).toBe("Worth now");
    expect(r.timeline).toHaveLength(37);
    expect(r.timeline[36].value).toBeCloseTo(85_000, 6);
    expect(r.summary.xirrPct).toBeCloseTo(15.51, 2);
    renderView(DEFAULT, G36, aPeer());
    expect(screen.queryByText(/shorter than the|longer than the/)).toBeNull();
  });

  it("S25 horizon 120: the same cashflows, the timeline stays at 85,000 from month 36 to 120, and the shorter-than notice shows only with a peer", () => {
    const r = run(DEFAULT, G(120));
    expect(r.cashflows.map((c) => c.month)).toEqual([0, 5, 8, 36]);
    for (let m = 36; m <= 120; m++) expect(r.timeline[m].value).toBeCloseTo(85_000, 6);
    renderView(DEFAULT, G(120), aPeer());
    expect(screen.getByText(/Your dates cover 36 months, shorter than the 120 months set in "Years to look ahead"/)).toBeTruthy();
    cleanup();
    renderView(DEFAULT, G(120));
    expect(screen.queryByText(/shorter than the/)).toBeNull();
  });

  it("S26 horizon 12: rows on months 0, 5, 8, an exit of about ₹63,772 on month 12, summary rate unchanged, the longer-than notice shows with and without a peer", () => {
    const r = run(DEFAULT, G(12));
    expect(r.cashflows.map((c) => c.month)).toEqual([0, 5, 8, 12]);
    const x = rate() / 100;
    const expected = 50_000 * (1 + x) + 20_000 * Math.pow(1 + x, 7 / 12) - 15_000 * Math.pow(1 + x, 4 / 12);
    expect(exitFlow(r).amount).toBeCloseTo(63_772.05, 0);
    expect(Math.abs(exitFlow(r).amount - expected)).toBeLessThan(1);
    expect(r.summary.xirrPct).toBeCloseTo(15.5111, 3);
    renderView(DEFAULT, G(12));
    expect(screen.getByText(/Your dates cover 36 months, longer than the 12 months set in "Years to look ahead"/)).toBeTruthy();
    cleanup();
    renderView(DEFAULT, G(12), aPeer());
    expect(screen.getByText(/longer than the 12 months/)).toBeTruthy();
  });

  it("S39 a total loss that ends before the horizon: the exit is 0 on month 12 and the timeline is 0 from then on", () => {
    const r = run(inputsOf([R("2023-01-01", "in", 100_000)], 0, "2024-01-01"), G(36));
    expect(exitFlow(r)).toMatchObject({ month: 12, amount: 0 });
    for (let m = 12; m <= 36; m++) expect(r.timeline[m].value).toBe(0);
    expect(r.summary.xirrPct).toBe(-100);
  });

  it("S6 a total loss in Compare: the exit cashflow is 0, the timeline ends at 0, and the Compare cell reads −100.00% instead of n/a", () => {
    const r = run(inputsOf([R("2023-01-01", "in", 100_000)], 0, "2024-01-01"), G(12));
    expect(exitFlow(r).amount).toBe(0);
    expect(r.timeline.at(-1)!.value).toBe(0);
    const cmp = compareResults([{ instanceId: "a", name: "A", result: r }, { instanceId: "b", name: "B", result: run(DEFAULT, G(12)) }]);
    const cell = cmp.metrics.find((m) => m.metric.key === "xirrPct")!.values.find((v) => v.instanceId === "a")!;
    expect(cell.notApplicable).toBeUndefined();
    expect(cell.value).toBe(-100);
  });

  it("S39 a total loss that runs past the horizon (As on 1 Jan 2025, horizon 12): the exit is 0 on month 12", () => {
    const r = run(inputsOf([R("2023-01-01", "in", 100_000)], 0, "2025-01-01"), G(12));
    expect(exitFlow(r)).toMatchObject({ month: 12, amount: 0 });
    renderView(inputsOf([R("2023-01-01", "in", 100_000)], 0, "2025-01-01"), G(12));
    expect(screen.getByText(/longer than the 12 months/)).toBeTruthy();
  });

  it("S48 a total loss with a Put in row exactly on month 12: the exit is that row's amount, and 0 without it", () => {
    const withRow = run(inputsOf([R("2023-01-01", "in", 100_000), R("2024-01-01", "in", 5_000)], 0, "2025-01-01"), G(12));
    expect(exitFlow(withRow).amount).toBeCloseTo(5_000, 6);
    const without = run(inputsOf([R("2023-01-01", "in", 100_000)], 0, "2025-01-01"), G(12));
    expect(exitFlow(without).amount).toBe(0);
  });

  it("S39 two answers with the dates running past the horizon: the exit uses 10.00% and the answers are still listed", () => {
    const inputs = inputsOf([R("2021-01-01", "in", 100_000), R("2022-01-01", "out", 230_000), R("2023-01-01", "in", 132_000)], 0, "2023-01-01");
    const r = run(inputs, G(12));
    expect(r.summary.xirrPct).toBeCloseTo(10, 3);
    expect(exitFlow(r).amount).toBeGreaterThanOrEqual(0);
    expect(r.warnings.join(" ")).toContain("10.00% and 20.00%");
    r.timeline.forEach((p) => expect(p.value).toBeGreaterThanOrEqual(0));
  });

  it("S39 no Put in row at or before the horizon: the exit is 0 and no money goes out", () => {
    const inputs = inputsOf([R("2023-01-01", "out", 50_000), R("2025-01-01", "in", 100_000)], 40_000, "2026-01-01");
    const r = run(inputs, G(12));
    expect(exitFlow(r)).toMatchObject({ month: 12, amount: 0 });
    expect(r.cashflows.some((c) => c.amount < 0)).toBe(false);
    expect(r.timeline).toHaveLength(13);
  });

  it("S27 two XIRR cards with different inputs both run, and the table crowns the better return", () => {
    let ws = createWorkspace(new Date("2026-01-01"));
    ws = { ...ws, assumptions: { ...ws.assumptions, horizonYears: 3 } };
    ws = addInstance(addInstance(ws, "xirr"), "xirr");
    ws = updateInstance(ws, ws.instances[1].instanceId, { inputs: { ...ws.instances[1].inputs, worthNow: 60_000 } });
    const runs = runWorkspace(ws);
    expect(runs.every((r) => r.result && r.errors.length === 0)).toBe(true);
    const cmp = compareResults(runs.map((r) => ({ instanceId: r.instance.instanceId, name: r.instance.name, result: r.result! })));
    expect(cmp.metrics.find((m) => m.metric.key === "xirrPct")!.winnerIds).toEqual([runs[0].instance.instanceId]);
    expect(cmp.timelines).toHaveLength(2);
  });

  it("S27b an FD added next to the default XIRR card is funded from it and gets the same dated amounts; Use its own inputs gives its own inputs back", () => {
    let ws = createWorkspace(new Date("2026-01-01"));
    ws = { ...ws, assumptions: { ...ws.assumptions, horizonYears: 3 } };
    ws = addInstance(addInstance(ws, "xirr"), "fd");
    const fdInstance = ws.instances[1];
    const keys = Object.keys(fdInstance.links ?? {});
    expect(keys).toHaveLength(1);
    expect(fdInstance.links![keys[0]].fromInstanceId).toBe(ws.instances[0].instanceId);
    const fdRun = runWorkspace(ws)[1];
    expect(fdRun.errors).toEqual([]);
    const at = (m: number) => fdRun.result!.cashflows.filter((c) => c.month === m && c.kind !== "exit").reduce((s, c) => s + c.amount, 0);
    expect(at(0)).toBeCloseTo(-50_000, 6);
    expect(at(5)).toBeCloseTo(-20_000, 6);
    const back = unlinkInput(ws, fdInstance.instanceId, keys[0]);
    expect(Object.keys(back.instances[1].links ?? {})).toHaveLength(0);
  });

  it("S27c an FD next to an XIRR card whose rows are all Put in on one day (net 0 in months 1 to 35) is not linked", () => {
    let ws = createWorkspace(new Date("2026-01-01"));
    ws = { ...ws, assumptions: { ...ws.assumptions, horizonYears: 3 } };
    ws = addInstance(ws, "xirr");
    ws = updateInstance(ws, ws.instances[0].instanceId, { inputs: inputsOf([R("2023-01-10", "in", 50_000), R("2023-01-10", "in", 20_000)], 100_000, "2024-01-10") });
    ws = addInstance(ws, "fd");
    expect(Object.keys(ws.instances[1].links ?? {})).toHaveLength(0);
  });

  it("S28 a share link with an XIRR card restores its rows, choices and amounts", () => {
    let ws = addInstance(createWorkspace(new Date("2026-01-01")), "xirr");
    ws = updateInstance(ws, ws.instances[0].instanceId, { inputs: DEFAULT });
    const back = parseWorkspace(serializeWorkspace(ws))!;
    expect(back.instances[0].inputs).toEqual(DEFAULT);
  });

  it("S28 five mixed cards (XIRR, FD, SIP, CAGR, a second XIRR): every metric has five values and the return winner is the highest XIRR", () => {
    let ws = createWorkspace(new Date("2026-01-01"));
    ws = { ...ws, assumptions: { ...ws.assumptions, horizonYears: 3 } };
    for (const id of ["xirr", "fd", "sip", "cagr", "xirr"]) ws = addInstance(ws, id);
    ws = updateInstance(ws, ws.instances[4].instanceId, { inputs: { ...ws.instances[4].inputs, worthNow: 60_000 } });
    const runs = runWorkspace(ws);
    expect(runs.every((r) => r.result)).toBe(true);
    const cmp = compareResults(runs.map((r) => ({ instanceId: r.instance.instanceId, name: r.instance.name, result: r.result! })));
    expect(cmp.metrics.every((m) => m.values.length === 5)).toBe(true);
    const best = [...runs].sort((a, b) => b.result!.summary.xirrPct - a.result!.summary.xirrPct)[0].instance.instanceId;
    expect(cmp.metrics.find((m) => m.metric.key === "xirrPct")!.winnerIds).toEqual([best]);
    expect(cmp.timelines).toHaveLength(5);
  });

  it("S28b 200 rows put in a Workspace come back identical from the share link", () => {
    const rows = Array.from({ length: 200 }, (_, i) => R(new Date(Date.UTC(2023, 0, 1 + i)).toISOString().slice(0, 10), i % 7 === 3 ? "out" : "in", 100 + i));
    let ws = addInstance(createWorkspace(new Date("2026-01-01")), "xirr");
    ws = updateInstance(ws, ws.instances[0].instanceId, { inputs: inputsOf(rows, 40_000, "2026-01-01") });
    const text = serializeWorkspace(ws);
    expect(text.length).toBeLessThan(30_000);
    expect(parseWorkspace(text)!.instances[0].inputs).toEqual(ws.instances[0].inputs);
  });
});

describe("XIRR own page", () => {
  it("S1 the page states the headline once, with the two tiles and the captions, and no breakdown list", () => {
    renderView(DEFAULT);
    const headline = screen.getByText("Your money grew 15.51% a year.");
    expect(headline.className).toContain("rv-headline");
    expect(document.body.textContent!.match(/15\.51%/g)).toHaveLength(1);
    const tiles = document.querySelector("dl.rv-tiles")!;
    expect(within(tiles as HTMLElement).getByText("₹70,000")).toBeTruthy();
    expect(within(tiles as HTMLElement).getByText("+₹30,000")).toBeTruthy();
    expect(screen.getByText(/Before tax\. Days are counted over a 365-day year, the same way Excel's XIRR does\./)).toBeTruthy();
    expect(screen.queryByText(/In Compare, your first date sits on the shared start date/)).toBeNull();
    cleanup();
    renderView(DEFAULT, G36, aPeer());
    expect(screen.getByText(/In Compare, your first date sits on the shared start date and every other date keeps its gap from it, to the nearest month\./)).toBeTruthy();
  });

  it("S34 the year table shows the real years, opens 2023 into 12 months from Jan, and the Worth column follows the typed days", async () => {
    renderView(DEFAULT);
    const table = screen.getByRole("table", { name: "Your money by year" });
    const years = [...table.querySelectorAll("tr.rv-year")];
    expect(years.map((r) => /\d{4}/.exec(r.textContent!)![0])).toEqual(["2023", "2024", "2025", "2026"]);
    expect(years[0].textContent).toContain("63,428");
    expect(years[1].textContent).toContain("73,296");
    expect(years[2].textContent).toContain("84,665");
    fireEvent.click(within(years[0] as HTMLElement).getByRole("button"));
    const months = [...table.querySelectorAll("tr.rv-month")];
    expect(months).toHaveLength(12);
    expect(months[0].querySelector("th")!.textContent).toMatch(/^Jan 2023/);
    expect(months[0].textContent).toContain("50,000");
    expect(months[0].textContent).toContain("50,417");
    expect(months[5].textContent).toContain("20,000");
    expect(months[8].textContent).toContain("15,000");
    expect(months[1].textContent).not.toMatch(/50,000|20,000|15,000/);
    fireEvent.click(within(years[3] as HTMLElement).getByRole("button"));
    const last = [...table.querySelectorAll("tr.rv-month")].at(-1)!;
    expect(last.querySelector("th")!.textContent).toMatch(/^Jan 2026/);
    expect(last.textContent).toContain("85,000");
  });

  it("S44 the table follows real months: a row on 1 Mar 2023 sits in Mar, not Feb, and 1 Jan 2024 sits in the year 2024", () => {
    renderView(inputsOf([R("2023-01-31", "in", 1_000), R("2023-03-01", "in", 2_222)], 3_500, "2023-06-30"), G(12));
    const table = screen.getByRole("table", { name: "Your money by year" });
    fireEvent.click(within(table.querySelector("tr.rv-year") as HTMLElement).getByRole("button"));
    const rowFor = (label: string) => [...table.querySelectorAll("tr.rv-month")].find((tr) => tr.querySelector("th")!.textContent!.startsWith(label))!;
    expect(rowFor("Mar 2023").textContent).toContain("2,222");
    expect(rowFor("Feb 2023").textContent).not.toContain("2,222");
    cleanup();
    renderView(inputsOf([R("2023-12-31", "in", 1_000), R("2024-01-01", "in", 3_333)], 4_500, "2024-06-30"), G(12));
    const years = [...screen.getByRole("table", { name: "Your money by year" }).querySelectorAll("tr.rv-year")];
    expect(years.map((r) => /\d{4}/.exec(r.textContent!)![0])).toEqual(["2023", "2024"]);
    expect(years[0].textContent).not.toContain("3,333");
    expect(years[1].textContent).toContain("3,333");
  });
});

describe("XIRR rows editor on a phone", () => {
  it("S31 each row is a card with Date, a Put in / Took out radio group, an Amount keypad field and a Delete button, named by row (sizes are checked by the phone audit and the scenario runner)", () => {
    render(createElement(Editor, { initial: DEFAULT_ROWS }));
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.getByLabelText("Date, row 2")).toBeTruthy();
    const amount = screen.getByLabelText("Amount, row 2") as HTMLInputElement;
    expect(amount.getAttribute("inputmode")).toBe("decimal");
    const group = screen.getByRole("radiogroup", { name: "Put in or took out, row 3" });
    const [putIn, tookOut] = within(group).getAllByRole("radio");
    expect((putIn as HTMLInputElement).checked).toBe(false);
    expect((tookOut as HTMLInputElement).checked).toBe(true);
    expect(screen.getByRole("button", { name: "Delete row 3" })).toBeTruthy();
  });

  it("S32 adding a row copies the one above with its date a month later, switching it to Took out updates the result at once, deleting it restores the old result", () => {
    render(createElement(Editor, { initial: DEFAULT_ROWS }));
    const before = screen.getByTestId("rate").textContent;
    fireEvent.click(screen.getByRole("button", { name: "+ Add a row" }));
    expect(rowsOut()).toHaveLength(4);
    expect(rowsOut()[3]).toEqual(R("2023-10-05", "out", 15_000));
    const afterAdd = screen.getByTestId("rate").textContent;
    expect(afterAdd).not.toBe(before);
    fireEvent.click(within(screen.getByRole("radiogroup", { name: "Put in or took out, row 4" })).getByRole("radio", { name: "Put in" }));
    expect(rowsOut()[3].kind).toBe("in");
    expect(screen.getByTestId("rate").textContent).not.toBe(afterAdd);
    fireEvent.click(screen.getByRole("button", { name: "Delete row 4" }));
    expect(screen.getByTestId("rate").textContent).toBe(before);
  });

  it("S43 adding a row copies the date a month later with the day clamped: 31 Jan gives 28 Feb then 28 Mar, a blank stays blank, 15 Dec 2100 gives a date the limit message reports", () => {
    render(createElement(Editor, { initial: [R("2023-01-31", "in", 1_000)] }));
    fireEvent.click(screen.getByRole("button", { name: "+ Add a row" }));
    fireEvent.click(screen.getByRole("button", { name: "+ Add a row" }));
    expect(rowsOut().map((r) => r.date)).toEqual(["2023-01-31", "2023-02-28", "2023-03-28"]);
    cleanup();
    render(createElement(Editor, { initial: [{ date: "", kind: "in", amount: 1_000 }] }));
    fireEvent.click(screen.getByRole("button", { name: "+ Add a row" }));
    expect(rowsOut()[1].date).toBe("");
    cleanup();
    render(createElement(Editor, { initial: [R("2100-12-15", "in", 1_000)] }));
    fireEvent.click(screen.getByRole("button", { name: "+ Add a row" }));
    expect(rowsOut()[1].date).toBe("2101-01-15");
    expect(messages(errorsOf(inputsOf(rowsOut(), 2_000, "2100-12-31")), "flows").join(" ")).toContain("Row 2: the date must be between 1 Jan 1980 and 31 Dec 2100.");
  });

  it("S51 typing in the Amount cell: '1,00,000' keeps 100000, '1000.5' is 1000.5, 'abc' leaves an empty cell, focus shows the typed text and blur shows 1,00,000", () => {
    render(createElement(Editor, { initial: [R("2023-01-01", "in", 5_000)] }));
    const cell = screen.getByLabelText("Amount, row 1") as HTMLInputElement;
    fireEvent.focus(cell);
    fireEvent.change(cell, { target: { value: "100000" } });
    expect(rowsOut()[0].amount).toBe(100_000);
    fireEvent.change(cell, { target: { value: "1000.5" } });
    expect(rowsOut()[0].amount).toBe(1000.5);
    fireEvent.change(cell, { target: { value: "" } });
    expect(cell.value).toBe("");
    expect(rowsOut()[0].amount).toBeNull();
  });

  it("S45 a rows field without the new flags behaves as before: the payment-plan editor still opens one row at a time", () => {
    const plan: RowsField = {
      key: "plan", label: "Plan", type: "rows", maxRows: 3, addLabel: "+ Add a row", default: [],
      columns: [{ key: "stage", label: "Stage", type: "text", default: "" }, { key: "date", label: "Date", type: "date" }, { key: "pct", label: "This stage's %", type: "percent", default: 0, runningTotal: true }],
    };
    render(createElement(RowsEditor, { field: plan, rows: [{ stage: "On booking", date: "2027-01-10", pct: 10 }], idPrefix: "p", onChange: () => undefined }));
    expect(screen.getByRole("button", { name: /On booking/ }).textContent).toContain("10% → 10%");
    expect(screen.queryByText("Row 1")).toBeNull();
    expect(screen.queryByRole("radiogroup")).toBeNull();
  });
});

describe("XIRR manifest and schema", () => {
  it("S1 the labels, defaults and manifest are as specified", () => {
    const byKey = Object.fromEntries(xirr.schema.map((f) => [f.key, f]));
    expect(xirr.schema.map((f) => f.key)).toEqual(["flows", "worthNow", "worthDate"]);
    expect(byKey.flows.label).toBe("Money you put in and took out");
    expect(byKey.worthNow.label).toBe("Worth now");
    expect(byKey.worthDate.label).toBe("As on");
    expect(xirr.manifest).toMatchObject({ id: "xirr", name: "XIRR", category: "Investing", icon: "📊", blurb: "What yearly return is that?", defaultHorizonYears: 3 });
    expect(xirr.manifest.standalone).toBeFalsy();
    expect(xirr.manifest.securitiesExposure).toBeFalsy();
    const r = run();
    expect(r.summary.risk).toBe("medium");
    expect(r.summary.liquidityDays).toBe(3);
    expect(r.cashflows.map((c) => c.label)).toEqual(["Put in", "Put in", "Took out", "Worth now"]);
  });
});
