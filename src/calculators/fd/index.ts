import { buildStandardResult, cashflowAt, timelinePoint } from "../core/cashflow-math";
import { FD_TDS_PCT, FD_TDS_THRESHOLD } from "../core/tax-constants";
import { buildFundedResult } from "../core/funded-account";
import { inrWords } from "../../lib/format";
import { defineCalculator } from "../core/schema-validation";
import type { Cashflow, GlobalAssumptions, InputSchema, InputValues, StandardResult, TimelinePoint } from "../core/types";

const schema: InputSchema = [
  { key: "principal", label: "Deposit amount", type: "amount", unit: "INR", default: 1_000_000, min: 0, max: 1_000_000_000, help: "Lump sum placed in the FD on the start date." },
  { key: "ratePct", label: "Interest rate", type: "percent", unit: "% p.a.", default: 7.1, min: 0, max: 20, help: "Nominal annual rate quoted by the bank." },
  { key: "tenureYears", label: "FD tenure", type: "duration", unit: "years", default: 10, min: 0.25, max: 40, help: "If shorter than Years to look ahead the proceeds sit as cash (not reinvested); if longer, the FD is valued as accrued at the end of those years." },
  {
    key: "compounding", label: "Compounding", type: "select", default: "quarterly",
    options: [{ value: "monthly", label: "Monthly" }, { value: "quarterly", label: "Quarterly" }],
    help: "Only applies to cumulative FDs.",
  },
  {
    key: "payout", label: "Interest payout", type: "select", default: "cumulative",
    options: [{ value: "cumulative", label: "Cumulative (at maturity)" }, { value: "monthly", label: "Monthly payout" }],
  },
  {
    key: "funding", label: "Funded from another card", type: "series", accepts: ["monthlyNet"],
    replaces: ["principal", "tenureYears", "payout"],
    help: "Link to another card's monthly net cashflow: months it pays out are deposited here, months it receives are withdrawn.",
  },
];


function compoundingPeriodsPerYear(compounding: string): number {
  return compounding === "monthly" ? 12 : 4;
}

/** Accrued FD value after `months` (continuous within a compounding period so the timeline is smooth). */
function accruedValue(principal: number, ratePct: number, compounding: string, months: number): number {
  const periodsPerYear = compoundingPeriodsPerYear(compounding);
  const periodsElapsed = (months / 12) * periodsPerYear;
  return principal * Math.pow(1 + ratePct / 100 / periodsPerYear, periodsElapsed);
}

interface FdPlan {
  cashflows: Cashflow[];
  afterTaxCashflows: Cashflow[];
  timeline: TimelinePoint[];
  interestEarned: number;
  incomeTax: number;
  tdsDeducted: number;
  warnings: string[];
}

function planFd(inputs: InputValues, globals: GlobalAssumptions): FdPlan {
  const principal = inputs.principal as number;
  const ratePct = inputs.ratePct as number;
  const compounding = inputs.compounding as string;
  const monthlyPayout = inputs.payout === "monthly";
  const horizon = globals.horizonMonths;
  const tenureMonths = Math.max(1, Math.round((inputs.tenureYears as number) * 12));
  const endMonth = Math.min(tenureMonths, horizon);
  const taxRate = globals.taxSlabPct / 100;
  const warnings: string[] = [];
  if (tenureMonths > horizon) {
    warnings.push(`FD tenure (${tenureMonths} months) is longer than the horizon (${horizon} months); valued as accrued at the horizon with no premature-withdrawal penalty.`);
  } else if (tenureMonths < horizon) {
    warnings.push(`FD matures at month ${tenureMonths}, before the ${horizon}-month horizon; proceeds are held as cash and not reinvested.`);
  }

  const cashflows: Cashflow[] = [cashflowAt(globals, 0, -principal, "FD deposit")];
  const afterTaxCashflows: Cashflow[] = [cashflowAt(globals, 0, -principal, "FD deposit")];
  const timeline: TimelinePoint[] = [];
  let interestEarned = 0;
  let incomeTax = 0;

  if (monthlyPayout) {
    const monthlyInterest = (principal * ratePct) / 100 / 12;
    for (let m = 1; m <= endMonth; m++) {
      interestEarned += monthlyInterest;
      incomeTax += monthlyInterest * taxRate;
      cashflows.push(cashflowAt(globals, m, monthlyInterest, "Monthly interest"));
      afterTaxCashflows.push(cashflowAt(globals, m, monthlyInterest * (1 - taxRate), "Monthly interest (after tax)"));
    }
    cashflows.push(cashflowAt(globals, endMonth, principal, "Principal returned", "exit"));
    afterTaxCashflows.push(cashflowAt(globals, endMonth, principal, "Principal returned", "exit"));
    for (let m = 0; m <= horizon; m++) timeline.push(timelinePoint(globals, m, principal));
  } else {
    const maturityValue = accruedValue(principal, ratePct, compounding, endMonth);
    interestEarned = maturityValue - principal;
    incomeTax = interestEarned * taxRate;
    cashflows.push(cashflowAt(globals, endMonth, maturityValue, "Maturity proceeds", "exit"));
    afterTaxCashflows.push(cashflowAt(globals, endMonth, maturityValue - incomeTax, "Maturity proceeds (after tax)", "exit"));
    for (let m = 0; m <= horizon; m++) {
      timeline.push(timelinePoint(globals, m, accruedValue(principal, ratePct, compounding, Math.min(m, endMonth))));
    }
  }

  const yearsHeld = endMonth / 12;
  const yearlyInterest = yearsHeld > 0 ? interestEarned / yearsHeld : 0;
  const tdsDeducted = yearlyInterest > FD_TDS_THRESHOLD ? interestEarned * (FD_TDS_PCT / 100) : 0;
  return { cashflows, afterTaxCashflows, timeline, interestEarned, incomeTax, tdsDeducted, warnings };
}

