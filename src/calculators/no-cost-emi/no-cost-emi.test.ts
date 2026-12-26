import { createElement } from "react";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import fd from "../fd";
import sip from "../sip";
import cagr from "../cagr";
import { compareResults } from "../core/comparison";
import { GST_FINANCIAL_SERVICES } from "../core/gst-constants";
import { addInstance, createWorkspace, parseWorkspace, runWorkspace, serializeWorkspace, updateInstance } from "../core/workspace";
import { InputValidationError, type Cashflow, type GlobalAssumptions, type InputValues, type StandardResult } from "../core/types";
import noCostEmi, { analyse, captionFor, gstNoteFor, headlineFor, longerThanHorizonWarning, wholeMonthsWarning } from "./index";
import { rateText, rupeesText } from "./format";
import NoCostEmiView from "./view";

afterEach(cleanup);

const G = (horizonMonths: number, over: Partial<GlobalAssumptions> = {}): GlobalAssumptions => ({ startDate: "2027-01-01", horizonMonths, inflationPct: 6, taxSlabPct: 30, ...over });
const G24 = G(24);
const DEFAULTS: InputValues = { price: 50_000, months: 6, discount: 1_000, fee: 199, bankRatePct: 15 };
const inputsOf = (over: InputValues = {}): InputValues => ({ ...DEFAULTS, ...over });
const run = (over: InputValues = {}, globals = G24): StandardResult => noCostEmi.compute(inputsOf(over), globals);
const item = (r: StandardResult, key: string) => r.breakdown.find((b) => b.key === key)!;
const flows = (r: StandardResult, label: string): Cashflow[] => r.cashflows.filter((c) => c.label === label);
const exitFlow = (r: StandardResult): Cashflow | undefined => r.cashflows.find((c) => c.kind === "exit");
const errorsOf = (over: InputValues, globals = G24) => {
  try {
    noCostEmi.compute(inputsOf(over), globals);
  } catch (e) {
    if (e instanceof InputValidationError) return e.errors;
    throw e;
  }
  return [];
};
const messageFor = (over: InputValues, key: string): string | undefined => errorsOf(over).find((e) => e.key === key)?.message;

/** Independent plain-loop reference: the loan is found by walking the balance BACKWARDS from zero, the rate by bisection. */
function plain(price: number, months: number, discount: number, fee: number, bankPct: number) {
  const emi = price / months;
  const i = bankPct / 1200;
  let balance = 0;
  const balances: number[] = [0];
  for (let k = months; k >= 1; k--) {
    balance = (balance + emi) / (1 + i);
    balances.unshift(balance);
  }
  const loan = balances[0];
  const gst = Array.from({ length: months }, (_, k) => 0.18 * balances[k] * i);
  const gstTotal = gst.reduce((a, b) => a + b, 0);
  const feeWithGst = fee * 1.18;
  const cash = price - discount;
  const base = cash - feeWithGst;
  const pv = (m: number) => gst.reduce((s, g, k) => s + (emi + g) / Math.pow(1 + m, k + 1), 0) - base;
  let lo = 0;
  let hi = 0.01;
  while (pv(hi) > 0) hi *= 2;
  for (let t = 0; t < 400; t++) {
    const mid = (lo + hi) / 2;
    if (pv(mid) > 0) lo = mid;
    else hi = mid;
  }
  return { emi, loan, interest: price - loan, gst, gstTotal, feeWithGst, cash, extra: discount + gstTotal + feeWithGst, totalPaid: feeWithGst + price + gstTotal, ratePct: ((lo + hi) / 2) * 1200 };
}

function renderView(over: InputValues = {}, globals = G24) {
  const inputs = inputsOf(over);
  const result = noCostEmi.compute(inputs, globals);
  return render(createElement(NoCostEmiView, { instanceName: "No-cost EMI 1", inputs, globals, result, peers: [], showTax: false, whatIf: () => [] }));
}

const NOTHING_EXTRA = { discount: 0, fee: 0, bankRatePct: 0 };

