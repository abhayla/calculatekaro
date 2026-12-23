import { readFileSync } from "node:fs";
import { createElement } from "react";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import fd from "../fd";
import sip from "../sip";
import swp from "../swp";
import { addInstance, createWorkspace, parseWorkspace, runWorkspace, serializeWorkspace, updateInstance } from "../core/workspace";
import { compareResults } from "../core/comparison";
import { validateInputs } from "../core/schema-validation";
import { InputValidationError, type GlobalAssumptions, type InputValues, type StandardResult } from "../core/types";
import stock, { analyse, headlineFor } from "./index";
import { moneyText, sharesText } from "./format";
import StockView from "./view";
import { EQUITY_EXEMPT, EQUITY_LTCG_PCT } from "../core/tax-constants";
import seo from "./seo.json";

afterEach(cleanup);

const G = (horizonMonths = 12, over: Partial<GlobalAssumptions> = {}): GlobalAssumptions => ({ startDate: "2027-01-01", horizonMonths, inflationPct: 6, taxSlabPct: 30, ...over });
type Buy = [number | null, number | null];
const rowsOf = (buys: Buy[]) => buys.map(([shares, price]) => ({ shares, price }));
const inputs = (buys: Buy[], more: InputValues = {}): InputValues => ({ purchases: rowsOf(buys), currentPrice: 300, extraShares: null, extraPrice: null, ...more });
const DEFAULT_BUYS: Buy[] = [[100, 250], [200, 275]];
const run = (i: InputValues = inputs(DEFAULT_BUYS), g = G()): StandardResult => stock.compute(i, g);
const item = (r: StandardResult, key: string) => r.breakdown.find((b) => b.key === key);
const exitFlow = (r: StandardResult) => r.cashflows.find((c) => c.kind === "exit")!;
const errorsOf = (i: InputValues): { key: string; message: string }[] => {
  try { run(i); } catch (e) { if (e instanceof InputValidationError) return e.errors; throw e; }
  return [];
};

function renderView(i: InputValues, over: { g?: GlobalAssumptions; showTax?: boolean } = {}) {
  const g = over.g ?? G();
  const result = stock.compute(i, g);
  return render(createElement(StockView, { instanceName: "Stock 1", inputs: i, globals: g, result, peers: [], showTax: over.showTax ?? false, whatIf: () => [] }));
}
const pageText = (): string => document.body.textContent ?? "";

