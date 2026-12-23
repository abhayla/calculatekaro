/** Turns the form's raw values into engine parameters. Shared by the compute function and the result view so both read the inputs identically. */

import { addMonthsIso } from "../core/cashflow-math";
import type { InputSchema, InputValues, RowValue } from "../core/types";
import { monthYear } from "../../lib/format";
import { buildPlan, evenPlan, monthsFromStart, planFromRows, planProblems, splitEachPayment, type BuilderPayment, type ConstructionMode, type PaymentSplit, type PlanRow, type UnderConstructionParams, type UnderConstructionPlan } from "./schedule";

const MONTHS_PER_YEAR = 12;
const MAX_PLAN_ROWS = 30;
const MAX_PRICE = 1_000_000_000;

export const underConstructionSchema: InputSchema = [
  { key: "price", label: "Flat price (builder's price, incl. GST)", type: "amount", unit: "INR", default: 10_000_000, min: 100_000, max: MAX_PRICE, help: "What the builder charges for the flat, GST included." },
  { key: "upfront", label: "Upfront payment from your pocket", type: "amount", unit: "INR", default: 2_000_000, min: 0, max: MAX_PRICE, help: "Paid before the bank pays anything; never part of the loan. With a builder's plan it is used up first." },
  { key: "stampDuty", label: "Stamp duty and registration", type: "amount", unit: "INR", default: 0, min: 0, max: MAX_PRICE, help: "Paid by you at booking, on top of the builder's price and never part of the loan. Leave 0 to ignore it." },
  { key: "sellAtEnd", label: "I plan to sell the flat at the end of the compare period", type: "toggle", default: false, help: "Off: no sale is counted, so no return can be worked out. On: the flat is sold on the last day of the compare period under Shared assumptions." },
  { key: "growthPct", label: "Expected yearly price growth", type: "percent", unit: "% p.a.", default: 0, min: -20, max: 30, showWhen: { key: "sellAtEnd", equals: true }, help: "Grows the builder's price each year from booking. 0 means it sells for the builder's price. Any loan still owed is repaid out of the sale." },
  { key: "possessionYears", label: "Possession after", type: "duration", unit: "years", default: 5, min: 0.25, max: 15, help: "Counted from the start date under Shared assumptions." },
  { key: "hasLoan", label: "Take a home loan", type: "toggle", default: true },
  { key: "ratePct", label: "Interest rate", type: "percent", unit: "% p.a.", default: 8.5, min: 0, max: 30, showWhen: { key: "hasLoan", equals: true }, help: "Yearly rate on the reducing balance, charged monthly." },
  { key: "tenureYears", label: "EMI years after possession", type: "duration", unit: "years", default: 20, min: 1, max: 30, showWhen: { key: "hasLoan", equals: true } },
  {
    key: "mode", label: "While the flat is being built", type: "select", default: "pre-emi", showWhen: { key: "hasLoan", equals: true },
    options: [
      { value: "pre-emi", label: "I pay interest only (pre-EMI)" },
      { value: "builder-pays", label: "Builder pays the interest" },
      { value: "full-emi", label: "I pay full EMI from the first payment" },
    ],
    help: "Pre-EMI is interest on the part of the loan the bank has paid out so far. With full EMI you repay principal from the start and the loan still ends the same number of years after possession.",
  },
  { key: "customPlan", label: "I have the builder's payment plan", type: "toggle", default: false, help: "Off: after the upfront payment, the rest is paid in equal slices at the start of every quarter until possession." },
  {
    key: "paymentPlan", label: "Builder's payment plan", type: "rows", showWhen: { key: "customPlan", equals: true }, maxRows: MAX_PLAN_ROWS, addLabel: "+ Add a row",
    help: "One row per stage, as the builder lists it. Type each stage's own %; the running total is worked out for you.",
    columns: [
      { key: "stage", label: "Stage", type: "text", default: "" },
      { key: "date", label: "Date the payment is due", type: "date" },
      { key: "pct", label: "This stage's % of the price", type: "percent", default: 0, min: 0, max: 100, runningTotal: true },
    ],
    default: [
      { stage: "On booking", date: "", pct: 10 },
      { stage: "On possession", date: "", pct: 90 },
    ],
  },
];

export interface ParsedInputs {
  params: UnderConstructionParams;
  /** The custom plan's rows with their dates turned into months from the start date; undefined when the even spread is used. */
  planRows?: PlanRow[];
  payments: BuilderPayment[];
  /** Yearly price growth when the user plans to sell at the end of the compare period; undefined when no sale is counted. */
  saleGrowthPct?: number;
  /** Plain-language problems with the typed values; empty when the plan can be calculated. */
  problems: { key: string; message: string }[];
}

/** "Jan 2032": the calendar month `offset` months after the start date. */
export function monthLabel(startDate: string, offset: number): string {
  return monthYear(addMonthsIso(startDate, offset));
}

function toPlanRows(rows: RowValue[], startDate: string): PlanRow[] {
  return rows.map((r) => ({
    stage: String(r.stage ?? ""),
    month: typeof r.date === "string" && r.date !== "" ? monthsFromStart(startDate, r.date) : Number.NaN,
    pct: typeof r.pct === "number" ? r.pct : Number.NaN,
  }));
}

export function parseInputs(inputs: InputValues, startDate: string): ParsedInputs {
  const price = inputs.price as number;
  const upfront = inputs.upfront as number;
  const possessionMonths = Math.max(1, Math.round((inputs.possessionYears as number) * MONTHS_PER_YEAR));
  const custom = inputs.customPlan === true;
  const planRows = custom ? toPlanRows(inputs.paymentPlan as RowValue[], startDate) : undefined;
  const problems: ParsedInputs["problems"] = [];
  if (upfront > price) problems.push({ key: "upfront", message: "cannot be more than the flat price" });
  if (planRows) for (const message of planProblems(planRows, possessionMonths, (m) => monthLabel(startDate, m))) problems.push({ key: "paymentPlan", message });
  const payments = planRows && problems.length === 0 ? planFromRows(price, planRows) : evenPlan(price, upfront, possessionMonths);
  return {
    params: {
      price,
      upfront,
      stampDuty: inputs.stampDuty as number,
      possessionMonths,
      hasLoan: inputs.hasLoan === true,
      ratePct: inputs.ratePct as number,
      tenureMonths: Math.round((inputs.tenureYears as number) * MONTHS_PER_YEAR),
      mode: inputs.mode as ConstructionMode,
      payments,
    },
    ...(planRows ? { planRows } : {}),
    payments,
    ...(inputs.sellAtEnd === true ? { saleGrowthPct: inputs.growthPct as number } : {}),
    problems,
  };
}

export interface PlanView {
  parsed: ParsedInputs;
  plan: UnderConstructionPlan;
  splits: PaymentSplit[];
}

export function planView(inputs: InputValues, startDate: string): PlanView {
  const parsed = parseInputs(inputs, startDate);
  return { parsed, plan: buildPlan(parsed.params), splits: splitEachPayment(parsed.payments, parsed.params.upfront, parsed.params.hasLoan) };
}
