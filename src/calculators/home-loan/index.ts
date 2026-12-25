import { buildStandardResult, cashflowAt, timelinePoint } from "../core/cashflow-math";
import { defineCalculator } from "../core/schema-validation";
import type { BreakdownItem, Cashflow, GlobalAssumptions, InputSchema, InputValues, StandardResult, TimelinePoint } from "../core/types";
import { computeWithInvestment } from "./invest-result";
import { MAX_LOAN_MONTHS, durationText, summarizeLoan, type LoanParams, type PrepaymentMode } from "./schedule";

const MONTHS_PER_YEAR = 12;

export const homeLoanSchema: InputSchema = [
  { key: "loanAmount", label: "Loan amount", type: "amount", unit: "INR", default: 5_000_000, min: 0, max: 1_000_000_000, help: "The amount the bank lends, not the price of the home." },
  { key: "ratePct", label: "Interest rate", type: "percent", unit: "% p.a.", default: 8.75, min: 0, max: 30, help: "Yearly rate on the reducing balance, charged monthly." },
  { key: "tenureYears", label: "Loan tenure", type: "duration", unit: "years", default: 20, min: 1, max: 40 },
  { key: "yearlyPrepayment", label: "Extra money", type: "amount", unit: "INR", default: 100_000, min: 0, max: 1_000_000_000, help: "Paid on top of the EMI, once a year or every month as chosen next. Set 0 for none." },
  {
    key: "extraFrequency", label: "Extra money is paid", type: "select", default: "yearly",
    options: [{ value: "yearly", label: "Once a year (year end)" }, { value: "monthly", label: "Every month" }],
  },
  {
    key: "extraGoesTo", label: "Extra money goes to", type: "select", default: "prepay",
    options: [
      { value: "prepay", label: "Prepaying the loan" },
      { value: "prepayThenInvest", label: "Prepaying, then investing what the loan no longer takes" },
      { value: "invest", label: "Investing it (the loan runs its full term)" },
    ],
    help: "To compare prepaying with investing, add this card twice with the same numbers and pick the last two choices. Both then pay out the same money every month.",
  },
  { key: "investReturnPct", label: "Return on invested money", type: "percent", unit: "% p.a.", default: 12, min: -50, max: 50, showWhen: { key: "extraGoesTo", equals: ["prepayThenInvest", "invest"] }, help: "Yearly return of an equity fund; markets are not guaranteed. Gains are taxed at 12.5% above ₹1.25 lakh in the tax view." },
  {
    key: "prepaymentMode", label: "Prepayment reduces", type: "select", default: "tenure",
    options: [{ value: "tenure", label: "Tenure (EMI stays)" }, { value: "emi", label: "EMI (end date stays)" }],
    help: "A rate change follows the same choice: the tenure moves and the EMI stays, or the EMI moves and the end date stays.",
  },
  { key: "oneTimePrepayment", label: "One-time prepayment", type: "amount", unit: "INR", default: 0, min: 0, max: 1_000_000_000, advanced: true, help: "A single lump sum, for example a bonus." },
  { key: "oneTimePrepaymentAfterYears", label: "One-time prepayment after", type: "duration", unit: "years", default: 3, min: 0.25, max: 40, advanced: true },
  { key: "rateChangeAfterYears", label: "Rate changes after", type: "duration", unit: "years", default: 0, min: 0, max: 40, advanced: true, help: "0 means the rate never changes." },
  { key: "newRatePct", label: "New interest rate", type: "percent", unit: "% p.a.", default: 9.25, min: 0, max: 30, advanced: true, help: "Used only when a rate change is set above." },
];

export function toLoanParams(inputs: InputValues): LoanParams {
  return {
    loanAmount: inputs.loanAmount as number,
    ratePct: inputs.ratePct as number,
    tenureMonths: Math.round((inputs.tenureYears as number) * MONTHS_PER_YEAR),
    yearlyPrepayment: inputs.yearlyPrepayment as number,
    extraEveryMonth: inputs.extraFrequency === "monthly",
    mode: inputs.prepaymentMode as PrepaymentMode,
    oneTimePrepayment: inputs.oneTimePrepayment as number,
    oneTimePrepaymentMonth: Math.round((inputs.oneTimePrepaymentAfterYears as number) * MONTHS_PER_YEAR),
    newRatePct: inputs.newRatePct as number,
    rateChangeAfterMonths: Math.round((inputs.rateChangeAfterYears as number) * MONTHS_PER_YEAR),
  };
}