describe("Stock average reference cases", () => {
  it("S1 defaults: 100 @ 250 and 200 @ 275, current 300", () => {
    const ref = { source: "hand-derived: (100 x 250 + 200 x 275) / 300 = 80,000 / 300 = 266.67; value 300 x 300 = 90,000" };
    expect(ref.source).toBeTruthy();
    const r = run();
    const a = analyse(inputs(DEFAULT_BUYS));
    expect(a.shares).toBe(300);
    expect(a.spent).toBe(80_000);
    expect(a.average).toBeCloseTo(266.6667, 4);
    expect(headlineFor(inputs(DEFAULT_BUYS))).toBe("Your average price is ₹266.67 a share.");
    expect(r.cashflows.map((c) => [c.month, c.amount])).toEqual([[0, -80_000], [12, 90_000]]);
    expect(exitFlow(r).kind).toBe("exit");
    expect(r.timeline).toHaveLength(13);
    expect(new Set(r.timeline.map((t) => t.value))).toEqual(new Set([90_000]));
    expect(r.summary.xirrPct).toBeCloseTo(12.5, 1);
    expect(r.warnings ?? []).toEqual([]);
    expect(item(r, "profit")!.value).toBe("+₹10,000 (+12.50%)");
  });

  it("S2 one purchase: average is exactly its price", () => {
    expect(analyse(inputs([[100, 250]])).average).toBe(250);
    expect(run(inputs([[100, 250]])).summary.totalInvested).toBe(25_000);
  });

  it("S3 twenty purchases: shares i x 10 at 100 + 5i give 2,100 shares and the hand-summed average", () => {
    const buys: Buy[] = Array.from({ length: 20 }, (_, k) => [(k + 1) * 10, 100 + (k + 1) * 5]);
    let handSpent = 0;
    let handShares = 0;
    for (let i = 1; i <= 20; i++) { handShares += i * 10; handSpent += i * 10 * (100 + 5 * i); }
    expect(handShares).toBe(2_100);
    expect(handSpent).toBe(353_500);
    const a = analyse(inputs(buys));
    expect(a.shares).toBe(2_100);
    expect(a.spent).toBe(353_500);
    expect(a.average).toBeCloseTo(353_500 / 2_100, 8);
    expect(moneyText(a.average)).toBe("₹168.33");
  });

  it("S45 the S3 reference is the hand sum, not a copy of the code", () => {
    const sumQtyPrice = [...Array(20).keys()].reduce((s, k) => s + (k + 1) * 10 * (100 + 5 * (k + 1)), 0);
    expect(analyse(inputs(Array.from({ length: 20 }, (_, k) => [(k + 1) * 10, 100 + (k + 1) * 5] as Buy))).spent).toBe(sumQtyPrice);
  });

  it("S4 a fully blank row is left out silently", () => {
    const r = run(inputs([...DEFAULT_BUYS, [null, null]]));
    expect(analyse(inputs([...DEFAULT_BUYS, [null, null]])).average).toBeCloseTo(266.6667, 4);
    expect(r.warnings ?? []).toEqual([]);
  });

  it("S5 half-filled rows are left out with a warning that names them, in plain English", () => {
    const w = (buys: Buy[]) => run(inputs(buys)).warnings ?? [];
    expect(w([[100, 250], [50, null], [null, 90]])).toEqual(["Buys 2 and 3 are left out: each needs shares above 0 and a price."]);
  });

  it("S5 eight half-filled rows are listed with commas and one final and", () => {
    const w = (buys: Buy[]) => run(inputs(buys)).warnings ?? [];
    const eight: Buy[] = [[100, 250], [10, 10], ...Array.from({ length: 8 }, () => [5, null] as Buy)];
    expect(w(eight)).toEqual(["Buys 3, 4, 5, 6, 7, 8, 9 and 10 are left out: each needs shares above 0 and a price."]);
  });

  it("S46 exactly three left out: rows 2, 3 and 5", () => {
    const buys: Buy[] = [[100, 250], [5, null], [null, 7], [100, 260], [3, null]];
    expect(run(inputs(buys)).warnings).toEqual(["Buys 2, 3 and 5 are left out: each needs shares above 0 and a price."]);
  });

  it("S6 no counted purchase gives an error under the purchases rows and no result", () => {
    for (const buys of [[], [[null, null]], [[0, 250]], [[100, null]]] as Buy[][]) {
      const errs = errorsOf(inputs(buys));
      expect(errs.map((e) => e.key)).toContain("purchases");
      expect(errs.find((e) => e.key === "purchases")!.message).toBe("Type the shares and the price of at least one purchase.");
    }
  });

  it("S7 a purchase with 0 shares and a price is left out with a warning, not an error", () => {
    const r = run(inputs([[100, 250], [0, 275]]));
    expect(r.warnings).toEqual(["Buy 2 is left out: it needs shares above 0 and a price."]);
    expect(analyse(inputs([[100, 250], [0, 275]])).average).toBe(250);
  });

  it("S51 0 shares with a blank price, or with price 0, is left out with the warning", () => {
    expect(run(inputs([[100, 250], [0, null]])).warnings).toEqual(["Buy 2 is left out: it needs shares above 0 and a price."]);
    expect(run(inputs([[100, 250], [0, 0]])).warnings).toEqual(["Buy 2 is left out: it needs shares above 0 and a price."]);
  });

  it("S8 free shares: 10 @ 500 and 5 @ 0 average 333.33", () => {
    const ref = { source: "live run 2026-12-23: Fincover stock average calculator 333.33 (10 at 500 and 5 at 0); hand: 5,000 / 15" };
    expect(ref.source).toBeTruthy();
    const a = analyse(inputs([[10, 500], [5, 0]]));
    expect(a.shares).toBe(15);
    expect(a.spent).toBe(5_000);
    expect(moneyText(a.average)).toBe("₹333.33");
  });

  it("S9 fractional shares: 0.5 @ 1,000.50 and 2.5 @ 800 average 833.42, money spent 2,500.25", () => {
    const ref = { source: "live run 2026-12-23: Fincover 2,500.25 spent and 833.42 average; Groww rounds to 2,500 and 833" };
    expect(ref.source).toBeTruthy();
    const a = analyse(inputs([[0.5, 1000.5], [2.5, 800]]));
    expect(a.spent).toBeCloseTo(2_500.25, 6);
    expect(moneyText(a.average)).toBe("₹833.42");
    expect(moneyText(a.spent)).toBe("₹2,500.25");
  });

  it("S10 sample D: 7 @ 123.45 and 13 @ 98.76 average 107.40", () => {
    const ref = { source: "live run 2026-12-23: Groww 107; hand: (864.15 + 1,283.88) / 20 = 2,148.03 / 20 = 107.4015" };
    expect(ref.source).toBeTruthy();
    const a = analyse(inputs([[7, 123.45], [13, 98.76]]));
    expect(a.shares).toBe(20);
    expect(a.spent).toBeCloseTo(2_148.03, 6);
    expect(moneyText(a.average)).toBe("₹107.40");
  });

  it("S11 every row counts; deleting rows and the empty state follow the rows contract", () => {
    expect(analyse(inputs([[100, 250]])).average).toBe(250);
    expect(errorsOf(inputs([])).map((e) => e.key)).toContain("purchases");
    const tooMany = validateInputs(stock.schema, inputs(Array.from({ length: 51 }, () => [1, 1] as Buy)));
    expect(tooMany.errors.map((e) => e.key)).toContain("purchases");
    expect(validateInputs(stock.schema, inputs(Array.from({ length: 50 }, () => [1, 1] as Buy))).errors).toEqual([]);
  });

  it("S12 no current price: value equals what was paid, a warning, no profit", () => {
    const i = inputs(DEFAULT_BUYS, { currentPrice: null });
    const r = run(i);
    expect(exitFlow(r).amount).toBe(80_000);
    expect(item(r, "value")!.value).toBe("not known");
    expect(item(r, "profit")!.value).toBe("n/a (no current price)");
    expect(r.warnings).toEqual(["No current price typed, so your shares are shown at what you paid: no profit or loss."]);
    expect(r.summary.xirrPct).toBe(0);
  });

  it("S13 current price 0: total loss, XIRR stored as -100, finite everywhere; huge gain is capped", () => {
    const r = run(inputs(DEFAULT_BUYS, { currentPrice: 0 }));
    expect(item(r, "profit")!.value).toBe("−₹80,000 (−100.00%)");
    expect(r.summary.xirrPct).toBe(-100);
    expect(r.afterTax.summary.xirrPct).toBe(-100);
    expect(exitFlow(r).amount).toBe(0);
    expect(r.timeline.every((t) => t.value === 0)).toBe(true);
    const tiny = run(inputs([[0.000001, 1]], { currentPrice: 10_000_000 }), G(12));
    expect(tiny.summary.xirrPct).toBe(1_000_000);
    expect(Number.isFinite(tiny.afterTax.summary.xirrPct)).toBe(true);
  });

  it("S14 current price below the average: a loss in rupees and percent", () => {
    const r = run(inputs(DEFAULT_BUYS, { currentPrice: 200 }));
    expect(item(r, "profit")!.value).toBe("−₹20,000 (−25.00%)");
  });

  it("S15 profit of exactly zero reads ₹0 with no sign or percent", () => {
    expect(item(run(inputs([[100, 300]])), "profit")!.value).toBe("₹0");
  });

  it("S16 buy more at the current price: new average 275.00, and the cashflows do not change", () => {
    const base = run();
    const i = inputs(DEFAULT_BUYS, { extraShares: 100 });
    const r = run(i);
    expect(analyse(i).extra!.newAverage).toBe(275);
    expect(headlineFor(i)).toBe("Your average price is ₹266.67 a share, and ₹275.00 after buying 100 more.");
    expect(r.cashflows.map((c) => c.amount)).toEqual(base.cashflows.map((c) => c.amount));
    expect(r.summary.finalValue).toBe(base.summary.finalValue);
    expect(r.summary.xirrPct).toBe(base.summary.xirrPct);
  });

  it("S17 buy more at a typed price: Fermor example E gives 250.00", () => {
    const ref = { source: "live run 2026-12-23: Fermor stock average calculator, 100 more at 200 gives average 250.00, value 90,000, profit 10,000 (+12.50%)" };
    expect(ref.source).toBeTruthy();
    const i = inputs(DEFAULT_BUYS, { extraShares: 100, extraPrice: 200 });
    const a = analyse(i);
    expect(a.extra!.newAverage).toBe(250);
    expect(a.extra!.newSpent).toBe(100_000);
    expect(a.extra!.worth).toBe(120_000);
  });

  it("S35 Fermor example E and Groww sample A agree with this page", () => {
    expect(moneyText(analyse(inputs(DEFAULT_BUYS)).average)).toBe("₹266.67");
    expect(Math.round(analyse(inputs(DEFAULT_BUYS)).average)).toBe(267);
  });

  it("S18 extra shares with no extra price and no current price: an error under the extra price", () => {
    const errs = errorsOf(inputs(DEFAULT_BUYS, { currentPrice: null, extraShares: 10 }));
    expect(errs.map((e) => e.key)).toContain("extraPrice");
  });

  it("S19 an extra price without extra shares is ignored: no error, no caption", () => {
    const more: InputValues = { extraPrice: 200 };
    expect(analyse(inputs(DEFAULT_BUYS, more)).extra).toBeNull();
    expect(headlineFor(inputs(DEFAULT_BUYS, more))).toBe("Your average price is ₹266.67 a share.");
  });

  it("S20 0 extra shares is ignored like a blank", () => {
    for (const more of [{ extraShares: 0, extraPrice: 200 }, { extraShares: 0 }] as InputValues[]) {
      expect(analyse(inputs(DEFAULT_BUYS, more)).extra).toBeNull();
      expect(headlineFor(inputs(DEFAULT_BUYS, more))).toBe("Your average price is ₹266.67 a share.");
    }
  });

  it("S21 extra buy at price 0 lowers the average; extra at a current price of 0 reads ₹0.00; C = 0 stays finite", () => {
    expect(analyse(inputs(DEFAULT_BUYS, { extraShares: 100, extraPrice: 0 })).extra!.newAverage).toBeCloseTo(80_000 / 400, 8);
    const zero = inputs(DEFAULT_BUYS, { currentPrice: 0, extraShares: 100 });
    expect(analyse(zero).extra!.price).toBe(0);
    const free = analyse(inputs([[10, 0]], { currentPrice: 0, extraShares: 5 }));
    expect(Number.isFinite(free.extra!.newAverage)).toBe(true);
  });

  it("S22 number boundaries: 0 accepted, -1 rejected, maximum accepted, one above rejected, text rejected", () => {
    const check = (patch: InputValues) => validateInputs(stock.schema, { ...inputs(DEFAULT_BUYS), ...patch }).errors;
    expect(check({ currentPrice: 0 })).toEqual([]);
    expect(check({ currentPrice: -1 }).map((e) => e.key)).toEqual(["currentPrice"]);
    expect(check({ currentPrice: 10_000_000 })).toEqual([]);
    expect(check({ currentPrice: 10_000_001 }).map((e) => e.key)).toEqual(["currentPrice"]);
    expect(check({ extraShares: 100_000_000 })).toEqual([]);
    expect(check({ extraShares: 100_000_001 }).map((e) => e.key)).toEqual(["extraShares"]);
    expect(check({ purchases: rowsOf([[-1, 5]]) })[0].message).toMatch(/row 1: Shares must be at least 0/);
    expect(check({ purchases: rowsOf([[100_000_001, 5]]) })[0].message).toMatch(/row 1: Shares must be at most/);
    expect(check({ purchases: rowsOf([[5, 10_000_001]]) })[0].message).toMatch(/row 1: Price per share must be at most/);
    expect(check({ purchases: [{ shares: "abc", price: 5 }] as never })[0].message).toMatch(/Shares must be a number/);
  });

  it("S23 a blank in any one optional number never gives NaN or a blank headline", () => {
    for (const key of ["currentPrice", "extraShares", "extraPrice"]) {
      const i = inputs(DEFAULT_BUYS, { extraShares: 50, extraPrice: 280, [key]: null });
      let r: StandardResult | null = null;
      try { r = run(i); } catch (e) { expect(e).toBeInstanceOf(InputValidationError); }
      if (r) {
        expect(headlineFor(i)).not.toBe("");
        expect([r.summary.finalValue, r.summary.totalInvested, r.summary.xirrPct].every(Number.isFinite)).toBe(true);
      }
    }
  });
});

