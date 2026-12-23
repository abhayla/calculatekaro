import { buildStandardResult, cashflowAt, timelinePoint } from "../core/cashflow-math";
import { defaultsFor, defineCalculator } from "../core/schema-validation";
import type { Cashflow, GlobalAssumptions, InputSchema, InputValues, StandardResult, TimelinePoint } from "../core/types";
import { inr } from "../../lib/format";
import {
  DEFAULT_APPLIES_FROM, DEFAULT_DA_PCT, DEFAULT_FITMENT, DEFAULT_PAID_FROM, ESTIMATE_AS_OF, LONG_ARREARS_MONTHS,
  REVIEW_BY_ISO, REVIEW_BY_TEXT, SAME_PAY_TOLERANCE_RUPEES,
} from "./constants";

const schema: InputSchema = [
  { key: "currentBasic", label: "Current basic pay", type: "amount", unit: "INR", default: 35_400, min: 0, max: 1_000_000, help: "Basic pay a month from your payslip, before DA and allowances." },
  { key: "fitment", label: "Fitment factor", type: "percent", unit: "×", default: DEFAULT_FITMENT, min: 1, max: 5, help: "Not announced yet. 1.83 is a widely quoted estimate, 2.57 was the 7th Pay factor. Type your own." },
  { key: "daNow", label: "DA you get now", type: "percent", unit: "%", default: DEFAULT_DA_PCT, min: 0, max: 200, help: "Dearness allowance as % of basic. It was 63% from July 2026 and restarts at 0% on the new basic." },
  { key: "paidFrom", label: "New pay starts being paid from", type: "date", default: DEFAULT_PAID_FROM, help: "When the revised pay first reaches your bank. Not decided; the month and year are what count." },
  { key: "appliesFrom", label: "Revised pay applies from", type: "date", default: DEFAULT_APPLIES_FROM, advanced: true, help: "The month the new pay is owed from (1 Jan 2026 is expected, not notified). Arrears run from here to the month before it is paid." },
];

export interface Figures {
  payNow: number;
  newPay: number;
  /** Extra pay a month, never negative. */
  extra: number;
  risePct: number;
  arrearsMonths: number;
  arrears: number;
  /** The new pay would be lower than the pay now by the tolerance or more. */
  belowBreakEven: boolean;
}

const roundPaise = (n: number): number => Math.sign(n) * (Math.round(Math.abs(n) * 100) / 100);
const monthIndex = (iso: string): number => Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7));
const withDefaults = (inputs: InputValues): InputValues => ({ ...defaultsFor(schema), ...inputs });

/** The numbers behind everything on the page, from the typed inputs alone (no horizon, start date or slab). */
export function figuresFor(inputs: InputValues): Figures {
  const v = withDefaults(inputs);
  const basic = v.currentBasic as number;
  const payNow = basic * (1 + (v.daNow as number) / 100);
  const newPay = basic * (v.fitment as number);
  const difference = roundPaise(newPay - payNow);
  const extra = difference >= SAME_PAY_TOLERANCE_RUPEES ? difference : 0;
  const arrearsMonths = Math.max(0, monthIndex(v.paidFrom as string) - monthIndex(v.appliesFrom as string));
  return {
    payNow, newPay, extra,
    risePct: payNow > 0 ? (extra / payNow) * 100 : 0,
    arrearsMonths,
    arrears: extra * arrearsMonths,
    belowBreakEven: difference <= -SAME_PAY_TOLERANCE_RUPEES,
  };
}

function risePctText(pct: number): string {
  for (const digits of [1, 2]) {
    const text = pct.toFixed(digits);
    if (Number(text) > 0) return `${text}%`;
  }
  return "less than 0.01%";
}

/** The one sentence above the detail. */
export function headlineFor(inputs: InputValues): string {
  const v = withDefaults(inputs);
  if (v.currentBasic === 0) return "Enter your basic pay";
  const f = figuresFor(inputs);
  if (f.extra === 0) return "At this fitment factor your pay would not rise.";
  const raise = `You could get about ${inr(f.extra)} (${risePctText(f.risePct)}) more every month`;
  return f.arrearsMonths > 0 ? `${raise}, plus about ${inr(f.arrears)} arrears.` : `${raise}.`;
}

