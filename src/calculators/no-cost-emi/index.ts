import { buildStandardResult, cashflowAt, timelinePoint } from "../core/cashflow-math";
import { GST_FINANCIAL_SERVICES } from "../core/gst-constants";
import { defaultsFor, defineCalculator } from "../core/schema-validation";
import { InputValidationError, type Cashflow, type GlobalAssumptions, type InputError, type InputSchema, type InputValues, type StandardResult, type TimelinePoint } from "../core/types";
import { dayText, rateText, rupeesText } from "./format";

const schema: InputSchema = [
  { key: "price", label: "Price on the EMI plan", type: "amount", unit: "INR", default: 50_000, min: 1, max: 100_000_000, help: "The total of all the EMIs at checkout, before any fee. If you only see the monthly EMI, multiply it by the months." },
  { key: "months", label: "Months", type: "duration", unit: "months", default: 6, min: 2, max: 60, help: "How many monthly EMIs, for example 6." },
  { key: "discount", label: "Discount for paying in full", type: "amount", unit: "INR", default: 1_000, min: 0, max: 100_000_000, help: "How much less you would pay if you paid in full today. Type 0 if the price is the same. This is not the \"No Cost EMI discount\" line shown at checkout." },
  { key: "fee", label: "Processing fee", type: "amount", unit: "INR", default: 199, min: 0, max: 100_000_000, help: "The one-time fee on the EMI plan, before GST. Type 0 if there is none." },
  { key: "bankRatePct", label: "Bank's interest rate", type: "percent", unit: "% p.a.", default: 15, min: 0, max: 36, advanced: true, help: "The yearly interest the bank charges, shown next to the plan. On card EMIs GST is charged on this interest. Type 0 if the offer says no interest at all, or GST does not apply to it." },
];

const GST = GST_FINANCIAL_SERVICES.ratePct / 100;
const MONTHS_PER_YEAR = 12;
const BISECTION_START = 0.01;
const BISECTION_NARROW = 1e-12;
const BISECTION_LIMIT = 400;
const LIQUIDITY_DAYS = 0;
const DISCOUNT_MESSAGE = "must be less than the price on the EMI plan";
const FEE_MESSAGE = "with GST must be less than the price you would pay today";

/** The typed months counted to the nearest whole month, half up (6.5 is 7). */
export const countedMonths = (typedMonths: number): number => Math.floor(typedMonths + 0.5);

export interface Analysis {
  months: number;
  emi: number;
  loan: number;
  interest: number;
  /** GST on the interest of month k + 1, for k = 0 .. months − 1. */
  gstByMonth: number[];
  gstOnInterest: number;
  feeWithGst: number;
  cashPrice: number;
  extra: number;
  totalPaid: number;
  /** Nominal yearly rate in percent (monthly rate × 12 × 100). */
  nominalRatePct: number;
  effectiveRatePct: number;
}

interface Typed {
  price: number;
  months: number;
  discount: number;
  fee: number;
  bankRatePct: number;
}

function typedFrom(inputs: InputValues): Typed {
  const typed = { ...defaultsFor(schema), ...inputs };
  return { price: typed.price as number, months: typed.months as number, discount: typed.discount as number, fee: typed.fee as number, bankRatePct: typed.bankRatePct as number };
}

/** Cross-field rules, run only after the shared validation passed. The cash price is undefined until the discount is valid, so only one message shows at a time. */
function crossFieldProblems(typed: Typed): InputError[] {
  if (typed.discount >= typed.price) return [{ key: "discount", message: DISCOUNT_MESSAGE }];
  if (typed.fee * (1 + GST) >= typed.price - typed.discount) return [{ key: "fee", message: FEE_MESSAGE }];
  return [];
}

/** The loan the bank really lends: EMIs of price ÷ months discounted at the bank's monthly rate (exact for a tiny rate). */
function loanFor(emi: number, months: number, monthlyRate: number): number {
  if (monthlyRate === 0) return emi * months;
  return (emi * -Math.expm1(-months * Math.log1p(monthlyRate))) / monthlyRate;
}