function compute(inputs: InputValues, globals: GlobalAssumptions): StandardResult {
  const params = toLoanParams(inputs);
  if (inputs.extraGoesTo !== "prepay") return computeWithInvestment(inputs, params, globals);
  const { plan, baseline, interestSaved, monthsSaved } = summarizeLoan(params);
  const horizon = globals.horizonMonths;
  const loanMonths = plan.rows.length;
  const warnings: string[] = [];

  const cashflows: Cashflow[] = [];
  const timeline: TimelinePoint[] = [timelinePoint(globals, 0, params.loanAmount > 0 ? -params.loanAmount : 0)];
  for (let m = 1; m <= horizon; m++) {
    const row = plan.rows[m - 1];
    if (row) {
      cashflows.push(cashflowAt(globals, m, -row.emi, "EMI"));
      if (row.prepayment > 0) cashflows.push(cashflowAt(globals, m, -row.prepayment, "Prepayment"));
    }
    timeline.push(timelinePoint(globals, m, row && row.closing > 0 ? -row.closing : 0));
  }
  const outstanding = loanMonths > horizon ? (horizon > 0 ? plan.rows[horizon - 1].closing : params.loanAmount) : 0;
  if (outstanding > 0) {
    cashflows.push(cashflowAt(globals, horizon, -outstanding, "Outstanding loan closed at horizon", "exit"));
    warnings.push(`The loan runs ${durationText(loanMonths)}, longer than the ${durationText(horizon)} compared here; the balance is treated as paid off at that point so every card is settled on the same date. Loan-life figures below cover the full loan.`);
  }
  if (cashflows.length === 0) cashflows.push(cashflowAt(globals, 0, 0, "No loan"));
  if (baseline.raisedEmi !== undefined) warnings.push(`After the rate rise the old EMI could not repay the loan within ${durationText(MAX_LOAN_MONTHS)}, so the EMI was raised to finish by then.`);
  else if (loanMonths > params.tenureMonths) warnings.push(`The rate rise stretches the loan to ${durationText(loanMonths)} because the EMI stays the same.`);

  const endsText = monthsSaved > 0 ? `${durationText(loanMonths)} (${durationText(monthsSaved)} early)` : durationText(loanMonths);
  const prepaid = plan.totalPrepaid > 0;
  const inrItem = (key: string, label: string, value: number): BreakdownItem => ({ key, label, value, format: "inr" });
  const breakdown: BreakdownItem[] = [
    inrItem("emi", "Monthly EMI", plan.firstEmi),
    ...(Math.abs(plan.lastEmi - plan.firstEmi) > 1 ? [inrItem("lastEmi", "EMI at the end", plan.lastEmi)] : []),
    { key: "loanEnds", label: "Loan is cleared in", value: endsText, format: "text" },
    ...(prepaid
      ? [
          inrItem("interestWithout", "Total interest without prepayment", baseline.totalInterest),
          inrItem("interestWith", "Total interest with prepayment", plan.totalInterest),
          inrItem("interestSaved", "Interest saved", interestSaved),
          inrItem("totalPrepaid", "Total prepaid", plan.totalPrepaid),
        ]
      : [inrItem("totalInterest", "Total interest", plan.totalInterest)]),
    ...(outstanding > 0 ? [inrItem("outstandingAtHorizon", "Balance at the compare horizon", outstanding)] : []),
    { key: "tax", label: "Tax impact", value: "None under the new regime", format: "text", note: "The interest and principal deductions for a home you live in exist only in the old tax regime." },
  ];

  return buildStandardResult({
    calculatorId: "home-loan",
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
  manifest: { id: "home-loan", name: "Home Loan", category: "Loans", version: "1.0.0", icon: "🏠", blurb: "What is my EMI, and what does prepaying save?" },
  schema: homeLoanSchema,
  compute,
});
