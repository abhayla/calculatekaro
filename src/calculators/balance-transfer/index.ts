import { addMonthsIso, buildStandardResult, cashflowAt, timelinePoint } from "../core/cashflow-math";
import { defaultsFor, defineCalculator } from "../core/schema-validation";
import type { BreakdownItem, Cashflow, GlobalAssumptions, InputSchema, InputValues, StandardResult, TimelinePoint } from "../core/types";
import { inr, monthYear } from "../../lib/format";
import { durationText, newLoanBalance, planSwitch, type SwitchInputs, type SwitchPlan } from "./switch-math";

const schema: InputSchema = [
  { key: "loanOwed", label: "Loan still owed", type: "amount", unit: "INR", default: 5_000_000, min: 10_000, max: 1_000_000_000, help: "What you still owe the bank today, not the original loan." },
  { key: "yearsLeft", label: "Years left on your loan", type: "duration", unit: "years", default: 15, min: 0.5, max: 40, help: "Years remaining on your current loan, for example 7.5." },
  { key: "ratePct", label: "Rate you pay now", type: "percent", unit: "% p.a.", default: 9.5, min: 0, max: 30, help: "Yearly rate on your current loan." },
  { key: "newRatePct", label: "Rate on the new offer", type: "percent", unit: "% p.a.", default: 8.5, min: 0, max: 30, help: "Yearly rate the other bank offers." },
  { key: "switchCost", label: "Cost of switching", type: "amount", unit: "INR", default: 25_000, min: 0, max: 10_000_000, help: "Everything you pay to switch, in one number: processing fee, legal and valuation charges, stamp duty, and any closing charge on your current loan." },
  { key: "newYears", label: "Years on the new loan", type: "duration", unit: "years", default: null, optional: true, min: 0.5, max: 40, help: "Leave blank to keep the years you have left. A longer loan lowers the EMI but costs more in total." },
];

const typedInputs = (inputs: InputValues): SwitchInputs => {
  const merged = { ...defaultsFor(schema), ...inputs };
  return {
    loanOwed: Number(merged.loanOwed),
    yearsLeft: Number(merged.yearsLeft),
    ratePct: Number(merged.ratePct),
    newRatePct: Number(merged.newRatePct),
    switchCost: Number(merged.switchCost),
    newYears: merged.newYears === null || merged.newYears === undefined ? null : Number(merged.newYears),
  };
};

export const switchPlan = (inputs: InputValues): SwitchPlan => planSwitch(typedInputs(inputs));

const rupees = (value: number): string => inr(Math.abs(value));

/** The one sentence that answers "is it worth switching?". */
export function headlineFor(inputs: InputValues, startDate: string): string {
  const typed = typedInputs(inputs);
  const plan = planSwitch(typed);
  const saving = rupees(plan.saving);
  const emiChange = Math.round(Math.abs(plan.e1 - plan.e0));
  const cost = rupees(typed.switchCost);
  switch (plan.rule) {
    case 0: {
      const clause = `you pay ${saving} less in total because the new loan is ${durationText(plan.n0 - plan.n1)} shorter.`;
      return emiChange === 0 ? `You ${clause.slice(4)}` : `Your EMI rises by ${inr(emiChange)}, but ${clause}`;
    }
    case 1: {
      const month = plan.breakEvenMonth ?? 0;
      return `Switching saves you ${saving} in total. You get the ${cost} cost back after ${durationText(month)} (${monthYear(addMonthsIso(startDate, month))}).`;
    }
    case 2: return `Switching saves you ${saving} in total, and there is no cost to get back.`;
    case 3: {
      const clause = `switching costs you ${saving} more in total because the new loan runs ${durationText(plan.n1 - plan.n0)} longer.`;
      return emiChange === 0 ? `You pay ${saving} more in total because the new loan runs ${durationText(plan.n1 - plan.n0)} longer.` : `Your EMI falls by ${inr(emiChange)}, but ${clause}`;
    }
    case 4: return `Not worth it: the ${cost} cost is more than the ${rupees(plan.interestSaved)} of interest you would save, so you would lose ${saving}.`;
    case 5: return `Not worth it: you would pay ${saving} more in total.`;
    default: return "Switching makes no difference: you would pay the same in total.";
  }
}

