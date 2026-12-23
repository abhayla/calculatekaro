import { buildStandardResult, cashflowAt, timelinePoint } from "../core/cashflow-math";
import { defaultsFor, defineCalculator } from "../core/schema-validation";
import type { BreakdownItem, Cashflow, GlobalAssumptions, InputSchema, InputValues, StandardResult, TimelinePoint } from "../core/types";
import {
  CAP_TOLERANCE_RUPEES, DAYS_PER_YEAR_OF_SERVICE, DIVISOR_COVERED, DIVISOR_NOT_COVERED, GRATUITY_CAP, MIN_SERVICE_MONTHS_FIXED_TERM,
  MIN_SERVICE_MONTHS_PERMANENT, MIN_WAGE_SHARE_OF_PAY, MONTHS_PER_YEAR, PART_YEAR_ROUNDING_MONTHS, RATES_AS_OF,
} from "./rules";

const schema: InputSchema = [
  { key: "basicPay", label: "Monthly basic + DA", type: "amount", unit: "INR", default: 60_000, min: 0, max: 10_000_000, help: "Basic pay plus dearness allowance, before any deduction. Not your total salary." },
  { key: "serviceSoFarYears", label: "Years of service so far", type: "duration", unit: "years", default: 5, min: 0, max: 50, help: "With this employer. Use decimals: 7 years 8 months is 7.67." },
  { key: "yearsToStay", label: "Years you will still work here", type: "duration", unit: "years", default: 5, min: 0, max: 50, help: "0 if you are leaving now. Gratuity is paid when you leave." },
  {
    key: "employer", label: "Your employer", type: "select", default: "covered",
    options: [{ value: "covered", label: "10 or more employees (covered by the Gratuity law)" }, { value: "small", label: "Fewer than 10 employees (not covered)" }],
    help: "Government employees are paid under pension rules and are not covered here.",
  },
  { key: "grossPay", label: "Total monthly pay (optional)", type: "amount", unit: "INR", default: null, optional: true, min: 0, max: 10_000_000, advanced: true, help: "Fixed monthly pay with all allowances, before deductions. Leave out bonus, incentives and reimbursements. The new labour code counts at least half of it as wages." },
  { key: "fixedTerm", label: "I am on a fixed-term contract", type: "toggle", default: false, advanced: true, help: "Gratuity starts after 1 year of service instead of 5." },
  { key: "raisePct", label: "Expected yearly raise in basic + DA", type: "percent", unit: "%", default: null, optional: true, min: 0, max: 50, advanced: true, help: "Gratuity uses your last pay. Leave blank for no raise." },
];

interface Plan {
  basic: number;
  gross: number;
  raise: number;
  soFarMonths: number;
  stayMonths: number;
  divisor: number;
  minMonths: number;
  covered: boolean;
  fixedTerm: boolean;
}

function planFrom(inputs: InputValues): Plan {
  const covered = inputs.employer !== "small";
  const fixedTerm = inputs.fixedTerm === true;
  return {
    basic: inputs.basicPay as number,
    gross: (inputs.grossPay as number | null) ?? 0,
    raise: 1 + ((inputs.raisePct as number | null) ?? 0) / 100,
    soFarMonths: Math.round((inputs.serviceSoFarYears as number) * MONTHS_PER_YEAR),
    stayMonths: Math.round((inputs.yearsToStay as number) * MONTHS_PER_YEAR),
    divisor: covered ? DIVISOR_COVERED : DIVISOR_NOT_COVERED,
    minMonths: fixedTerm ? MIN_SERVICE_MONTHS_FIXED_TERM : MIN_SERVICE_MONTHS_PERMANENT,
    covered,
    fixedTerm,
  };
}

const raiseFactor = (plan: Plan, month: number): number => Math.pow(plan.raise, Math.floor(month / MONTHS_PER_YEAR));
const wagesAt = (plan: Plan, month: number): number => Math.max(plan.basic, MIN_WAGE_SHARE_OF_PAY * plan.gross) * raiseFactor(plan, month);
const basicAt = (plan: Plan, month: number): number => plan.basic * raiseFactor(plan, month);
const serviceMonthsAt = (plan: Plan, month: number): number => plan.soFarMonths + month;
const isEligible = (plan: Plan, month: number): boolean => serviceMonthsAt(plan, month) >= plan.minMonths;

function yearsCounted(plan: Plan, month: number): number {
  const months = serviceMonthsAt(plan, month);
  const whole = Math.floor(months / MONTHS_PER_YEAR);
  return plan.covered && months % MONTHS_PER_YEAR > PART_YEAR_ROUNDING_MONTHS ? whole + 1 : whole;
}

const formulaAmountAt = (plan: Plan, month: number): number => (wagesAt(plan, month) * DAYS_PER_YEAR_OF_SERVICE) / plan.divisor * yearsCounted(plan, month);
const gratuityAt = (plan: Plan, month: number): number => (isEligible(plan, month) ? Math.min(formulaAmountAt(plan, month), GRATUITY_CAP) : 0);
const capBinds = (plan: Plan, month: number): boolean => isEligible(plan, month) && formulaAmountAt(plan, month) - GRATUITY_CAP > CAP_TOLERANCE_RUPEES;