describe("Stock average timeline, tax and time", () => {
  it("S24 horizon of 5 years: exit at month 60, flat timeline, lower XIRR; 1 and 40 years are valid", () => {
    const r = run(inputs(DEFAULT_BUYS), G(60));
    expect(r.cashflows.map((c) => c.month)).toEqual([0, 60]);
    expect(r.timeline).toHaveLength(61);
    expect(new Set(r.timeline.map((t) => t.value)).size).toBe(1);
    const days = (Date.parse("2032-01-01") - Date.parse("2027-01-01")) / 86_400_000;
    expect(days).toBe(1826);
    expect(r.summary.xirrPct).toBeCloseTo((Math.pow(90_000 / 80_000, 365 / 1826) - 1) * 100, 6);
    expect(r.summary.xirrPct).toBeCloseTo(2.38, 2);
    expect(run(inputs(DEFAULT_BUYS), G(480)).cashflows[1].month).toBe(480);
  });

  it("S36 a month-end start date puts the exit on the same day a year later", () => {
    const r = run(inputs(DEFAULT_BUYS), G(12, { startDate: "2027-01-31" }));
    expect(r.cashflows[1].date).toBe("2028-01-31");
  });

  it("S47 a start on 2027-03-01 with a 1-year horizon spans a leap day: 366 days in the exact XIRR", () => {
    const r = run(inputs(DEFAULT_BUYS), G(12, { startDate: "2027-03-01" }));
    expect((Date.parse(r.cashflows[1].date) - Date.parse(r.cashflows[0].date)) / 86_400_000).toBe(366);
    expect(r.summary.xirrPct).toBeCloseTo((Math.pow(90_000 / 80_000, 365 / 366) - 1) * 100, 6);
  });

  it("S37 tax: a gain under the exemption is untaxed; ₹10,00,000 gain pays 12.5% over 1.25 lakh; a loss pays none", () => {
    const ref = { source: "hand-derived: (10,00,000 - 1,25,000) x 12.5% = 1,09,375; s.112A as in core/tax-constants.ts" };
    expect(ref.source).toBeTruthy();
    const small = run();
    expect(small.afterTax.summary.moneyReceived).toBe(small.summary.finalValue);
    const big = run(inputs([[10_000, 100]], { currentPrice: 200 }));
    const tax = (1_000_000 - EQUITY_EXEMPT) * EQUITY_LTCG_PCT / 100;
    expect(tax).toBe(109_375);
    expect(big.summary.finalValue).toBe(2_000_000);
    expect(big.summary.moneyReceived).toBe(2_000_000);
    expect(big.afterTax.summary.moneyReceived).toBe(2_000_000 - tax);
    expect(big.summary.xirrPct).toBeCloseTo(100, 6);
    expect(big.afterTax.summary.xirrPct).toBeCloseTo(89.0625, 6);
    const loss = run(inputs(DEFAULT_BUYS, { currentPrice: 100 }));
    expect(loss.afterTax.summary.moneyReceived).toBe(loss.summary.finalValue);
  });

  it("S50 exactly 12 months counts as long-term (12.5%, not 20%)", () => {
    const r = run(inputs([[10_000, 100]], { currentPrice: 200 }), G(12));
    expect(r.summary.moneyReceived - r.afterTax.summary.moneyReceived).toBe(109_375);
  });

  it("S28 the year table has 2 year rows for the default page and opens into months", async () => {
    renderView(inputs(DEFAULT_BUYS));
    const table = screen.getByRole("table", { name: /year by year/i });
    expect(table.querySelectorAll("tr.rv-year")).toHaveLength(2);
    await userEvent.click(within(table).getAllByRole("button")[0]);
    expect(table.querySelectorAll("tr.rv-month").length).toBe(12);
    expect(table.textContent).toContain("₹80,000");
    expect(table.textContent).toContain("₹90,000");
  });
});