/** The short notes under the headline that explain what is unusual about these numbers. */
export function captionsFor(inputs: InputValues): string[] {
  const typed = typedInputs(inputs);
  const plan = planSwitch(typed);
  const notes: string[] = [];
  if (plan.n1 > plan.n0) {
    const advice = typed.newRatePct < typed.ratePct ? " Leave the years blank to see the saving from the rate alone." : "";
    notes.push(`The new loan runs ${durationText(plan.n1 - plan.n0)} longer than the ${durationText(plan.n0)} you have left. That lowers the EMI but you pay interest for longer.${advice}`);
  } else if (plan.n1 < plan.n0) {
    notes.push(`The new loan is ${durationText(plan.n0 - plan.n1)} shorter than the ${durationText(plan.n0)} you have left.`);
  }
  if (typed.newRatePct >= typed.ratePct) notes.push("The new rate is not lower than the rate you pay now.");
  return notes;
}

function breakEvenText(plan: SwitchPlan, startDate: string): string {
  switch (plan.rule) {
    case 0: return "Not applicable: your EMI rises";
    case 1: return `${durationText(plan.breakEvenMonth ?? 0)} (${monthYear(addMonthsIso(startDate, plan.breakEvenMonth ?? 0))})`;
    case 2: return "No cost to get back";
    case 6: return "No real difference";
    default: return "Never: switching does not save money";
  }
}

function compute(values: InputValues, globals: GlobalAssumptions): StandardResult {
  const typed = typedInputs(values);
  const plan = planSwitch(typed);
  const horizon = globals.horizonMonths;
  const warnings: string[] = [];

  const cashflows: Cashflow[] = [];
  if (typed.switchCost > 0) cashflows.push(cashflowAt(globals, 0, -typed.switchCost, "Cost of switching"));
  for (let m = 1; m <= Math.min(plan.n1, horizon); m++) cashflows.push(cashflowAt(globals, m, -plan.e1, "EMI"));
  const outstanding = plan.n1 > horizon ? newLoanBalance(typed, plan.n1, plan.e1, horizon) : 0;
  if (outstanding > 0) {
    cashflows.push(cashflowAt(globals, horizon, -outstanding, "Outstanding loan closed at horizon", "exit"));
    warnings.push(`The loan runs ${durationText(plan.n1)}, longer than the ${durationText(horizon)} compared here; the balance is treated as paid off at that point so every card is settled on the same date. Loan-life figures below cover the full loan.`);
  }

  const timeline: TimelinePoint[] = [];
  for (let m = 0; m <= horizon; m++) {
    const balance = newLoanBalance(typed, plan.n1, plan.e1, m);
    timeline.push(timelinePoint(globals, m, balance > 0 ? -balance : 0));
  }

  const inrItem = (key: string, label: string, value: number): BreakdownItem => ({ key, label, value, format: "inr" });
  const breakdown: BreakdownItem[] = [
    inrItem("emiNow", "EMI now", plan.e0),
    inrItem("emiNew", "EMI after switching", plan.e1),
    inrItem("totalStay", "You pay in total if you stay", plan.stayTotal),
    inrItem("totalSwitch", "You pay in total if you switch", plan.switchTotal),
    inrItem("netSaving", "Saving from switching (minus means you lose)", plan.saving),
    inrItem("interestSaved", "Interest saved (before the cost)", plan.interestSaved),
    { key: "breakEven", label: "Cost recovered after", value: breakEvenText(plan, globals.startDate), format: "text" },
    ...(outstanding > 0 ? [inrItem("outstandingAtHorizon", "Balance at the compare horizon", outstanding)] : []),
    { key: "tax", label: "Tax impact", value: "None under the new regime", format: "text", note: "The interest and principal deductions for a home you live in exist only in the old tax regime." },
  ];

  return buildStandardResult({
    calculatorId: "balance-transfer",
    globals,
    cashflows,
    afterTaxCashflows: cashflows,
    timeline,
    liquidityDays: 0,
    risk: "low",
    warnings,
    breakdown,
  });
}

export default defineCalculator({
  manifest: { id: "balance-transfer", name: "Home Loan Balance Transfer", category: "Loans", version: "1.0.0", icon: "🔁", blurb: "Is it worth switching my home loan to a lower rate?", defaultHorizonYears: 15 },
  schema,
  compute,
});