/** Month k's payments are the EMI plus GST on that month's interest; the loan balance runs down by the EMI less the interest. */
function gstSchedule(loan: number, emi: number, months: number, monthlyRate: number): number[] {
  const gst: number[] = [];
  let balance = loan;
  for (let k = 0; k < months; k++) {
    const interest = balance * monthlyRate;
    gst.push(GST * interest);
    balance = balance + interest - emi;
  }
  return gst;
}

/** The monthly rate at which today's cash price (less the fee paid up front anyway) equals the stream of payments; found by bisection. */
function monthlyRateOfPayments(presentValue: number, emi: number, gstByMonth: number[]): number {
  const gap = (rate: number): number => gstByMonth.reduce((sum, gst, k) => sum + (emi + gst) / Math.pow(1 + rate, k + 1), 0) - presentValue;
  if (gap(0) <= 0) return 0;
  let low = 0;
  let high = BISECTION_START;
  while (gap(high) > 0) high *= 2;
  for (let step = 0; step < BISECTION_LIMIT && high - low > BISECTION_NARROW * high; step++) {
    const middle = (low + high) / 2;
    if (gap(middle) > 0) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

/** All the numbers behind the page, from typed inputs. Throws InputValidationError when the discount or the fee breaks a cross-field rule. */
export function analyse(inputs: InputValues): Analysis {
  const typed = typedFrom(inputs);
  const problems = crossFieldProblems(typed);
  if (problems.length > 0) throw new InputValidationError("no-cost-emi", problems);
  const months = countedMonths(typed.months);
  const emi = typed.price / months;
  const monthlyRate = typed.bankRatePct / 100 / MONTHS_PER_YEAR;
  const loan = loanFor(emi, months, monthlyRate);
  const interest = typed.price - loan;
  const gstByMonth = gstSchedule(loan, emi, months, monthlyRate);
  const gstOnInterest = gstByMonth.reduce((sum, g) => sum + g, 0);
  const feeWithGst = typed.fee * (1 + GST);
  const cashPrice = typed.price - typed.discount;
  const extra = typed.discount + gstOnInterest + feeWithGst;
  const rate = extra === 0 ? 0 : monthlyRateOfPayments(cashPrice - feeWithGst, emi, gstByMonth);
  return {
    months, emi, loan, interest, gstByMonth, gstOnInterest, feeWithGst, cashPrice, extra,
    totalPaid: feeWithGst + typed.price + gstOnInterest,
    nominalRatePct: rate * MONTHS_PER_YEAR * 100,
    effectiveRatePct: (Math.pow(1 + rate, MONTHS_PER_YEAR) - 1) * 100,
  };
}

const isFreeOffer = (typed: Typed): boolean => typed.discount === 0 && typed.fee === 0 && typed.bankRatePct === 0;

/** The one-sentence answer above the detail. */
export function headlineFor(inputs: InputValues): string {
  const typed = typedFrom(inputs);
  const a = analyse(inputs);
  if (isFreeOffer(typed)) return `This EMI costs nothing extra: you pay ${rupeesText(a.cashPrice)} either way.`;
  const amount = a.extra < 0.5 ? "less than ₹1" : `about ${rupeesText(a.extra)}`;
  return `You pay ${amount} more than paying ${rupeesText(a.cashPrice)} today, like borrowing at ${rateText(a.nominalRatePct)} a year.`;
}

/** The smaller line under the headline: what the extra is made of. */
export function captionFor(inputs: InputValues): string {
  if (isFreeOffer(typedFrom(inputs))) return "No discount is given up, there is no fee and no interest is charged, so nothing is added to the price.";
  return "The EMIs add up to the full price, so the extra is made of the discount you give up, GST on the bank's interest and the fee with its GST (each is ₹0 when it does not apply).";
}

/** The always-shown line that names the bank rate used and the GST rule (rate and date come from the constants file). */
export function gstNoteFor(inputs: InputValues): string {
  const rule = GST_FINANCIAL_SERVICES;
  return `Worked out at a bank rate of ${typedFrom(inputs).bankRatePct}% a year (change it under Advanced). GST is ${rule.ratePct}% on the bank's interest and on the fee, as banks charge on card EMIs. Rule as of ${dayText(rule.checkedOn)}. Not tax advice.`;
}

export const wholeMonthsWarning = (typedMonths: number, counted: number): string => `EMIs are monthly, so ${typedMonths} months is counted as ${counted}.`;

export const longerThanHorizonWarning = (planMonths: number, horizonMonths: number): string =>
  `The EMIs run ${planMonths} months, longer than the ${horizonMonths} months compared here; the rest is settled at that point so every card ends on the same date. The extra shown covers the full plan.`;

function warningsFor(typedMonths: number, planMonths: number, horizon: number): string[] {
  const warnings: string[] = [];
  if (!Number.isInteger(typedMonths)) warnings.push(wholeMonthsWarning(typedMonths, planMonths));
  if (planMonths > horizon) warnings.push(longerThanHorizonWarning(planMonths, horizon));
  return warnings;
}

function paymentsOf(a: Analysis, globals: GlobalAssumptions): { flows: Cashflow[]; owedAfter: number[] } {
  const horizon = globals.horizonMonths;
  const flows: Cashflow[] = [];
  if (a.feeWithGst > 0) flows.push(cashflowAt(globals, 0, -a.feeWithGst, "Processing fee with GST"));
  const owedAfter = new Array<number>(Math.max(a.months, horizon) + 1).fill(0);
  let owed = 0;
  for (let k = a.months; k >= 1; k--) {
    owedAfter[k] = owed;
    owed += a.emi + a.gstByMonth[k - 1];
  }
  owedAfter[0] = owed;
  for (let k = 1; k <= Math.min(a.months, horizon); k++) {
    flows.push(cashflowAt(globals, k, -a.emi, "EMI"));
    if (a.gstByMonth[k - 1] > 0) flows.push(cashflowAt(globals, k, -a.gstByMonth[k - 1], "GST on interest"));
  }
  if (a.months > horizon) flows.push(cashflowAt(globals, horizon, -owedAfter[horizon], "Rest of the EMIs, settled at the horizon", "exit"));
  return { flows, owedAfter };
}

function compute(inputs: InputValues, globals: GlobalAssumptions): StandardResult {
  const typed = typedFrom(inputs);
  const a = analyse(inputs);
  const horizon = globals.horizonMonths;
  const { flows, owedAfter } = paymentsOf(a, globals);
  const timeline: TimelinePoint[] = Array.from({ length: horizon + 1 }, (_, m) => timelinePoint(globals, m, -owedAfter[m] || 0));

  return buildStandardResult({
    calculatorId: "no-cost-emi",
    globals,
    cashflows: flows,
    afterTaxCashflows: flows,
    timeline,
    liquidityDays: LIQUIDITY_DAYS,
    risk: "low",
    warnings: warningsFor(typed.months, a.months, horizon),
    breakdown: [
      { key: "extra", label: "What you pay extra", value: a.extra, format: "inr" },
      { key: "cashPrice", label: "Price if you pay today", value: a.cashPrice, format: "inr" },
      { key: "yearlyRate", label: "Equivalent yearly rate", value: rateText(a.nominalRatePct), format: "text", note: "Worked out like a bank's quoted loan rate: the monthly rate times 12." },
      { key: "effectiveRate", label: "Same rate as an effective yearly rate", value: rateText(a.effectiveRatePct), format: "text" },
      { key: "emi", label: "Monthly EMI", value: a.emi, format: "inr" },
      { key: "discountGivenUp", label: "Discount you give up", value: typed.discount, format: "inr" },
      { key: "gstInterest", label: "GST on the interest", value: a.gstOnInterest, format: "inr" },
      { key: "feeWithGst", label: "Fee with GST", value: a.feeWithGst, format: "inr" },
      { key: "bankInterest", label: "Interest the discount pays the bank", value: a.interest, format: "inr" },
      { key: "totalPaid", label: "Total you pay on the EMI plan", value: a.totalPaid, format: "inr" },
    ],
  });
}

export default defineCalculator({
  manifest: {
    id: "no-cost-emi", name: "No-cost EMI", category: "Loans", version: "1.0.0", icon: "🏷️",
    blurb: "What a no-cost EMI really costs you", defaultHorizonYears: 2,
  },
  schema,
  compute,
});