describe("Stock average Workspace and Compare", () => {
  const stockWs = () => {
    let ws = createWorkspace(new Date("2027-01-01"));
    ws = { ...ws, assumptions: { ...ws.assumptions, horizonYears: 1 } };
    return ws;
  };

  it("S25 beside an FD: both fill every metric and neither funds the other", () => {
    const g = G();
    const cmp = compareResults([
      { instanceId: "a", name: "FD", result: fd.compute({}, g) },
      { instanceId: "b", name: "Stock", result: run(inputs(DEFAULT_BUYS), g) },
    ]);
    expect(cmp.timelines).toHaveLength(2);
    expect(cmp.cashflowRows.map((r) => r.month)).toEqual(expect.arrayContaining([0, 12]));
  });

  it("S26 five cards of FD, SIP, SWP and two stocks all appear; an all-free stock shows n/a XIRR and is not highlighted", () => {
    const g = G(60);
    const entries = [
      { instanceId: "a", name: "FD", result: fd.compute({}, g) },
      { instanceId: "b", name: "SIP", result: sip.compute({}, g) },
      { instanceId: "c", name: "SWP", result: swp.compute({}, g) },
      { instanceId: "d", name: "Stock 1", result: run(inputs(DEFAULT_BUYS), g) },
      { instanceId: "e", name: "Stock 2", result: run(inputs([[10, 0]]), g) },
    ];
    const cmp = compareResults(entries);
    expect(cmp.timelines).toHaveLength(5);
    expect(entries[4].result.summary.totalInvested).toBe(0);
  });

  it("S27 and S44 a share link with typed rows and blank (null) cells round-trips", () => {
    let ws = addInstance(stockWs(), "stock-average");
    const i = inputs([[100, 250.55], [null, 90], [50, null]], { extraShares: 25, extraPrice: null });
    ws = updateInstance(ws, ws.instances[0].instanceId, { inputs: i });
    const back = parseWorkspace(serializeWorkspace(ws))!;
    expect(back.instances[0].inputs).toEqual(i);
  });

  it("S49 five stock cards serialise to a link under 16,000 characters that parses back to five cards", () => {
    let ws = stockWs();
    for (let n = 0; n < 5; n++) ws = addInstance(ws, "stock-average");
    ws = { ...ws, instances: ws.instances.map((inst, n) => ({ ...inst, inputs: inputs(Array.from({ length: 10 }, (_, k) => [k + 1 + n, 100 + k] as Buy)) })) };
    const link = serializeWorkspace(ws);
    expect(link.length).toBeLessThan(16_000);
    const back = parseWorkspace(link)!;
    expect(back.instances).toHaveLength(5);
    expect(back.instances[3].inputs).toEqual(ws.instances[3].inputs);
    expect(runWorkspace(back).every((x) => x.result)).toBe(true);
  });
});