/** The estimate caption; it changes once the Commission's report was due and the page has not been re-checked. */
export function captionFor(todayIso: string): string {
  const start = "Estimate only. The fitment factor, the start date and the payment date are not decided.";
  return todayIso > REVIEW_BY_ISO
    ? `${start} Rates as of ${ESTIMATE_AS_OF}; this estimate may be out of date because the Commission's report was due on ${REVIEW_BY_TEXT}.`
    : `${start} Rates as of ${ESTIMATE_AS_OF}; check again by ${REVIEW_BY_TEXT}, when the Commission's report is due.`;
}

const WARNING_BELOW = "This fitment factor gives less than your pay now (basic plus DA), so no rise is shown.";
const WARNING_AFTER = "The new pay starts after this period, so no extra pay is counted in it.";
const WARNING_LONG = `That is more than ${LONG_ARREARS_MONTHS / 12} years of arrears; check the two dates.`;

function paymentCashflows(inputs: InputValues, globals: GlobalAssumptions, f: Figures, paymentMonth: number): Cashflow[] {
  const flows: Cashflow[] = [];
  if (f.extra > 0 && paymentMonth < globals.horizonMonths) {
    if (f.arrearsMonths > 0) flows.push(cashflowAt(globals, paymentMonth, f.arrears, "Arrears"));
    for (let m = paymentMonth; m < globals.horizonMonths; m++) flows.push(cashflowAt(globals, m, f.extra, "Extra monthly pay"));
  }
  if (flows.length > 0) return flows;
  const noRiseAtAll = f.extra === 0 || (withDefaults(inputs).currentBasic as number) === 0;
  return [cashflowAt(globals, 0, 0, noRiseAtAll ? "No extra pay" : "No extra pay in this period")];
}

function cumulativeTimeline(flows: Cashflow[], globals: GlobalAssumptions): TimelinePoint[] {
  const points: TimelinePoint[] = [];
  let total = 0;
  for (let m = 0; m <= globals.horizonMonths; m++) {
    total += flows.filter((c) => c.month === m).reduce((s, c) => s + c.amount, 0);
    points.push(timelinePoint(globals, m, total));
  }
  return points;
}

function warningsFor(f: Figures, paymentMonth: number, globals: GlobalAssumptions): string[] {
  const warnings: string[] = [];
  if (f.belowBreakEven) warnings.push(WARNING_BELOW);
  if (f.extra > 0 && paymentMonth >= globals.horizonMonths) warnings.push(WARNING_AFTER);
  if (f.extra > 0 && f.arrearsMonths > LONG_ARREARS_MONTHS) warnings.push(WARNING_LONG);
  return warnings;
}

function compute(inputs: InputValues, globals: GlobalAssumptions): StandardResult {
  const f = figuresFor(inputs);
  const paidFrom = inputs.paidFrom as string;
  const paymentMonth = Math.max(0, monthIndex(paidFrom) - monthIndex(globals.startDate));
  const cashflows = paymentCashflows(inputs, globals, f, paymentMonth);
  const keep = 1 - globals.taxSlabPct / 100;
  const afterTaxCashflows = cashflows.map((c) => ({ ...c, amount: c.amount * keep, label: `${c.label} (after tax)` }));
  const received = cashflows.reduce((s, c) => s + c.amount, 0);
  const estimateNote = `Estimate: the fitment factor is not announced. Rates as of ${ESTIMATE_AS_OF}.`;
  return buildStandardResult({
    calculatorId: "eighth-pay",
    globals,
    cashflows,
    afterTaxCashflows,
    timeline: cumulativeTimeline(cashflows, globals),
    liquidityDays: 0,
    risk: "medium",
    warnings: warningsFor(f, paymentMonth, globals),
    breakdown: [
      { key: "payNow", label: "Pay now (basic + DA)", value: f.payNow, format: "inr" },
      { key: "newBasic", label: "New basic pay", value: f.newPay, format: "inr" },
      { key: "extra", label: "Extra pay every month", value: f.extra, format: "inr", note: estimateNote },
      { key: "risePct", label: "Rise in pay", value: f.risePct, format: "percent" },
      { key: "arrearsMonths", label: "Months of arrears", value: f.arrearsMonths, format: "number" },
      { key: "arrears", label: "Arrears (one payment)", value: f.arrears, format: "inr", note: "Worked at today's DA; real arrears are likely a little lower." },
      { key: "totalInPeriod", label: "Total extra pay in this period", value: received, format: "inr" },
    ],
  });
}

export default defineCalculator({
  manifest: {
    id: "eighth-pay", name: "8th Pay Commission", category: "Tax", version: "1.0.0", icon: "🏛️",
    blurb: "How much more pay and arrears the 8th Pay Commission could bring (estimate).", defaultHorizonYears: 10,
  },
  schema,
  compute,
});