/** Income tax on the gratuity paid at `month`: what exceeds the exemption (basic + DA based, up to ₹20 lakh) is taxed at the slab. */
function taxAt(plan: Plan, month: number, slabPct: number): number {
  if (!isEligible(plan, month)) return 0;
  const received = gratuityAt(plan, month);
  const exemptBase = (basicAt(plan, month) * DAYS_PER_YEAR_OF_SERVICE) / plan.divisor * yearsCounted(plan, month);
  const taxable = received - Math.min(received, GRATUITY_CAP, exemptBase);
  return Math.max(0, taxable) * (slabPct / 100);
}

const unit = (n: number, word: string): string => `${n} ${word}${n === 1 ? "" : "s"}`;

function serviceText(months: number): string {
  if (months <= 0) return "no service yet";
  const years = Math.floor(months / MONTHS_PER_YEAR);
  const rest = months % MONTHS_PER_YEAR;
  return [years > 0 ? unit(years, "year") : "", rest > 0 ? unit(rest, "month") : ""].filter(Boolean).join(" ");
}

const rupees = (n: number): string => `₹${Math.round(n).toLocaleString("en-IN")}`;

/** The one-sentence answer above the detail. */
export function headlineFor(inputs: InputValues, globals: GlobalAssumptions): string {
  void globals;
  const plan = planFrom({ ...defaultsFor(schema), ...inputs });
  const exit = plan.stayMonths;
  if (wagesAt(plan, 0) <= 0) return "Enter your monthly basic + DA to see your gratuity";
  const when = exit === 0 ? "now" : "then";
  if (!isEligible(plan, exit)) {
    const have = exit === 0 ? "you have" : "you will have";
    const needed = plan.fixedTerm ? "1 year" : "5 years";
    const months = serviceMonthsAt(plan, exit);
    const haveText = months <= 0 ? `${have} no service yet` : `${have} ${serviceText(months)} of service`;
    return `No gratuity if you leave ${when}: ${haveText} and need ${needed}.`;
  }
  return `You get ${rupees(gratuityAt(plan, exit))} gratuity ${exit === 0 ? "if you leave now" : "when you leave"}.`;
}

function inflowLabel(plan: Plan, inflowMonth: number, horizon: number): string {
  if (wagesAt(plan, 0) <= 0) return "Gratuity";
  if (plan.stayMonths > horizon && isEligible(plan, horizon)) return "Gratuity if you left at the end of the horizon";
  if (!isEligible(plan, inflowMonth)) return "Gratuity (not eligible yet)";
  return "Gratuity";
}

function timelineFor(plan: Plan, globals: GlobalAssumptions): TimelinePoint[] {
  const lastMove = Math.min(plan.stayMonths, globals.horizonMonths);
  return Array.from({ length: globals.horizonMonths + 1 }, (_, m) => timelinePoint(globals, m, gratuityAt(plan, Math.min(m, lastMove))));
}

function breakdownFor(plan: Plan, globals: GlobalAssumptions): BreakdownItem[] {
  const exit = plan.stayMonths;
  const items: BreakdownItem[] = [
    { key: "wages", label: "Pay counted as wages when you leave", value: wagesAt(plan, exit), format: "inr" },
    { key: "service", label: "Service when you leave", value: serviceText(serviceMonthsAt(plan, exit)), format: "text" },
    { key: "yearsCounted", label: "Years counted in the formula", value: yearsCounted(plan, exit), format: "number" },
  ];
  if (capBinds(plan, exit)) items.push({ key: "formulaAmount", label: "Formula amount before the ₹20 lakh cap", value: formulaAmountAt(plan, exit), format: "inr" });
  items.push({
    key: "tax", label: "Tax on this gratuity", value: taxAt(plan, exit, globals.taxSlabPct), format: "inr",
    note: `Rates as of ${RATES_AS_OF}. Income-tax Act 2025 section 19; Code on Social Security 2020 section 53; estimate, not tax advice`,
  });
  return items;
}

function warningsFor(plan: Plan, horizon: number): string[] {
  const warnings: string[] = [];
  if (capBinds(plan, plan.stayMonths)) warnings.push("The formula gives more than the legal maximum of ₹20 lakh, so ₹20 lakh is shown. Anything above it is your employer's choice.");
  if (plan.stayMonths > horizon) warnings.push("You leave after the horizon, so the cashflows and chart show what you would get if you left at the end of the horizon.");
  return warnings;
}

function compute(inputs: InputValues, globals: GlobalAssumptions): StandardResult {
  const plan = planFrom(inputs);
  const inflowMonth = Math.min(plan.stayMonths, globals.horizonMonths);
  const received = gratuityAt(plan, inflowMonth);
  const tax = taxAt(plan, inflowMonth, globals.taxSlabPct);
  const label = inflowLabel(plan, inflowMonth, globals.horizonMonths);
  const cashflow: Cashflow = cashflowAt(globals, inflowMonth, received, label, "exit");
  return buildStandardResult({
    calculatorId: "gratuity",
    globals,
    cashflows: [cashflow],
    afterTaxCashflows: [cashflowAt(globals, inflowMonth, received - tax, `${label} (after tax)`, "exit")],
    timeline: timelineFor(plan, globals),
    liquidityDays: 30,
    risk: "low",
    warnings: warningsFor(plan, globals.horizonMonths),
    breakdown: breakdownFor(plan, globals),
  });
}

export default defineCalculator({
  manifest: {
    id: "gratuity", name: "Gratuity", category: "Tax", version: "1.0.0", icon: "🎁",
    blurb: "How much gratuity will I get when I leave my job?", defaultHorizonYears: 10,
  },
  schema,
  compute,
});