function computeFunded(funding: number[], inputs: InputValues, globals: GlobalAssumptions): StandardResult {
  const periods = compoundingPeriodsPerYear(inputs.compounding as string);
  const effectiveAnnual = Math.pow(1 + (inputs.ratePct as number) / 100 / periods, periods) - 1;
  const taxRate = globals.taxSlabPct / 100;
  return buildFundedResult({
    calculatorId: "fd",
    globals,
    funding,
    openingLump: 0,
    monthlyRate: Math.pow(1 + effectiveAnnual, 1 / 12) - 1,
    liquidityDays: 3,
    risk: "low",
    taxOnGain: (gain) => gain * taxRate,
    warnings: ["Funded mode: runs as a recurring-deposit style account to the horizon; tenure, payout and the lump-sum deposit are ignored."],
    breakdown: [],
  });
}

function compute(inputs: InputValues, globals: GlobalAssumptions): StandardResult {
  if (Array.isArray(inputs.funding)) return computeFunded(inputs.funding as number[], inputs, globals);
  const plan = planFd(inputs, globals);
  return buildStandardResult({
    calculatorId: "fd",
    globals,
    cashflows: plan.cashflows,
    afterTaxCashflows: plan.afterTaxCashflows,
    timeline: plan.timeline,
    liquidityDays: 3,
    risk: "low",
    warnings: plan.warnings,
    breakdown: [
      { key: "interestEarned", label: "Interest earned (pre-tax)", value: plan.interestEarned, format: "inr" },
      { key: "incomeTax", label: "Income tax on interest", value: plan.incomeTax, format: "inr", note: `At the ${globals.taxSlabPct}% slab; TDS is only an advance adjusted against this.` },
      { key: "tdsDeducted", label: "TDS deducted by bank (advance)", value: plan.tdsDeducted, format: "inr", note: `${FD_TDS_PCT}% when yearly interest exceeds ₹${FD_TDS_THRESHOLD.toLocaleString("en-IN")}.` },
      { key: "payout", label: "Interest handling", value: inputs.payout === "monthly" ? "Paid out monthly" : `Compounded ${inputs.compounding}`, format: "text" },
    ],
  });
}

export default defineCalculator({
  manifest: { id: "fd", name: "Fixed Deposit", category: "Investing", version: "1.0.0", icon: "🏦", barWords: "you have", blurb: "What will my FD be worth at maturity?" },
  schema,
  compute,
  shareAnswer: (inputs, result) => ({
    question: `${inrWords(inputs.principal as number)} for ${inputs.tenureYears} years at ${inputs.ratePct}%`,
    answer: inrWords(result.summary.finalValue),
    note: `you put in ${inrWords(result.summary.totalInvested)} · before tax`,
  }),
});

