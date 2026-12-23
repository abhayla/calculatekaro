import { createElement } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import fd from "../fd";
import { compareResults } from "../core/comparison";
import { addInstance, createWorkspace, parseWorkspace, runWorkspace, serializeWorkspace, updateInstance } from "../core/workspace";
import { InputValidationError, type GlobalAssumptions, type InputValues, type StandardResult } from "../core/types";
import { getCalculatorView } from "../core/views";
import eighthPay, { captionFor, figuresFor, headlineFor } from "./index";

const G = (horizonMonths: number, over: Partial<GlobalAssumptions> = {}): GlobalAssumptions => ({ startDate: "2026-12-01", horizonMonths, inflationPct: 6, taxSlabPct: 30, ...over });
const G10 = G(120);
const run = (inputs: InputValues = {}, globals = G10): StandardResult => eighthPay.compute(inputs, globals);
const rowsOf = (r: StandardResult, label: string) => r.cashflows.filter((c) => c.label === label);
const item = (r: StandardResult, key: string) => r.breakdown.find((b) => b.key === key)!.value;

const WARN_BELOW = "This fitment factor gives less than your pay now (basic plus DA), so no rise is shown.";
const WARN_AFTER = "The new pay starts after this period, so no extra pay is counted in it.";
const WARN_LONG = "That is more than 10 years of arrears; check the two dates.";

afterEach(() => vi.useRealTimers());

function renderView(inputs: InputValues = {}, globals = G10) {
  const View = getCalculatorView("eighth-pay")!;
  return render(createElement(View, { instanceName: "8th Pay", inputs, globals, result: run(inputs, globals), peers: [], showTax: false, whatIf: () => [] }));
}