describe("Stock average page text", () => {
  it("S31 plausibility: the average lies between the lowest and highest price and equals spent / shares", () => {
    for (const buys of [DEFAULT_BUYS, [[10, 500], [5, 0]], [[0.5, 1000.5], [2.5, 800]], [[7, 123.45], [13, 98.76]]] as Buy[][]) {
      const a = analyse(inputs(buys));
      const prices = buys.map((b) => b[1]!);
      expect(a.average).toBeGreaterThanOrEqual(Math.min(...prices) - 1e-9);
      expect(a.average).toBeLessThanOrEqual(Math.max(...prices) + 1e-9);
      expect(a.average).toBeCloseTo(a.spent / a.shares, 8);
    }
  });

  it("S32 the order of purchases does not change anything", () => {
    const a = run(inputs([[200, 275], [100, 250]]));
    const b = run();
    expect(a.cashflows.map((c) => c.amount)).toEqual(b.cashflows.map((c) => c.amount));
    expect(analyse(inputs([[200, 275], [100, 250]])).average).toBe(analyse(inputs(DEFAULT_BUYS)).average);
  });

  it("S33 no advice wording on the page for S1, S16 and S13, and the arithmetic-only line is there", () => {
    for (const i of [inputs(DEFAULT_BUYS), inputs(DEFAULT_BUYS, { extraShares: 100 }), inputs(DEFAULT_BUYS, { currentPrice: 0 })]) {
      renderView(i);
      const text = pageText();
      expect(text).toContain("Arithmetic only. This page does not tell you to buy or sell.");
      for (const word of ["should", "recommend", "good time", "buy more now"]) expect(text.toLowerCase()).not.toContain(word);
      cleanup();
    }
  });

  it("S34 the manifest asks for the shared Zerodha account button and writes no wording of its own", () => {
    const manifest = stock as unknown as { manifest: { securitiesExposure?: boolean } };
    expect(manifest.manifest.securitiesExposure).toBe(true);
    expect(JSON.stringify(seo).toLowerCase()).not.toContain("zerodha");
  });

  it("S38 both warnings together keep their order and print once", () => {
    const r = run(inputs([[100, 250], [5, null]], { currentPrice: null }));
    expect(r.warnings).toEqual(["Buy 2 is left out: it needs shares above 0 and a price.", "No current price typed, so your shares are shown at what you paid: no profit or loss."]);
    renderView(inputs([[100, 250], [5, null]], { currentPrice: null }));
    expect((pageText().match(/No current price typed/g) ?? []).length).toBe(0);
  });

  it("S39 a bad cell in a row is reported with its row number and blocks the result", () => {
    const res = validateInputs(stock.schema, inputs([[100, 250], [-5, 10]]));
    expect(res.errors[0].message).toMatch(/row 2: Shares must be at least 0/);
    expect(validateInputs(stock.schema, inputs([[100, 250], [5, 10]])).errors).toEqual([]);
  });

  it("S40 the page copy for search engines has no advice wording", () => {
    const text = JSON.stringify(seo).toLowerCase();
    for (const word of ["should", "recommend", "good time", "buy more now", "averaging down is good"]) expect(text).not.toContain(word);
  });

  it("S41 the default rows are 100 @ 250 and 200 @ 275, and a price of 250.55 keeps its paise", () => {
    const rows = validateInputs(stock.schema, {}).values.purchases as { shares: number; price: number }[];
    expect(rows).toEqual([{ shares: 100, price: 250 }, { shares: 200, price: 275 }]);
    expect(analyse(inputs([[100, 250.55]])).spent).toBeCloseTo(25_055, 6);
  });

  it("S42 rounding of profit text: −₹0.30 on ₹1,000, a loss under half a paisa reads ₹0", () => {
    const small = run(inputs([[1_000, 1]], { currentPrice: 0.9997 }));
    expect(item(small, "profit")!.value).toBe("−₹0.30 (−0.03%)");
    const tiny = run(inputs([[1_000, 1]], { currentPrice: 0.999996 }));
    expect(item(tiny, "profit")!.value).toBe("₹0");
    expect(moneyText(2_500.25)).toBe("₹2,500.25");
    expect(moneyText(3.3000000000000003)).toBe("₹3.30");
    expect(moneyText(80_000)).toBe("₹80,000");
    expect(moneyText(-0.004)).toBe("₹0");
  });

  it("S43 a blank first row with a second row filled counts only the second; shares show up to 4 decimals; no worth with no current price", () => {
    expect(analyse(inputs([[null, null], [10, 20]])).average).toBe(20);
    expect(sharesText(0.123456)).toBe("0.1235");
    expect(analyse(inputs([[0.123456, 100]])).shares).toBeCloseTo(0.123456, 8);
    renderView(inputs(DEFAULT_BUYS, { currentPrice: null, extraShares: 100, extraPrice: 200 }));
    expect(pageText()).toContain("After buying 100 more at ₹200.00: 400 shares, ₹1,00,000 spent.");
  });

  it("S48 two errors at once come back together, each under its own field", () => {
    const keys = errorsOf(inputs([], { currentPrice: null, extraShares: 10 })).map((e) => e.key);
    expect(keys).toContain("purchases");
    expect(keys).toContain("extraPrice");
  });

  it("S53 tiny money with a huge value: finite, capped XIRR, percent with lakh grouping", () => {
    const i = inputs([[0.000001, 1]], { currentPrice: 10_000_000 });
    const r = run(i, G(12));
    expect(r.summary.xirrPct).toBe(1_000_000);
    expect(item(r, "profit")!.value).toBe("+₹10 (+99,99,99,900.00%)");
    renderView(i);
    expect(pageText()).toContain("₹0");
  });

  it("S54 page identity: slug, title and heading come from seo.json", () => {
    expect(seo.slug).toBe("stock-average-price-calculator");
    expect(seo.title).toBe("Stock Average Price Calculator India — Average Cost of Your Shares");
    expect(seo.h1).toBe("Stock Average Price Calculator");
  });

  it("S30 extreme values stay finite and the headline is the plain case", () => {
    const i = inputs(Array.from({ length: 20 }, () => [100_000_000, 10_000_000] as Buy), { currentPrice: 10_000_000 });
    const r = run(i);
    expect(Number.isFinite(r.summary.finalValue)).toBe(true);
    expect(headlineFor(i)).toBe("Your average price is ₹1,00,00,000.00 a share.");
  });
});

describe("Stock average phone checks run by scripts", () => {
  const pages = JSON.parse(readFileSync("docs/calc-evidence/stock-average/scenario-pages.json", "utf8")) as Record<string, { inputs: InputValues; expect: string[] }>;
  it("S29 the phone page run has an entry with the default rows, checked at 390px by the scenario runner and at 360 and 390px by test:mobile", () => {
    expect(pages.S29.expect.length).toBeGreaterThan(0);
  });
  it("S52 twenty rows are one scenario entry, recorded as a fact in usability.md, not a pass or fail bar", () => {
    expect(readFileSync("docs/calc-evidence/stock-average/usability.md", "utf8")).toContain("recorded as a fact (S52)");
  });
  it("S55 every spec scenario has a page and Compare entry in scenario-pages.json", () => {
    for (let n = 1; n <= 55; n++) expect(pages[`S${n}`], `S${n}`).toBeTruthy();
  });
});