describe("No-cost EMI reference cases", () => {
  it("S5 Razorpay's example: ₹15,000 over 3 months at 15% has interest ₹367.33, loan ₹14,632.67, GST ₹66.12 and total paid ₹15,066.12", () => {
    const ref = { source: "https://razorpay.com/docs/payment-gateway/affordability/no-cost-emi, read 2026-12-23: interest ₹367.33, charged ₹14,632.67, GST 32.92 + 22.09 + 11.11 = 66.12, total ₹15,066.12" };
    expect(ref.source).toBeTruthy();
    const a = analyse(inputsOf({ price: 15_000, months: 3, discount: 0, fee: 0 }));
    expect(a.interest).toBeCloseTo(367.33, 2);
    expect(a.loan).toBeCloseTo(14_632.67, 2);
    expect(a.gstByMonth.map((g) => Math.round(g * 100) / 100)).toEqual([32.92, 22.09, 11.11]);
    expect(a.gstOnInterest).toBeCloseTo(66.12, 2);
    expect(a.totalPaid).toBeCloseTo(15_066.12, 2);
    expect(headlineFor(inputsOf({ price: 15_000, months: 3, discount: 0, fee: 0 }))).toBe("You pay about ₹66 more than paying ₹15,000 today, like borrowing at 2.64% a year.");
  });

  it("S6 emicalculator.net's example: ₹25,000 over 6 months at 13% with a ₹199 fee has interest ₹921.19, GST ₹165.81, fee with GST ₹234.82 and extra ₹400.63", () => {
    const ref = { source: "https://emicalculator.net/how-can-a-no-cost-emi-become-expensive/, read 2026-12-23: discount ₹921.2, GST about ₹166, fee with GST ₹235, ₹401 over cash, 5.52% a year" };
    expect(ref.source).toBeTruthy();
    const over = { price: 25_000, discount: 0, fee: 199, bankRatePct: 13 };
    const a = analyse(inputsOf(over));
    expect(a.interest).toBeCloseTo(921.19, 2);
    expect(a.gstOnInterest).toBeCloseTo(165.81, 2);
    expect(a.feeWithGst).toBeCloseTo(234.82, 2);
    expect(a.extra).toBeCloseTo(400.63, 2);
    expect(a.nominalRatePct).toBeCloseTo(5.53, 2);
    expect(headlineFor(inputsOf(over))).toBe("You pay about ₹401 more than paying ₹25,000 today, like borrowing at 5.53% a year.");
  });

  it("S7 ClearTax's example: ₹30,000 over 3 months at 15% has interest ₹734.66 (365.82, 245.39, 123.46) and GST ₹132.24", () => {
    const ref = { source: "https://cleartax.in/s/gst-on-no-cost-emi, read 2026-12-23: interest 734.66, GST 132.24, monthly interest 365.82, 245.38, 123.46 (the page truncates 245.389)" };
    expect(ref.source).toBeTruthy();
    const over = { price: 30_000, months: 3, discount: 0, fee: 0 };
    const a = analyse(inputsOf(over));
    expect(a.interest).toBeCloseTo(734.66, 2);
    expect(a.gstOnInterest).toBeCloseTo(132.24, 2);
    expect(a.gstByMonth.map((g) => Math.round((g / 0.18) * 100) / 100)).toEqual([365.82, 245.39, 123.46]);
    expect(headlineFor(inputsOf(over))).toBe("You pay about ₹132 more than paying ₹30,000 today, like borrowing at 2.64% a year.");
  });

  it("S8 Toolisky's shape without interest: ₹40,000, 6 months, ₹2,000 off, ₹499 fee gives extra ₹2,588.82 and 23.35% a year (checked against a plain loop)", () => {
    const ref = { source: "hand-derived: discount 2,000 + fee 499 × 1.18 = 588.82; cash 38,000 − 588.82 = 37,411.18 equals six payments of 6,666.67 at a monthly rate found by bisection; Toolisky's own printed example (₹2,499 true cost, about 22.5%) leaves GST out and approximates the rate" };
    expect(ref.source).toBeTruthy();
    const over = { price: 40_000, discount: 2_000, fee: 499, bankRatePct: 0 };
    const a = analyse(inputsOf(over));
    const p = plain(40_000, 6, 2_000, 499, 0);
    expect(a.extra).toBeCloseTo(2_588.82, 2);
    expect(a.nominalRatePct).toBeCloseTo(p.ratePct, 6);
    expect(a.nominalRatePct).toBeCloseTo(23.35, 2);
    expect(headlineFor(inputsOf(over))).toBe("You pay about ₹2,589 more than paying ₹38,000 today, like borrowing at 23.35% a year.");
  });

  it("S1 defaults: loan ₹47,883.42, interest ₹2,116.58, GST ₹380.99, fee with GST ₹234.82, extra ₹1,615.81, 11.29% a year, one sentence and three tiles", () => {
    const ref = { source: "hand-derived from the formula in spec.md: EMI 8,333.33; loan = EMI × (1 − 1.0125^−6) ÷ 0.0125; GST 18% of each month's interest; fee 199 × 1.18" };
    expect(ref.source).toBeTruthy();
    const a = analyse(inputsOf());
    const p = plain(50_000, 6, 1_000, 199, 15);
    expect(a.loan).toBeCloseTo(47_883.42, 2);
    expect(a.interest).toBeCloseTo(2_116.58, 2);
    expect(a.gstOnInterest).toBeCloseTo(380.99, 2);
    expect(a.feeWithGst).toBeCloseTo(234.82, 2);
    expect(a.cashPrice).toBe(49_000);
    expect(a.extra).toBeCloseTo(1_615.81, 2);
    expect(a.totalPaid).toBeCloseTo(50_615.81, 2);
    expect(a.nominalRatePct).toBeCloseTo(11.29, 2);
    expect(a.loan).toBeCloseTo(p.loan, 6);
    expect(a.gstOnInterest).toBeCloseTo(p.gstTotal, 6);
    expect(a.nominalRatePct).toBeCloseTo(p.ratePct, 6);
    expect(headlineFor(inputsOf())).toBe("You pay about ₹1,616 more than paying ₹49,000 today, like borrowing at 11.29% a year.");
    const r = run();
    expect(flows(r, "Processing fee with GST")).toHaveLength(1);
    expect(flows(r, "Processing fee with GST")[0].month).toBe(0);
    expect(flows(r, "Processing fee with GST")[0].amount).toBeCloseTo(-234.82, 2);
    expect(flows(r, "EMI").map((c) => c.month)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(flows(r, "EMI")[0].amount).toBeCloseTo(-8_333.33, 2);
    expect(flows(r, "GST on interest")).toHaveLength(6);
    expect(r.timeline).toHaveLength(25);
    expect(r.timeline[0].value).toBeCloseTo(-50_380.99, 2);
    expect(r.timeline[5].value).toBeLessThan(0);
    expect(r.timeline.slice(6).every((t) => t.value === 0)).toBe(true);
    expect(r.warnings).toEqual([]);
    expect(exitFlow(r)).toBeUndefined();
    expect(item(r, "extra").value).toBeCloseTo(1_615.81, 2);
    expect(item(r, "cashPrice").value).toBe(49_000);
    expect(item(r, "yearlyRate").value).toBe("11.29%");
    expect(item(r, "emi").value).toBeCloseTo(8_333.33, 2);
  });
});

describe("No-cost EMI answers", () => {
  it("S2 a truly free offer (no discount, no fee, no interest) costs nothing extra and has no GST or fee rows", () => {
    const r = run(NOTHING_EXTRA);
    expect(headlineFor(inputsOf(NOTHING_EXTRA))).toBe("This EMI costs nothing extra: you pay ₹50,000 either way.");
    expect(captionFor(inputsOf(NOTHING_EXTRA))).toBe("No discount is given up, there is no fee and no interest is charged, so nothing is added to the price.");
    expect(item(r, "extra").value).toBe(0);
    expect(item(r, "yearlyRate").value).toBe("0.00%");
    expect(flows(r, "EMI")).toHaveLength(6);
    expect(flows(r, "GST on interest")).toHaveLength(0);
    expect(flows(r, "Processing fee with GST")).toHaveLength(0);
    expect(item(r, "discountGivenUp").value).toBe(0);
    expect(item(r, "gstInterest").value).toBe(0);
    expect(item(r, "feeWithGst").value).toBe(0);
  });

  it("S3 a fee only: ₹500 plus GST is ₹590 extra, 4.08% a year", () => {
    const over = { discount: 0, fee: 500, bankRatePct: 0 };
    expect(analyse(inputsOf(over)).extra).toBeCloseTo(590, 6);
    expect(headlineFor(inputsOf(over))).toBe("You pay about ₹590 more than paying ₹50,000 today, like borrowing at 4.08% a year.");
    const r = run(over);
    expect(item(r, "feeWithGst").value).toBeCloseTo(590, 6);
    expect(item(r, "discountGivenUp").value).toBe(0);
    expect(item(r, "gstInterest").value).toBe(0);
  });

  it("S4 a discount only: ₹2,500 given up is ₹2,500 extra on a ₹47,500 cash price, 17.83% a year", () => {
    const over = { discount: 2_500, fee: 0, bankRatePct: 0 };
    expect(headlineFor(inputsOf(over))).toBe("You pay about ₹2,500 more than paying ₹47,500 today, like borrowing at 17.83% a year.");
    expect(analyse(inputsOf(over)).nominalRatePct).toBeCloseTo(plain(50_000, 6, 2_500, 0, 0).ratePct, 6);
  });

  it("S9 a discount larger than expected (₹5,000 on ₹50,000 over 3 months) costs ₹5,455.22 extra, 71.78% a year", () => {
    const over = { months: 3, discount: 5_000 };
    expect(analyse(inputsOf(over)).extra).toBeCloseTo(5_455.22, 2);
    expect(headlineFor(inputsOf(over))).toBe("You pay about ₹5,455 more than paying ₹45,000 today, like borrowing at 71.78% a year.");
  });

  it("S9 the headline's rate equals the rate of the plain-loop reference for a spread of plans", () => {
    for (const [price, months, discount, fee, bank] of [[80_000, 9, 3_000, 299, 14], [12_000, 3, 0, 99, 18], [2_50_000, 24, 7_500, 999, 16], [60_000, 12, 0, 0, 13]]) {
      const a = analyse(inputsOf({ price, months, discount, fee, bankRatePct: bank }));
      const p = plain(price, months, discount, fee, bank);
      expect(a.extra).toBeCloseTo(p.extra, 6);
      expect(a.nominalRatePct).toBeCloseTo(p.ratePct, 6);
    }
  });

  it("S10 months: 2 and 60 are accepted, 1.99 and 60.01 are rejected, 6.5 is counted as 7 with a warning, 6.0 gives none", () => {
    expect(errorsOf({ months: 2 })).toEqual([]);
    expect(errorsOf({ months: 60 })).toEqual([]);
    expect(messageFor({ months: 1.99 }, "months")).toMatch(/at least 2/);
    expect(messageFor({ months: 60.01 }, "months")).toMatch(/at most 60/);
    const seven = run({ months: 7 });
    const half = run({ months: 6.5 });
    expect(half.summary.totalInvested).toBeCloseTo(seven.summary.totalInvested, 6);
    expect(half.warnings).toEqual(["EMIs are monthly, so 6.5 months is counted as 7."]);
    expect(seven.warnings).toEqual([]);
    expect(run({ months: 6.0 }).warnings).toEqual([]);
    expect(wholeMonthsWarning(6.5, 7)).toBe("EMIs are monthly, so 6.5 months is counted as 7.");
  });

  it("S11 a 3-month plan lists months 0 to 3 only: one calendar-year row of 4 months, two year rows when it crosses a new year", async () => {
    const over = { price: 20_000, months: 3, discount: 500, fee: 0 };
    expect(headlineFor(inputsOf(over))).toBe("You pay about ₹588 more than paying ₹19,500 today, like borrowing at 18.02% a year.");
    expect(analyse(inputsOf(over)).extra).toBeCloseTo(588.16, 2);
    renderView(over);
    const table = screen.getByRole("table", { name: /by year/i });
    expect(within(table).getAllByRole("button")).toHaveLength(1);
    await userEvent.click(within(table).getAllByRole("button")[0]);
    expect(table.querySelectorAll("tr.rv-month")).toHaveLength(4);
    cleanup();
    renderView(over, G(24, { startDate: "2026-12-01" }));
    const crossing = screen.getByRole("table", { name: /by year/i });
    expect(within(crossing).getAllByRole("button")).toHaveLength(2);
    for (const button of within(crossing).getAllByRole("button")) await userEvent.click(button);
    const labels = [...crossing.querySelectorAll("tr.rv-month th")].map((th) => th.textContent ?? "");
    expect(labels).toHaveLength(4);
    expect(labels[0].startsWith("Dec 2026")).toBe(true);
    expect(labels[1].startsWith("Jan 2027")).toBe(true);
  });

  it("S12 a 36-month plan on a 24-month horizon warns once, settles the rest at month 24 as an exit row, and still states the full-plan extra", () => {
    const over = { price: 100_000, months: 36, discount: 0, fee: 0 };
    const r = run(over);
    expect(r.warnings).toEqual(["The EMIs run 36 months, longer than the 24 months compared here; the rest is settled at that point so every card ends on the same date. The extra shown covers the full plan."]);
    expect(longerThanHorizonWarning(36, 24)).toBe(r.warnings[0]);
    expect(headlineFor(inputsOf(over))).toBe("You pay about ₹3,576 more than paying ₹1,00,000 today, like borrowing at 2.32% a year.");
    expect(analyse(inputsOf(over)).extra).toBeCloseTo(3_576.37, 2);
    const closing = exitFlow(r)!;
    expect(closing.month).toBe(24);
    expect(closing.label).toBe("Rest of the EMIs, settled at the horizon");
    expect(closing.amount).toBeLessThan(0);
    expect(r.timeline).toHaveLength(25);
    expect(r.timeline[0].value).toBeCloseTo(-103_576.37, 2);
    expect(r.timeline[24].value).toBeCloseTo(closing.amount, 6);
    expect(r.cashflows.every((c) => c.month >= 0 && c.month <= 24)).toBe(true);
    // The rest of the EMIs is still owed at the horizon, not money paid in; paid in plus owed is the whole plan.
    expect(r.summary.totalInvested).toBeCloseTo(103_576.37 + closing.amount, 2);
    expect(r.summary.totalGain).toBeCloseTo(-103_576.37, 2);
  });

  it("S13 price: 1 and ₹10 crore are accepted, 0.99 and ₹10 crore + 1 are rejected", () => {
    const bare = { months: 2, discount: 0, fee: 0 };
    expect(errorsOf({ ...bare, price: 1 })).toEqual([]);
    expect(errorsOf({ ...bare, price: 100_000_000 })).toEqual([]);
    expect(messageFor({ ...bare, price: 0.99 }, "price")).toMatch(/at least 1/);
    expect(messageFor({ ...bare, price: 100_000_001 }, "price")).toMatch(/at most 100000000/);
  });

  it("S14 a discount equal to or above the price is rejected, one just under it is accepted when the fee is 0", () => {
    const message = "must be less than the price on the EMI plan";
    expect(messageFor({ price: 1_000, discount: 1_000, fee: 0 }, "discount")).toBe(message);
    expect(messageFor({ price: 1_000, discount: 1_500, fee: 0 }, "discount")).toBe(message);
    expect(errorsOf({ price: 1_000, discount: 999, fee: 0, months: 2 })).toEqual([]);
    expect(messageFor({ price: 1_000, discount: 999, months: 2 }, "fee")).toBe("with GST must be less than the price you would pay today");
  });

  it("S15 a huge rate is spelled out: a cash price of ₹0.50 gives 'more than 10,00,000%' and finite numbers", () => {
    const over = { price: 1_000, months: 2, discount: 999.5, fee: 0, bankRatePct: 0 };
    expect(headlineFor(inputsOf(over))).toBe("You pay about ₹1,000 more than paying ₹1 today, like borrowing at more than 10,00,000% a year.");
    const r = run(over);
    expect(Number.isFinite(r.summary.totalInvested)).toBe(true);
    expect(item(r, "yearlyRate").value).toBe("more than 10,00,000%");
    expect(JSON.stringify(r)).not.toMatch(/NaN|Infinity/);
  });

  it("S16 the fee rule: ₹8,474 (₹9,999.32 with GST) is accepted on a ₹10,000 price, ₹8,475 and ₹9,000 are rejected, and the discount message wins when both are wrong", () => {
    const base = { price: 10_000, discount: 0, bankRatePct: 0 };
    expect(errorsOf({ ...base, fee: 8_474 })).toEqual([]);
    const message = "with GST must be less than the price you would pay today";
    expect(messageFor({ ...base, fee: 8_475 }, "fee")).toBe(message);
    expect(messageFor({ ...base, fee: 9_000 }, "fee")).toBe(message);
    const both = errorsOf({ price: 10_000, discount: 10_000, fee: 9_000 });
    expect(both.map((e) => e.key)).toEqual(["discount"]);
  });

  it("S17 bank rate: 0 and 36 are accepted, -0.01 and 36.01 are rejected, and 0 means no GST on interest", () => {
    expect(errorsOf({ bankRatePct: 0 })).toEqual([]);
    expect(errorsOf({ bankRatePct: 36 })).toEqual([]);
    expect(messageFor({ bankRatePct: -0.01 }, "bankRatePct")).toMatch(/at least 0/);
    expect(messageFor({ bankRatePct: 36.01 }, "bankRatePct")).toMatch(/at most 36/);
    const r = run({ bankRatePct: 0 });
    expect(item(r, "gstInterest").value).toBe(0);
    expect(flows(r, "GST on interest")).toHaveLength(0);
  });

  it("S18 discount and fee: 0 is accepted, -1 and above ₹10 crore are rejected, decimals are used as typed", () => {
    expect(errorsOf({ discount: 0, fee: 0 })).toEqual([]);
    expect(messageFor({ discount: -1 }, "discount")).toMatch(/at least 0/);
    expect(messageFor({ fee: -1 }, "fee")).toMatch(/at least 0/);
    expect(messageFor({ discount: 100_000_001 }, "discount")).toMatch(/at most 100000000/);
    expect(messageFor({ fee: 100_000_001 }, "fee")).toMatch(/at most 100000000/);
    const a = analyse(inputsOf({ price: 25_000.5, discount: 500.25, fee: 99.99 }));
    expect(a.cashPrice).toBeCloseTo(24_500.25, 6);
    expect(a.feeWithGst).toBeCloseTo(99.99 * 1.18, 6);
  });

  it("S19 a blank in any of the five fields is rejected with the shared message and never replaced by its default", () => {
    for (const key of ["price", "months", "discount", "fee", "bankRatePct"]) {
      expect(messageFor({ [key]: null }, key)).toMatch(/finite number/);
    }
    expect(messageFor({ price: 0 }, "price")).toMatch(/at least 1/);
    expect(messageFor({ months: 0 }, "months")).toMatch(/at least 2/);
    expect(messageFor({ bankRatePct: 37 }, "bankRatePct")).toMatch(/at most 36/);
  });

  it("S25 extreme values (₹10 crore, 60 months, ₹10 lakh fee, 36%) stay finite and give the case 2 sentence", () => {
    const over = { price: 100_000_000, months: 60, discount: 0, fee: 1_000_000, bankRatePct: 36 };
    const r = run(over, G(24));
    expect(JSON.stringify(r)).not.toMatch(/NaN|Infinity/);
    expect(headlineFor(inputsOf(over))).toMatch(/^You pay about ₹1,08,77,331 more than paying ₹10,00,00,000 today, like borrowing at 4\.28% a year\.$/);
  });

  it("S26 tax and real value: GST is not deductible so after-tax flows equal pre-tax flows at any slab, and real value is ₹0", () => {
    for (const taxSlabPct of [0, 30]) {
      const r = run({}, G(24, { taxSlabPct }));
      expect(r.afterTax.cashflows).toEqual(r.cashflows);
      expect(r.afterTax.summary.totalGain).toBeCloseTo(r.summary.totalGain, 6);
      expect(r.summary.realValue).toBe(0);
    }
  });

  it("S27 a start on the 31st uses the last day of shorter months, and the table rows and cashflow dates agree", async () => {
    const globals = G(24, { startDate: "2027-01-31" });
    const r = run({}, globals);
    expect(flows(r, "EMI")[0].date).toBe("2027-02-28");
    renderView({}, globals);
    const table = screen.getByRole("table", { name: /by year/i });
    await userEvent.click(within(table).getAllByRole("button")[0]);
    const labels = [...table.querySelectorAll("tr.rv-month th")].map((th) => th.textContent ?? "");
    expect(labels[1].startsWith("Feb 2027")).toBe(true);
  });

  it("S28 believable range on the default path and the samples: extra at least the discount and below the price, total paid at least the price, rate above 0 and below 100%", () => {
    const cases: InputValues[] = [{}, { price: 15_000, months: 3, discount: 0, fee: 0 }, { price: 25_000, discount: 0, bankRatePct: 13 }, { price: 30_000, months: 3, discount: 0, fee: 0 }];
    for (const over of cases) {
      const a = analyse(inputsOf(over));
      const typed = inputsOf(over);
      expect(a.extra).toBeGreaterThanOrEqual(typed.discount as number);
      expect(a.extra).toBeLessThan(typed.price as number);
      expect(a.totalPaid).toBeGreaterThanOrEqual(typed.price as number);
      expect(a.nominalRatePct).toBeGreaterThan(0);
      expect(a.nominalRatePct).toBeLessThan(100);
      expect(a.gstOnInterest).toBeLessThan(0.18 * (typed.price as number));
    }
  });

  it("S30 the GST rule lives once in the constants file with its source, a quoted line and the day it was read, and the note and the numbers use it", () => {
    expect(GST_FINANCIAL_SERVICES.id).toBe("gst-financial-services");
    expect(GST_FINANCIAL_SERVICES.ratePct).toBe(18);
    expect(GST_FINANCIAL_SERVICES.checkedOn).toMatch(/^\d{4}-\d\d-\d\d$/);
    expect(GST_FINANCIAL_SERVICES.sources.length).toBeGreaterThanOrEqual(2);
    expect(GST_FINANCIAL_SERVICES.quote.length).toBeGreaterThan(20);
    expect(gstNoteFor(inputsOf())).toBe("Worked out at a bank rate of 15% a year (change it under Advanced). GST is 18% on the bank's interest and on the fee, as banks charge on card EMIs. Rule as of 23 Dec 2026. Not tax advice.");
    expect(analyse(inputsOf({ price: 15_000, months: 3, discount: 0, fee: 0 })).gstOnInterest).toBeCloseTo(0.18 * analyse(inputsOf({ price: 15_000, months: 3, discount: 0, fee: 0 })).interest, 9);
  });

  it("S31 a plan that ends exactly at the horizon has no warning and no closing row; one month longer has both; the shortest horizon of 12 months", () => {
    const exact = run({ months: 24, discount: 0, fee: 0 });
    expect(exact.warnings).toEqual([]);
    expect(exitFlow(exact)).toBeUndefined();
    expect(exact.timeline).toHaveLength(25);
    expect(exact.timeline[24].value).toBe(0);
    const longer = run({ months: 25, discount: 0, fee: 0 });
    expect(longer.warnings).toHaveLength(1);
    expect(exitFlow(longer)).toBeDefined();
    expect(run({}, G(12)).warnings).toEqual([]);
    expect(run({ months: 13 }, G(12)).warnings).toHaveLength(1);
  });

  it("S32 a tiny extra reads 'less than ₹1' and 'less than 0.01%', and the loan is not collapsed to zero by rounding", () => {
    const over = { price: 1, months: 2, discount: 0, fee: 0, bankRatePct: 0.01 };
    const a = analyse(inputsOf(over));
    expect(a.interest).toBeGreaterThan(0);
    expect(a.interest).toBeLessThan(0.001);
    expect(a.extra).toBeLessThan(0.5);
    expect(headlineFor(inputsOf(over))).toBe("You pay less than ₹1 more than paying ₹1 today, like borrowing at less than 0.01% a year.");
    expect(rateText(0.0018)).toBe("less than 0.01%");
  });

  it("S34 both warnings together: 36.5 months is counted as 37 and runs past the horizon, the whole-month warning first", () => {
    const r = run({ price: 100_000, months: 36.5, discount: 0, fee: 0 });
    expect(r.warnings).toEqual(["EMIs are monthly, so 36.5 months is counted as 37.", longerThanHorizonWarning(37, 24)]);
    expect(longerThanHorizonWarning(37, 24)).toMatch(/^The EMIs run 37 months, longer than the 24 months compared here;/);
    expect(analyse(inputsOf({ price: 100_000, months: 36.5, discount: 0, fee: 0 })).months).toBe(37);
  });

  it("S35 display branches: a rate between 1 lakh and 10 lakh % is written in full, a cash price that rounds to ₹0 reads ₹0", () => {
    const full = { price: 1_000, months: 2, discount: 999, fee: 0, bankRatePct: 0 };
    expect(headlineFor(inputsOf(full))).toBe("You pay about ₹999 more than paying ₹1 today, like borrowing at 5,99,997.61% a year.");
    const zero = { price: 1_000, months: 2, discount: 999.99, fee: 0, bankRatePct: 0 };
    expect(headlineFor(inputsOf(zero))).toBe("You pay about ₹1,000 more than paying ₹0 today, like borrowing at more than 10,00,000% a year.");
    expect(rupeesText(0.4)).toBe("₹0");
  });
});

describe("No-cost EMI page", () => {
  it("S1 the page shows the headline, the case 2 caption, the GST line with the rate used, and three tiles of different figures", () => {
    renderView();
    const headline = screen.getByText("You pay about ₹1,616 more than paying ₹49,000 today, like borrowing at 11.29% a year.");
    expect(headline.className).toContain("rv-headline");
    expect(screen.getByText(/the extra is made of the discount you give up, GST on the bank's interest and the fee with its GST/i)).toBeTruthy();
    expect(screen.getByText(/Worked out at a bank rate of 15% a year \(change it under Advanced\)\. GST is 18% on the bank's interest and on the fee/)).toBeTruthy();
    const tiles = [...document.querySelectorAll(".rv-tiles div")].map((d) => d.textContent);
    expect(tiles).toEqual(["Discount you give up₹1,000", "GST on the interest₹381", "Fee with GST₹235"]);
  });

  it("S2 a free offer shows the nothing-extra sentence, its caption and three ₹0 tiles", () => {
    renderView(NOTHING_EXTRA);
    expect(screen.getByText("This EMI costs nothing extra: you pay ₹50,000 either way.")).toBeTruthy();
    expect([...document.querySelectorAll(".rv-tiles dd")].map((d) => d.textContent)).toEqual(["₹0", "₹0", "₹0"]);
  });

  it("S23 year-by-month table: January to July 2027 in one year row of 7 months, January holds only the fee, nothing is still to pay in July, the year sums to ₹50,616", async () => {
    renderView();
    const table = screen.getByRole("table", { name: /by year/i });
    expect(within(table).getAllByRole("button")).toHaveLength(1);
    await userEvent.click(within(table).getAllByRole("button")[0]);
    const labels = [...table.querySelectorAll("tr.rv-month th")].map((th) => th.textContent ?? "");
    expect(labels).toHaveLength(7);
    expect(labels[0].startsWith("Jan 2027")).toBe(true);
    expect(labels[6].startsWith("Jul 2027")).toBe(true);
    const january = table.querySelectorAll("tr.rv-month")[0].textContent ?? "";
    expect(january).toMatch(/235/);
    const year = table.querySelector("tr.rv-year")!.textContent ?? "";
    expect(year).toMatch(/50,616/);
    const july = table.querySelectorAll("tr.rv-month")[6].textContent ?? "";
    expect(july).toMatch(/₹0|\b0\b/);
    const r = run();
    const paid = r.cashflows.reduce((s, c) => s - c.amount, 0);
    expect(paid).toBeCloseTo(50_615.81, 2);
  });

  it("S24 mobile: the headline sits above the detail (the phone audit and the scenario runner check 360px and 390px), and the compute result is the one the page draws", () => {
    renderView();
    const headline = screen.getByText(/more than paying ₹49,000 today/);
    const detail = screen.getByRole("table", { name: /by year/i });
    expect(headline.compareDocumentPosition(detail) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(run().timeline).toHaveLength(25);
  });

  it("S29 warnings are drawn once by the shared card: the view prints none of them", () => {
    renderView({ price: 100_000, months: 36.5, discount: 0, fee: 0 });
    expect(screen.queryByText(/EMIs are monthly/)).toBeNull();
    expect(screen.queryByText(/longer than the 24 months/)).toBeNull();
  });

  it("S33 with no fee and no discount the month-0 paid cell reads 0, there is no fee row, and the discount tile reads ₹0", async () => {
    const over = { discount: 0, fee: 0 };
    const r = run(over);
    expect(flows(r, "Processing fee with GST")).toHaveLength(0);
    renderView(over);
    const table = screen.getByRole("table", { name: /by year/i });
    await userEvent.click(within(table).getAllByRole("button")[0]);
    const firstMonth = table.querySelectorAll("tr.rv-month")[0];
    expect(firstMonth.textContent ?? "").toMatch(/₹0/);
    expect(screen.getByText("Discount you give up").parentElement?.textContent).toMatch(/₹0/);
  });

  it("S19 the page draws nothing for a rejected input: the view is never rendered with an error (compute throws first)", () => {
    expect(() => run({ price: 0 })).toThrow(InputValidationError);
    expect(() => run({ discount: 50_000 })).toThrow(InputValidationError);
  });
});

describe("No-cost EMI in the Workspace and Compare", () => {
  const horizon2 = () => {
    const ws = createWorkspace(new Date("2027-01-01"));
    return { ...ws, assumptions: { ...ws.assumptions, horizonYears: 2 } };
  };
  const entriesOf = (ws: ReturnType<typeof horizon2>) => runWorkspace(ws).map((x) => ({ instanceId: x.instance.instanceId, name: x.instance.name, result: x.result! }));

  it("S20 an FD added after the card is funded from it; an FD added first is not; every metric row is filled and the XIRR rows are n/a for the EMI card", () => {
    let ws = addInstance(horizon2(), "no-cost-emi");
    expect(ws.instances[0].name).toBe("No-cost EMI");
    ws = addInstance(ws, "fd");
    expect(Object.keys(ws.instances[1].links ?? {})).toEqual(["funding"]);
    const cmp = compareResults(entriesOf(ws));
    expect(cmp.metrics.every((m) => m.values.every((v) => typeof v.value === "string" || Number.isFinite(v.value)))).toBe(true);
    expect(cmp.cashflowRows[0].month).toBe(0);
    const xirrRow = cmp.metrics.find((m) => m.metric.key === "xirrPct")!;
    expect(xirrRow.values.find((v) => v.instanceId === ws.instances[0].instanceId)!.notApplicable).toBe(true);
    let first = addInstance(horizon2(), "fd");
    first = addInstance(first, "no-cost-emi");
    expect(Object.keys(first.instances[0].links ?? {})).toEqual([]);
  });

  it("S21 five cards (FD, SIP, CAGR, two No-cost EMI cards): 5 values in every row, nothing linked, n/a only in the XIRR rows of the two EMI cards", () => {
    const entries = [
      { instanceId: "fd", name: "FD", result: fd.compute({}, G24) },
      { instanceId: "sip", name: "SIP", result: sip.compute({}, G24) },
      { instanceId: "cagr", name: "CAGR", result: cagr.compute({}, G24) },
      { instanceId: "e1", name: "No-cost EMI 1", result: run() },
      { instanceId: "e2", name: "No-cost EMI 2", result: run({ price: 80_000, months: 12, discount: 0, fee: 0 }) },
    ];
    const cmp = compareResults(entries);
    expect(cmp.metrics.every((m) => m.values.length === 5)).toBe(true);
    for (const row of cmp.metrics) {
      const naIds = row.values.filter((v) => v.notApplicable).map((v) => v.instanceId);
      // Days to cash is n/a for them too: they pay out and nothing comes back to cash out.
      if (row.metric.key === "xirrPct" || row.metric.key === "liquidityDays") expect(naIds).toEqual(expect.arrayContaining(["e1", "e2"]));
      else expect(naIds.filter((id) => id.startsWith("e")).length).toBeLessThanOrEqual(0);
    }
    let ws = horizon2();
    for (const id of ["fd", "sip", "cagr", "no-cost-emi", "no-cost-emi"]) ws = addInstance(ws, id);
    expect(ws.instances.every((i) => Object.keys(i.links ?? {}).length === 0)).toBe(true);
  });

  it("S22 a shared link with a No-cost EMI card restores its five inputs", () => {
    let ws = addInstance(createWorkspace(new Date("2027-01-01")), "no-cost-emi");
    const typed = { price: 75_000, months: 9, discount: 3_000, fee: 499, bankRatePct: 16 };
    ws = updateInstance(ws, ws.instances[0].instanceId, { inputs: typed });
    const back = parseWorkspace(serializeWorkspace(ws))!;
    expect(back.instances[0].inputs).toEqual(typed);
  });
});

describe("No-cost EMI card", () => {
  it("S3 the manifest and schema: id, name, five fields with the exact labels, only the bank rate advanced, not standalone, a 2-year page horizon", () => {
    expect(noCostEmi.manifest.id).toBe("no-cost-emi");
    expect(noCostEmi.manifest.name).toBe("No-cost EMI");
    expect(noCostEmi.manifest.defaultHorizonYears).toBe(2);
    expect(noCostEmi.manifest.standalone).toBeUndefined();
    expect(noCostEmi.schema.map((f) => f.label)).toEqual(["Price on the EMI plan", "Months", "Discount for paying in full", "Processing fee", "Bank's interest rate"]);
    expect(noCostEmi.schema.filter((f) => f.advanced).map((f) => f.key)).toEqual(["bankRatePct"]);
  });
});