describe("8th Pay reference cases", () => {
  it("S1 default inputs: pay now 57,702, new pay 64,782, extra 7,080 a month (12.27%), 24 months of arrears 1,69,920", () => {
    const ref = { source: "hand-derived: 35,400 × (1 + 63%) = 57,702; 35,400 × 1.83 = 64,782; 24 months from Jan 2026 to Dec 2027" };
    expect(ref.source).toBeTruthy();
    const f = figuresFor({});
    expect(f.payNow).toBeCloseTo(57_702, 2);
    expect(f.newPay).toBeCloseTo(64_782, 2);
    expect(f.extra).toBeCloseTo(7_080, 2);
    expect(f.risePct).toBeCloseTo(12.27, 2);
    expect(f.arrearsMonths).toBe(24);
    expect(f.arrears).toBeCloseTo(169_920, 2);
    expect(headlineFor({})).toBe("You could get about ₹7,080 (12.3%) more every month, plus about ₹1,69,920 arrears.");
    expect(run().warnings).toHaveLength(0);
  });

  it("S2 hand-derived: ₹50,000, factor 2.0, DA 50%, 12 months of arrears gives extra 25,000 and arrears 3,00,000", () => {
    const ref = { source: "hand-derived: pay now 50,000 × 1.5 = 75,000, new pay 1,00,000, extra 25,000 × 12 months" };
    expect(ref.source).toBeTruthy();
    const inputs = { currentBasic: 50_000, fitment: 2, daNow: 50, appliesFrom: "2026-01-01", paidFrom: "2027-01-01" };
    const f = figuresFor(inputs);
    expect(f.payNow).toBeCloseTo(75_000, 2);
    expect(f.extra).toBeCloseTo(25_000, 2);
    expect(f.arrearsMonths).toBe(12);
    expect(f.arrears).toBeCloseTo(300_000, 2);
  });

  it("S3 Testbook example: ₹35,400 at 1.83 gives a new basic of ₹64,782", () => {
    const ref = { source: "https://testbook.com/news/8th-pay-commission-calculator/ example 1, read 2026-12-23: 35,400 × 1.83 = 64,782" };
    expect(ref.source).toBeTruthy();
    expect(figuresFor({ currentBasic: 35_400, fitment: 1.83 }).newPay).toBeCloseTo(64_782, 2);
    expect(item(run({ currentBasic: 35_400, fitment: 1.83 }), "newBasic")).toBeCloseTo(64_782, 2);
  });

  it("S4 Ganak example: ₹35,400, DA 60%, factor 1.92 gives a new basic of ₹67,968 and an extra of ₹11,328 a month", () => {
    const ref = { source: "https://ganak.net/tax/8th-pay-commission-calculator/ live run 2026-12-23: 35,400, DA 60%, 1.92 gives new basic 67,968; ours: pay now 56,640" };
    expect(ref.source).toBeTruthy();
    const f = figuresFor({ currentBasic: 35_400, fitment: 1.92, daNow: 60 });
    expect(f.newPay).toBeCloseTo(67_968, 2);
    expect(f.payNow).toBeCloseTo(56_640, 2);
    expect(f.extra).toBeCloseTo(11_328, 2);
    expect(figuresFor({ currentBasic: 35_400, fitment: 2.57, daNow: 60 }).newPay).toBeCloseTo(90_978, 2);
    expect(figuresFor({ currentBasic: 35_400, fitment: 3.833, daNow: 60 }).newPay).toBeCloseTo(135_688.2, 1);
  });

  it("S5 Desi Salary examples: ₹30,000 at 2.28 gives ₹68,400 and ₹56,100 at 2.28 gives ₹1,27,908", () => {
    const ref = { source: "https://desisalary.com/tools/8th-pay-fitment-calculator/ live run 2026-12-23: new basic 68,400 and 1,27,908" };
    expect(ref.source).toBeTruthy();
    expect(figuresFor({ currentBasic: 30_000, fitment: 2.28 }).newPay).toBeCloseTo(68_400, 2);
    expect(figuresFor({ currentBasic: 56_100, fitment: 2.28 }).newPay).toBeCloseTo(127_908, 2);
  });

  it("S6 Testbook example: ₹18,000 at 1.83 gives ₹32,940", () => {
    const ref = { source: "https://testbook.com/news/8th-pay-commission-calculator/ example 2, read 2026-12-23: 18,000 × 1.83 = 32,940" };
    expect(ref.source).toBeTruthy();
    expect(figuresFor({ currentBasic: 18_000, fitment: 1.83 }).newPay).toBeCloseTo(32_940, 2);
  });

  it("S7 DA 0%: extra equals basic × (factor − 1)", () => {
    const f = figuresFor({ currentBasic: 40_000, fitment: 1.5, daNow: 0 });
    expect(f.extra).toBeCloseTo(20_000, 2);
  });

  it("S8 factor exactly 1 + DA/100: extra 0, headline says the pay would not rise, no warning, one zero row", () => {
    const r = run({ fitment: 1.63 });
    expect(headlineFor({ fitment: 1.63 })).toBe("At this fitment factor your pay would not rise.");
    expect(r.warnings).toHaveLength(0);
    expect(r.cashflows).toHaveLength(1);
    expect(r.cashflows[0]).toMatchObject({ amount: 0, label: "No extra pay", month: 0 });
  });

  it("S9 factor below break-even (1.2 with DA 63%): extra 0, the warning is shown, no arrears", () => {
    const r = run({ fitment: 1.2 });
    expect(figuresFor({ fitment: 1.2 }).extra).toBe(0);
    expect(r.warnings).toEqual([WARN_BELOW]);
    expect(item(r, "arrears")).toBe(0);
    expect(r.cashflows).toHaveLength(1);
  });

  it("S10 factor at the minimum 1 with DA 0 gives extra 0; factor 5 gives a finite extra", () => {
    expect(figuresFor({ fitment: 1, daNow: 0 }).extra).toBe(0);
    const r = run({ fitment: 5 });
    expect(figuresFor({ fitment: 5 }).extra).toBeCloseTo(35_400 * 5 - 57_702, 2);
    expect(Number.isFinite(r.summary.moneyReceived)).toBe(true);
  });

  it("S11 basic 0: every result 0, headline asks for the basic pay, tiles, not-included caption and table are hidden", () => {
    const r = run({ currentBasic: 0 });
    expect(r.summary.moneyReceived).toBe(0);
    expect(r.cashflows).toEqual([expect.objectContaining({ amount: 0, month: 0, label: "No extra pay" })]);
    expect(headlineFor({ currentBasic: 0 })).toBe("Enter your basic pay");
    renderView({ currentBasic: 0 });
    expect(screen.getByText("Enter your basic pay")).toBeTruthy();
    expect(screen.queryByText("New basic pay")).toBeNull();
    expect(screen.queryByText(/Not included/)).toBeNull();
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getByText(/Estimate only/)).toBeTruthy();
  });

  it("S12 basic at the maximum ₹10,00,000 with factor 5 gives finite numbers", () => {
    const r = run({ currentBasic: 1_000_000, fitment: 5 });
    expect(Number.isFinite(r.summary.moneyReceived)).toBe(true);
    expect(r.summary.moneyReceived).toBeGreaterThan(0);
    for (const p of r.timeline) expect(Number.isFinite(p.value)).toBe(true);
  });

  it("S13 a blank basic, factor, DA or date is rejected with a message naming the field", () => {
    for (const key of ["currentBasic", "fitment", "daNow"]) {
      const bad: InputValues = { [key]: null as unknown as number };
      expect(() => eighthPay.compute(bad, G10)).toThrow(InputValidationError);
      expect(() => eighthPay.compute(bad, G10)).toThrow(new RegExp(key));
    }
    for (const key of ["paidFrom", "appliesFrom"]) {
      expect(() => eighthPay.compute({ [key]: "" }, G10)).toThrow(new RegExp(key));
    }
  });

  it("S14 values outside Min or Max are rejected: basic −1 and 10,00,001, factor 0.99 and 5.01, DA −0.01 and 200.01", () => {
    const bad: InputValues[] = [{ currentBasic: -1 }, { currentBasic: 1_000_001 }, { fitment: 0.99 }, { fitment: 5.01 }, { daNow: -0.01 }, { daNow: 200.01 }];
    for (const inputs of bad) expect(() => eighthPay.compute(inputs, G10)).toThrow(InputValidationError);
    expect(() => eighthPay.compute({ currentBasic: 0, fitment: 1, daNow: 0 }, G10)).not.toThrow();
    expect(() => eighthPay.compute({ currentBasic: 1_000_000, fitment: 5, daNow: 200 }, G10)).not.toThrow();
  });

  it("S15 payment month equals the applies-from month: arrears 0, extra paid from the payment month, headline without arrears", () => {
    const inputs = { appliesFrom: "2028-01-01", paidFrom: "2028-01-01" };
    expect(figuresFor(inputs).arrearsMonths).toBe(0);
    expect(rowsOf(run(inputs), "Arrears")).toHaveLength(0);
    expect(headlineFor(inputs)).toBe("You could get about ₹7,080 (12.3%) more every month.");
  });

  it("S16 payment date before the applies-from date: arrears 0, the extra pay still starts at the payment month", () => {
    const inputs = { appliesFrom: "2029-01-01", paidFrom: "2028-01-01" };
    const r = run(inputs);
    expect(figuresFor(inputs).arrearsMonths).toBe(0);
    expect(rowsOf(r, "Arrears")).toHaveLength(0);
    expect(rowsOf(r, "Extra monthly pay")[0].month).toBe(13);
  });

  it("S17 payment date before the Workspace start date: extra pay from month 0, arrears at month 0, 5 months of arrears", () => {
    const inputs = { appliesFrom: "2026-01-01", paidFrom: "2026-06-01" };
    const r = run(inputs);
    expect(figuresFor(inputs).arrearsMonths).toBe(5);
    expect(rowsOf(r, "Arrears")).toEqual([expect.objectContaining({ month: 0, amount: expect.closeTo(35_400, 2) })]);
    expect(rowsOf(r, "Extra monthly pay")[0].month).toBe(0);
    expect(rowsOf(r, "Extra monthly pay")).toHaveLength(120);
  });

  it("S18 payment month equals the start month: the arrears row and the first extra-pay row are separate rows on month 0, arrears first", () => {
    const r = run({ paidFrom: "2026-12-15" });
    const month0 = r.cashflows.filter((c) => c.month === 0);
    expect(month0.map((c) => c.label)).toEqual(["Arrears", "Extra monthly pay"]);
    expect(month0[0].amount).toBeCloseTo(7_080 * 11, 2);
  });

  it("S19 payment after the horizon: 60 months of arrears in the headline, one zero row, the starts-after warning, money received 0", () => {
    const inputs = { appliesFrom: "2035-01-01", paidFrom: "2040-01-01" };
    const r = run(inputs);
    expect(headlineFor(inputs)).toBe("You could get about ₹7,080 (12.3%) more every month, plus about ₹4,24,800 arrears.");
    expect(r.cashflows).toEqual([expect.objectContaining({ amount: 0, month: 0, label: "No extra pay in this period" })]);
    expect(r.warnings).toEqual([WARN_AFTER]);
    expect(r.summary.moneyReceived).toBe(0);
  });

  it("S20 payment at month H−1: one extra-pay row plus the arrears row of 22 months, no warning", () => {
    const r = run({ appliesFrom: "2035-01-01", paidFrom: "2036-11-01" });
    expect(rowsOf(r, "Extra monthly pay")).toHaveLength(1);
    expect(rowsOf(r, "Extra monthly pay")[0].month).toBe(119);
    expect(rowsOf(r, "Arrears")[0].amount).toBeCloseTo(155_760, 2);
    expect(r.warnings).toHaveLength(0);
  });

  it("S21 payment month exactly H after the start: nothing inside the horizon, the starts-after warning", () => {
    const r = run({ appliesFrom: "2035-01-01", paidFrom: "2036-12-01" });
    expect(figuresFor({ appliesFrom: "2035-01-01", paidFrom: "2036-12-01" }).arrearsMonths).toBe(23);
    expect(r.cashflows).toHaveLength(1);
    expect(r.cashflows[0].label).toBe("No extra pay in this period");
    expect(r.warnings).toEqual([WARN_AFTER]);
  });

  it("S22 applies-from 2027-07-01 instead of 2026-01-01: arrears months shrink by 18 to 6", () => {
    expect(figuresFor({ appliesFrom: "2027-07-01" }).arrearsMonths).toBe(6);
  });

  it("S23 the day of the month is ignored: paid from 2028-01-31 equals 2028-01-01", () => {
    const a = run({ paidFrom: "2028-01-31" });
    const b = run({ paidFrom: "2028-01-01" });
    expect(a.cashflows.map((c) => [c.month, c.amount])).toEqual(b.cashflows.map((c) => [c.month, c.amount]));
  });

  it("S24 horizon 1 year and 40 years: finite results and H+1 timeline points", () => {
    for (const months of [12, 480]) {
      const r = run({}, G(months));
      expect(r.timeline).toHaveLength(months + 1);
      expect(Number.isFinite(r.summary.moneyReceived)).toBe(true);
    }
  });

  it("S25 cashflow rows: arrears is its own row in month p, one extra-pay row per month p to H−1, all positive, no exit row", () => {
    const r = run();
    expect(rowsOf(r, "Arrears")).toHaveLength(1);
    expect(rowsOf(r, "Arrears")[0].month).toBe(13);
    const extra = rowsOf(r, "Extra monthly pay");
    expect(extra).toHaveLength(107);
    expect(extra.map((c) => c.month)).toEqual(Array.from({ length: 107 }, (_, i) => 13 + i));
    expect(r.cashflows.every((c) => c.amount > 0 && c.kind !== "exit")).toBe(true);
  });

  it("S26 timeline: 0 until month p, rising with each payment, the last point equals money received", () => {
    const r = run();
    expect(r.timeline[12].value).toBe(0);
    expect(r.timeline[13].value).toBeCloseTo(177_000, 2);
    expect(r.timeline[14].value).toBeCloseTo(184_080, 2);
    for (let m = 1; m < r.timeline.length; m++) expect(r.timeline[m].value).toBeGreaterThanOrEqual(r.timeline[m - 1].value);
    expect(r.timeline[120].value).toBeCloseTo(r.summary.moneyReceived, 2);
    expect(r.summary.finalValue).toBeCloseTo(r.summary.moneyReceived, 2);
  });

  it("S27 summary: nothing invested, net gain equals money received, XIRR 0 in the standard result", () => {
    const r = run();
    expect(r.summary.totalInvested).toBe(0);
    expect(r.summary.totalGain).toBeCloseTo(r.summary.moneyReceived, 2);
    expect(r.summary.xirrPct).toBe(0);
  });

  it("S28 after-tax layer: each amount × (1 − slab); slab 0% equals pre-tax; never above pre-tax", () => {
    const r = run();
    r.cashflows.forEach((c, i) => expect(r.afterTax.cashflows[i].amount).toBeCloseTo(c.amount * 0.7, 2));
    const free = run({}, G(120, { taxSlabPct: 0 }));
    expect(free.afterTax.summary.moneyReceived).toBeCloseTo(free.summary.moneyReceived, 2);
    expect(r.afterTax.summary.moneyReceived).toBeLessThanOrEqual(r.summary.moneyReceived);
  });

  it("S29 with extra above 0, a payment after month 0 and inflation above 0, real value is below money received", () => {
    const r = run();
    expect(r.summary.realValue).toBeLessThan(r.summary.moneyReceived);
    expect(r.summary.realValue).toBeGreaterThan(0);
  });

  it("S30 risk is medium and liquidity 0 days", () => {
    const r = run();
    expect(r.summary.risk).toBe("medium");
    expect(r.summary.liquidityDays).toBe(0);
  });

  it("S31 year table: calendar years from the start date, a year opens into its months, flows are summed, the arrears sit in the month paid", () => {
    renderView();
    const table = screen.getByRole("table", { name: "Extra pay by year" });
    expect(within(table).getAllByRole("row")).toHaveLength(1 + 11);
    const y2028 = within(table).getByText("2028").closest("tr")!;
    expect(within(y2028).getAllByText("₹2,54,880").length).toBeGreaterThanOrEqual(1);
    fireEvent.click(within(table).getByRole("button", { name: "Months of 2028" }));
    const jan = within(table).getByText("Jan 2028").closest("tr")!;
    expect(within(jan).getAllByText("₹1,77,000").length).toBeGreaterThanOrEqual(1);
    const feb = within(table).getByText("Feb 2028").closest("tr")!;
    expect(within(feb).getByText("₹7,080")).toBeTruthy();
  });

  it("S32 next to an FD: the XIRR cell is n/a for the 8th Pay card, it is left out of the XIRR winner, money received still compares", () => {
    const fdRun = fd.compute({}, G10);
    const pay = run();
    const cmp = compareResults([{ instanceId: "a", name: "FD", result: fdRun }, { instanceId: "b", name: "8th Pay", result: pay }]);
    const xirr = cmp.metrics.find((m) => m.metric.key === "xirrPct")!;
    expect(xirr.values.find((v) => v.instanceId === "b")!.notApplicable).toBe(true);
    expect(xirr.winnerIds).not.toContain("b");
    const received = cmp.metrics.find((m) => m.metric.key === "moneyReceived")!;
    expect(received.values.every((v) => Number.isFinite(v.value as number))).toBe(true);
  });

  it("S33 five cards in one Workspace (FD, SIP, SWP, 8th Pay, 8th Pay): every cell is filled with a finite number", () => {
    let ws = createWorkspace(new Date("2026-12-01"));
    for (const id of ["fd", "sip", "swp", "eighth-pay", "eighth-pay"]) ws = addInstance(ws, id);
    const entries = runWorkspace(ws).map((x) => ({ instanceId: x.instance.instanceId, name: x.instance.name, result: x.result! }));
    expect(entries).toHaveLength(5);
    const cmp = compareResults(entries);
    for (const m of cmp.metrics) {
      expect(m.values).toHaveLength(5);
      for (const v of m.values) if (typeof v.value === "number") expect(Number.isFinite(v.value)).toBe(true);
    }
  });

  it("S34 two 8th Pay cards with factors 1.83 and 2.57: both listed with their own names, the 2.57 card receives more", () => {
    let ws = createWorkspace(new Date("2026-12-01"));
    ws = addInstance(addInstance(ws, "eighth-pay"), "eighth-pay");
    ws = updateInstance(ws, ws.instances[1].instanceId, { inputs: { fitment: 2.57 } });
    const runs = runWorkspace(ws);
    expect(runs[0].instance.name).not.toBe(runs[1].instance.name);
    expect(runs[1].result!.summary.moneyReceived).toBeGreaterThan(runs[0].result!.summary.moneyReceived);
  });

  it("S35 a shared link with an 8th Pay card restores its inputs, decimals and dates included", () => {
    let ws = addInstance(createWorkspace(new Date("2026-12-01")), "eighth-pay");
    ws = updateInstance(ws, ws.instances[0].instanceId, { inputs: { fitment: 2.575, daNow: 62.5, paidFrom: "2028-03-01" } });
    const back = parseWorkspace(serializeWorkspace(ws))!;
    expect(back.instances[0].inputs).toEqual({ fitment: 2.575, daNow: 62.5, paidFrom: "2028-03-01" });
  });

  it("S36 decimal inputs (factor 2.575, DA 62.5, basic 35,400.50) are used as typed", () => {
    const f = figuresFor({ currentBasic: 35_400.5, fitment: 2.575, daNow: 62.5 });
    expect(f.payNow).toBeCloseTo(35_400.5 * 1.625, 2);
    expect(f.newPay).toBeCloseTo(35_400.5 * 2.575, 2);
  });

  it("S37 an untouched applies-from date is the default 2026-01-01 and gives the same result as typing it", () => {
    const a = run();
    const b = run({ appliesFrom: "2026-01-01" });
    expect(a.cashflows).toEqual(b.cashflows);
    expect(headlineFor({})).toBe(headlineFor({ appliesFrom: "2026-01-01" }));
  });

  it("S38 headline wording in each state: normal, no arrears, no rise, enter basic pay", () => {
    expect(headlineFor({})).toMatch(/^You could get about ₹7,080 \(12\.3%\) more every month, plus about ₹1,69,920 arrears\.$/);
    expect(headlineFor({ appliesFrom: "2028-01-01" })).toBe("You could get about ₹7,080 (12.3%) more every month.");
    expect(headlineFor({ fitment: 1.2 })).toBe("At this fitment factor your pay would not rise.");
    expect(headlineFor({ currentBasic: 0 })).toBe("Enter your basic pay");
  });

  it("S39 the page says estimate, Rates as of 23 Dec 2026 and the review-by date 3 May 2027; after that date it says the estimate may be out of date", () => {
    expect(captionFor("2026-12-23")).toContain("Estimate only");
    expect(captionFor("2026-12-23")).toContain("Rates as of 23 Dec 2026");
    expect(captionFor("2026-12-23")).toContain("3 May 2027");
    expect(captionFor("2027-05-03")).toBe(captionFor("2026-12-23"));
    expect(captionFor("2027-05-04")).toContain("Rates as of 23 Dec 2026");
    expect(captionFor("2027-05-04")).toContain("may be out of date");
    const fitment = eighthPay.schema.find((f) => f.key === "fitment")!;
    expect(fitment.help).toContain("Not announced yet");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-06-01T10:00:00"));
    renderView();
    expect(screen.getByText(/may be out of date/)).toBeTruthy();
  });

  it("S40 the page renders the headline above the detail from a registered view, with inputs the form can change", () => {
    renderView();
    const headline = screen.getByText(/You could get about ₹7,080/);
    const table = screen.getByRole("table", { name: "Extra pay by year" });
    expect(headline.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(eighthPay.schema.filter((f) => f.type !== "series").length).toBe(5);
  });

  it("S41 the rise is extra ÷ pay now (12.27% in the breakdown) and 0 when the pay now is 0", () => {
    expect(item(run(), "risePct") as number).toBeCloseTo(12.27, 2);
    expect(item(run({ currentBasic: 0 }), "risePct")).toBe(0);
  });

  it("S42 DA at the maximum 200% with factor exactly 3: extra 0 with no warning", () => {
    const r = run({ daNow: 200, fitment: 3 });
    expect(figuresFor({ daNow: 200, fitment: 3 }).extra).toBe(0);
    expect(r.warnings).toHaveLength(0);
  });

  it("S43 start date 29 February: cashflow dates clamp to the month length and the month index is unaffected", () => {
    const r = run({ paidFrom: "2028-03-01", appliesFrom: "2028-01-01" }, G(24, { startDate: "2028-02-29" }));
    const first = rowsOf(r, "Extra monthly pay")[0];
    expect(first.month).toBe(1);
    expect(first.date).toBe("2028-03-29");
    expect(rowsOf(r, "Arrears")[0].amount).toBeCloseTo(7_080 * 2, 2);
  });

  it("S44 payment in the month right after the applies-from month: arrears equal one month of extra", () => {
    const inputs = { appliesFrom: "2026-01-01", paidFrom: "2026-02-01" };
    expect(figuresFor(inputs).arrearsMonths).toBe(1);
    expect(figuresFor(inputs).arrears).toBeCloseTo(7_080, 2);
  });

  it("S45 factor 1 with DA 63% and the default basic: extra 0 and the warning shown", () => {
    const r = run({ fitment: 1 });
    expect(r.warnings).toEqual([WARN_BELOW]);
    expect(figuresFor({ fitment: 1 }).belowBreakEven).toBe(true);
  });

  it("S46 non-text or blank in a date field is rejected with a message naming the field", () => {
    expect(() => eighthPay.compute({ paidFrom: "soon" }, G10)).toThrow(/paidFrom/);
    expect(() => eighthPay.compute({ appliesFrom: "" }, G10)).toThrow(/appliesFrom/);
  });

  it("S47 changing the Workspace start date shifts p (13 for 2026-12, 7 for 2027-06) but not the arrears months or the headline", () => {
    const a = run({}, G(120));
    const b = run({}, G(120, { startDate: "2027-06-01" }));
    expect(rowsOf(a, "Extra monthly pay")[0].month).toBe(13);
    expect(rowsOf(b, "Extra monthly pay")[0].month).toBe(7);
    expect(item(a, "arrearsMonths")).toBe(item(b, "arrearsMonths"));
    expect(headlineFor({})).toBe("You could get about ₹7,080 (12.3%) more every month, plus about ₹1,69,920 arrears.");
  });

  it("S48 the tax slab changes only the after-tax layer, never the headline or the tiles", () => {
    const a = run({}, G(120, { taxSlabPct: 0 }));
    const b = run({}, G(120, { taxSlabPct: 30 }));
    expect(a.summary).toEqual(b.summary);
    expect(a.afterTax.summary.moneyReceived).not.toBeCloseTo(b.afterTax.summary.moneyReceived, 0);
  });

  it("S49 more than 120 months of arrears (applies 2010-01-01, paid 2028-01-01): the 10-years warning shows and the result is computed as typed", () => {
    const inputs = { appliesFrom: "2010-01-01", paidFrom: "2028-01-01" };
    const r = run(inputs);
    expect(figuresFor(inputs).arrearsMonths).toBe(216);
    expect(r.warnings).toEqual([WARN_LONG]);
    expect(figuresFor(inputs).arrears).toBeCloseTo(216 * 7_080, 2);
  });

  it("S50 basic 0 together with a blank factor: only the field message shows, not the headline", () => {
    expect(() => eighthPay.compute({ currentBasic: 0, fitment: null as unknown as number }, G10)).toThrow(/fitment/);
  });

  it("S51 each figure appears once on the page: the headline holds extra and arrears, two tiles hold pay now and new basic pay, no breakdown list", () => {
    renderView();
    expect(screen.getAllByText(/₹7,080/)).toHaveLength(1);
    expect(screen.getAllByText(/₹1,69,920/)).toHaveLength(1);
    expect(screen.getByText("Pay now (basic + DA)")).toBeTruthy();
    expect(screen.getByText("₹57,702")).toBeTruthy();
    expect(screen.getByText("New basic pay")).toBeTruthy();
    expect(screen.getByText("₹64,782")).toBeTruthy();
    expect(screen.queryByText(/Months of arrears/)).toBeNull();
  });

  it("S52 exactly 120 months of arrears gives no warning and 121 gives the warning; with extra 0 and 130 months there is none", () => {
    const g = G(240);
    expect(run({ appliesFrom: "2026-01-01", paidFrom: "2036-01-01" }, g).warnings).toHaveLength(0);
    expect(run({ appliesFrom: "2026-01-01", paidFrom: "2036-02-01" }, g).warnings).toEqual([WARN_LONG]);
    const none = run({ fitment: 1.63, appliesFrom: "2026-01-01", paidFrom: "2036-12-01" }, g);
    expect(none.warnings).toHaveLength(0);
  });

  it("S53 tolerance: a difference of ₹0.40 gives extra 0 and no warning, a fall of ₹0.60 gives extra 0 with the warning, a rise of ₹0.40 reads as no rise", () => {
    const rise = { currentBasic: 100, fitment: 1.004, daNow: 0 };
    expect(figuresFor(rise).extra).toBe(0);
    expect(run(rise).warnings).toHaveLength(0);
    expect(headlineFor(rise)).toBe("At this fitment factor your pay would not rise.");
    const fall = { currentBasic: 1000, fitment: 1, daNow: 0.06 };
    expect(figuresFor(fall).extra).toBe(0);
    expect(run(fall).warnings).toEqual([WARN_BELOW]);
  });

  it("S54 DA 0 alone and DA 200 alone are accepted; with extra above 0, no arrears and payment after the horizon the result is one zero row and the starts-after warning", () => {
    expect(() => run({ daNow: 0 })).not.toThrow();
    expect(() => run({ daNow: 200 })).not.toThrow();
    const r = run({ appliesFrom: "2040-01-01", paidFrom: "2040-01-01" });
    expect(figuresFor({ appliesFrom: "2040-01-01", paidFrom: "2040-01-01" }).arrearsMonths).toBe(0);
    expect(r.cashflows).toHaveLength(1);
    expect(r.warnings).toEqual([WARN_AFTER]);
  });

  it("S55 payment after the horizon: the breakdown still describes the typed inputs while the period total and money received are 0", () => {
    const r = run({ appliesFrom: "2035-01-01", paidFrom: "2040-01-01" });
    expect(item(r, "extra")).toBeCloseTo(7_080, 2);
    expect(item(r, "arrearsMonths")).toBe(60);
    expect(item(r, "arrears")).toBeCloseTo(424_800, 2);
    expect(item(r, "totalInPeriod")).toBe(0);
    expect(r.summary.moneyReceived).toBe(0);
  });

  it("S56 a typed applies-from date still drives the arrears after Advanced is collapsed (collapsing only hides the field)", () => {
    expect(figuresFor({ appliesFrom: "2027-01-01" }).arrearsMonths).toBe(12);
    expect(run({ appliesFrom: "2027-01-01" }).cashflows).not.toEqual(run().cashflows);
  });

  it("S57 tolerance edges: ₹500, factor 1.001 gives extra 0.50 and arrears 12; −0.50 gives the warning; ±0.49 gives extra 0 and no warning", () => {
    const up = { currentBasic: 500, fitment: 1.001, daNow: 0 };
    expect(figuresFor(up).extra).toBeCloseTo(0.5, 6);
    expect(figuresFor(up).arrears).toBeCloseTo(12, 6);
    expect(headlineFor(up)).toBe("You could get about ₹1 (0.1%) more every month, plus about ₹12 arrears.");
    const down = { currentBasic: 500, fitment: 1, daNow: 0.1 };
    expect(figuresFor(down).extra).toBe(0);
    expect(run(down).warnings).toEqual([WARN_BELOW]);
    const inside = { currentBasic: 500, fitment: 1.00098, daNow: 0 };
    expect(figuresFor(inside).extra).toBe(0);
    expect(run(inside).warnings).toHaveLength(0);
    const insideDown = { currentBasic: 500, fitment: 1, daNow: 0.098 };
    expect(figuresFor(insideDown).extra).toBe(0);
    expect(run(insideDown).warnings).toHaveLength(0);
  });

  it("S58 payment after the horizon with more than 120 months of arrears and extra above 0: both warnings show, the starts-after one first", () => {
    const r = run({ appliesFrom: "2010-01-01", paidFrom: "2040-01-01" });
    expect(r.warnings).toEqual([WARN_AFTER, WARN_LONG]);
  });

  it("S59 Show tax impact: the after-tax cashflows are amount × (1 − slab) and the headline stays pre-tax", () => {
    const r = run();
    expect(r.afterTax.summary.moneyReceived).toBeCloseTo(r.summary.moneyReceived * 0.7, 2);
    expect(headlineFor({})).toContain("₹7,080");
  });

  it("S60 a calendar-impossible date follows the shared validator: an error when it reports one, otherwise the typed year and month are used", () => {
    const attempt = () => run({ paidFrom: "2028-02-30" });
    let error: unknown;
    let result: StandardResult | undefined;
    try {
      result = attempt();
    } catch (e) {
      error = e;
    }
    if (error) {
      expect(error).toBeInstanceOf(InputValidationError);
      expect(String(error)).toMatch(/paidFrom/);
    } else {
      expect(rowsOf(result!, "Extra monthly pay")[0].month).toBe(monthsBetween("2026-12", "2028-02"));
    }
  });

  it("S61 the year table is hidden for basic 0, for extra 0 and when the new pay starts at or after the horizon, and shown otherwise", () => {
    for (const inputs of [{ currentBasic: 0 }, { fitment: 1.63 }, { appliesFrom: "2035-01-01", paidFrom: "2040-01-01" }] as InputValues[]) {
      const view = renderView(inputs);
      expect(screen.queryByRole("table")).toBeNull();
      view.unmount();
    }
    renderView();
    expect(screen.getByRole("table", { name: "Extra pay by year" })).toBeTruthy();
  });

  it("S62 extra 0 with the new pay also after the horizon: one zero row labelled No extra pay and no starts-after warning", () => {
    const r = run({ fitment: 1.63, appliesFrom: "2040-01-01", paidFrom: "2040-01-01" });
    expect(r.cashflows).toEqual([expect.objectContaining({ amount: 0, label: "No extra pay" })]);
    expect(r.warnings).toHaveLength(0);
  });

  it("S63 default totals over 10 years: 107 extra-pay rows of 7,080 plus the 1,69,920 arrears give 9,27,480 received", () => {
    const ref = { source: "hand-derived: 107 × 7,080 = 7,57,560; + 1,69,920 = 9,27,480; the 2028 year row is 12 × 7,080 + 1,69,920 = 2,54,880" };
    expect(ref.source).toBeTruthy();
    const r = run();
    expect(r.summary.moneyReceived).toBeCloseTo(927_480, 2);
    expect(r.summary.finalValue).toBeCloseTo(927_480, 2);
    expect(item(r, "totalInPeriod")).toBeCloseTo(927_480, 2);
  });
});

function monthsBetween(from: string, to: string): number {
  const [fy, fm] = from.split("-").map(Number);
  const [ty, tm] = to.split("-").map(Number);
  return (ty - fy) * 12 + (tm - fm);
}
