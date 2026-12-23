import { buildStandardResult, cashflowAt, timelinePoint } from "../core/cashflow-math";
import { defaultsFor, defineCalculator } from "../core/schema-validation";
import type { Cashflow, GlobalAssumptions, InputSchema, InputValues, StandardResult, TimelinePoint } from "../core/types";
import { cagrText, MAX_SHOWN_RATE, percentText } from "./format";

const schema: InputSchema = [
  { key: "startValue", label: "Start value", type: "amount", unit: "INR", default: 100_000, min: 1, max: 1_000_000_000, help: "What your money was worth at the start." },
  { key: "endValue", label: "End value", type: "amount", unit: "INR", default: 200_000, min: 0, max: 10_000_000_000, help: "What it is worth now, or at the end." },
  { key: "periodYears", label: "Period", type: "duration", unit: "years", default: 5, min: 0.25, max: 50, help: "How many years it took. Use decimals: 0.5 is 6 months." },
];

const MIN_CASHFLOW_MONTHS = 3;
const DAYS_PER_YEAR = 365;
const MS_PER_DAY = 86_400_000;

interface Plan {
  start: number;
  end: number;
  years: number;
}

function planFrom(inputs: InputValues): Plan {
  const typed = { ...defaultsFor(schema), ...inputs };
  return { start: typed.startValue as number, end: typed.endValue as number, years: typed.periodYears as number };
}

/** The exact yearly growth rate in percent for the typed numbers; an end value of 0 is a total loss, −100. */
export function cagrPct(inputs: InputValues): number {
  const { start, end, years } = planFrom(inputs);
  if (end === 0) return -100;
  return (Math.pow(end / start, 1 / years) - 1) * 100;
}

/** The one-sentence answer above the detail. Cases are checked in this order. */
export function headlineFor(inputs: InputValues): string {
  const { end } = planFrom(inputs);
  const rate = cagrPct(inputs);
  if (end === 0) return "Your money fell to zero.";
  if (rate > MAX_SHOWN_RATE) return "Your money grew more than 10,00,000% a year.";
  if (Math.round(Math.abs(rate) * 100) === 0) return "Your money did not grow.";
  if (rate > 0) return `Your money grew ${percentText(rate)} a year.`;
  return `Your money shrank ${percentText(rate).replace("−", "")} a year.`;
}

const periodMonths = (years: number): number => Math.max(MIN_CASHFLOW_MONTHS, Math.floor(years * 12 + 0.5));

/** The smooth path from the start value to the end value over `months` whole months (a straight line down when the end value is 0). */
function valueOnLine(plan: Plan, month: number, months: number): number {
  if (month >= months) return plan.end;
  return plan.end === 0 ? plan.start * (1 - month / months) : plan.start * Math.pow(plan.end / plan.start, month / months);
}

/** Exact XIRR of the two flows (start out, exit in), in percent, capped at the largest rate the page spells out. */
function exactXirrPct(start: number, exit: number, startDate: string, exitDate: string): number {
  if (exit === 0) return -100;
  const days = (Date.parse(exitDate) - Date.parse(startDate)) / MS_PER_DAY;
  const rate = (Math.pow(exit / start, DAYS_PER_YEAR / days) - 1) * 100;
  return Math.min(rate, MAX_SHOWN_RATE);
}

function periodWarnings(months: number, horizon: number): string[] {
  if (months > horizon) return [`This period is ${months} months, but you are comparing over ${horizon} months, so the figures stop at month ${horizon} on the same growth line.`];
  if (months < horizon) return [`This period ended at month ${months}, before the ${horizon} months you are comparing. The end value is kept as it is (not invested again) until month ${horizon}.`];
  return [];
}

function compute(inputs: InputValues, globals: GlobalAssumptions): StandardResult {
  const plan = planFrom(inputs);
  const months = periodMonths(plan.years);
  const horizon = globals.horizonMonths;
  const exitMonth = Math.min(months, horizon);
  const exitAmount = valueOnLine(plan, exitMonth, months);
  const flows = (): Cashflow[] => [cashflowAt(globals, 0, -plan.start, "Start value"), cashflowAt(globals, exitMonth, exitAmount, "End value", "exit")];
  const timeline: TimelinePoint[] = Array.from({ length: horizon + 1 }, (_, m) => timelinePoint(globals, m, valueOnLine(plan, m, months)));

  const result = buildStandardResult({
    calculatorId: "cagr",
    globals,
    cashflows: flows(),
    afterTaxCashflows: flows(),
    timeline,
    liquidityDays: 3,
    risk: "medium",
    warnings: periodWarnings(months, horizon),
    breakdown: [
      { key: "cagr", label: "Growth a year (CAGR)", value: cagrText(cagrPct(inputs)), format: "text", note: "Before tax. The asset is not known, so no tax is deducted. Assumes the same growth every year." },
      { key: "totalGrowth", label: "Total growth over the period", value: (plan.end / plan.start - 1) * 100, format: "percent" },
      { key: "gain", label: "Gain over the full period", value: plan.end - plan.start, format: "inr", note: "Equals the net gain unless the period is longer than the horizon." },
    ],
  });
  const xirrPct = exactXirrPct(plan.start, exitAmount, result.cashflows[0].date, result.cashflows[1].date);
  result.summary.xirrPct = xirrPct;
  result.afterTax.summary.xirrPct = xirrPct;
  return result;
}

export default defineCalculator({
  manifest: {
    id: "cagr", name: "CAGR", category: "Investing", version: "1.0.0", icon: "📈",
    blurb: "What yearly growth rate is that?", defaultHorizonYears: 5,
  },
  schema,
  compute,
});
