import { buildStandardResult, cashflowAt, timelinePoint } from "../core/cashflow-math";
import { defaultsFor, defineCalculator } from "../core/schema-validation";
import type { Cashflow, GlobalAssumptions, InputSchema, InputValues, StandardResult, TimelinePoint } from "../core/types";
import { EMPLOYER_RETIREMENT_CAP, MAX_EMPLOYER_NPS_PCT, MAX_PROFESSIONAL_TAX, takeHome, type PfMode, type SalaryParams } from "./take-home";

/** Code on Wages (in force 21 Nov 2025): basic pay is expected to be at least this share of CTC. */
const WAGE_CODE_MIN_BASIC_PCT = 50;

export const salarySchema: InputSchema = [
  { key: "ctc", label: "Annual CTC", type: "amount", unit: "INR", default: 1_800_000, min: 100_000, max: 1_000_000_000, help: "Cost to company for the year, as in your offer letter." },
  { key: "basicPct", label: "Basic pay (% of CTC)", type: "percent", unit: "%", default: WAGE_CODE_MIN_BASIC_PCT, min: 10, max: 100, help: "PF, gratuity and employer NPS are worked out on basic pay. The Code on Wages expects at least 50%." },
  { key: "employerNpsPct", label: "Employer NPS (% of basic)", type: "percent", unit: "%", default: 0, min: 0, max: MAX_EMPLOYER_NPS_PCT, help: "Paid by the employer into your NPS account out of CTC. Up to 14% of basic is not taxed. 0 if your company does not offer it." },
  { key: "carLeaseMonthly", label: "Employer car lease and running cost a month", type: "amount", unit: "INR", default: 0, min: 0, max: 1_000_000, help: "0 if you have no company-leased car. The amount comes out of CTC before tax." },
  {
    key: "pfMode", label: "Provident fund", type: "select", default: "basic", advanced: true,
    options: [{ value: "basic", label: "12% of basic pay" }, { value: "ceiling", label: "On the ₹15,000 wage ceiling (₹1,800 a month)" }, { value: "none", label: "No PF" }],
    help: "You and the employer pay the same amount; the employer's share is inside CTC.",
  },
  { key: "gratuityInCtc", label: "Gratuity is counted inside CTC", type: "toggle", default: true, advanced: true, help: "About 4.81% of basic. It is paid only when you leave after 5 years." },
  { key: "professionalTax", label: "Professional tax a year", type: "amount", unit: "INR", default: 2_400, min: 0, max: MAX_PROFESSIONAL_TAX, advanced: true, help: "State levy, at most ₹2,500 a year." },
  { key: "carAbove1600cc", label: "Leased car engine is above 1.6 litres", type: "toggle", default: false, advanced: true, help: "Taxable value ₹7,000 a month, not ₹5,000." },
];

/** Engine parameters from the schema values (defaults fill gaps). */
export function salaryParams(inputs: InputValues): SalaryParams {
  const full = { ...defaultsFor(salarySchema), ...inputs };
  return {
    ctc: full.ctc as number,
    basicPct: full.basicPct as number,
    employerNpsPct: full.employerNpsPct as number,
    carLeaseMonthly: full.carLeaseMonthly as number,
    carAbove1600cc: full.carAbove1600cc === true,
    pfMode: full.pfMode as PfMode,
    gratuityInCtc: full.gratuityInCtc === true,
    professionalTax: full.professionalTax as number,
  };
}

function compute(inputs: InputValues, globals: GlobalAssumptions): StandardResult {
  const p = salaryParams(inputs);
  const t = takeHome(p);
  const horizon = globals.horizonMonths;

  // Salary is already after tax and is the same every month: one in-hand credit a month, no raise assumed.
  const cashflows: Cashflow[] = [];
  const timeline: TimelinePoint[] = [timelinePoint(globals, 0, 0)];
  for (let m = 1; m <= horizon; m++) {
    cashflows.push(cashflowAt(globals, m, t.takeHomeMonth, "In-hand salary"));
    timeline.push(timelinePoint(globals, m, t.takeHomeMonth * m));
  }

  const warnings: string[] = [];
  if (t.overAllocated) warnings.push("PF, gratuity, NPS and the car lease add up to more than the CTC. Lower one of them.");
  if (p.basicPct < WAGE_CODE_MIN_BASIC_PCT) warnings.push(`Basic pay is below ${WAGE_CODE_MIN_BASIC_PCT}% of CTC. The Code on Wages (in force 21 Nov 2025) expects at least ${WAGE_CODE_MIN_BASIC_PCT}%, so your employer may restructure it.`);
  if (t.retirementExcess > 0) warnings.push(`Employer PF and NPS together cross ₹${(EMPLOYER_RETIREMENT_CAP / 100_000).toFixed(1)} lakh a year; the excess is taxed as salary.`);

  const taxableBeforeDeduction = t.grossSalary + t.carPerquisite + t.retirementExcess;
  return buildStandardResult({
    calculatorId: "salary",
    globals,
    cashflows,
    afterTaxCashflows: cashflows.map((c) => ({ ...c })),
    timeline,
    liquidityDays: 0,
    risk: "low",
    warnings,
    breakdown: [
      { key: "takeHomeMonth", label: "In hand a month", value: t.takeHomeMonth, format: "inr" },
      { key: "takeHomeYear", label: "In hand a year", value: t.takeHomeYear, format: "inr" },
      { key: "grossSalary", label: "Gross salary (CTC less employer PF, gratuity, NPS, car lease)", value: t.grossSalary, format: "inr" },
      { key: "taxableIncome", label: "Taxable income after the standard deduction", value: t.tax.taxable, format: "inr" },
      { key: "incomeTax", label: "Income tax and cess", value: t.tax.totalTax, format: "inr" },
      { key: "employeePf", label: "Your PF contribution", value: t.employeePf, format: "inr" },
      { key: "retirement", label: "Going into PF and NPS a year (yours and employer's)", value: t.employeePf + t.employerPf + t.employerNps, format: "inr", note: "Not in hand, but it is your money." },
      { key: "taxRate", label: "Tax as a share of taxable salary", value: taxableBeforeDeduction > 0 ? (t.tax.totalTax / taxableBeforeDeduction) * 100 : 0, format: "percent" },
    ],
  });
}

export default defineCalculator({
  manifest: { id: "salary", name: "Salary Take-home", category: "Tax", version: "1.0.0", icon: "🧾", blurb: "What will my in-hand salary be from my CTC?", standalone: true, defaultHorizonYears: 1 },
  schema: salarySchema,
  compute,
});
