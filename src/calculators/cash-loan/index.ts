import { buildStandardResult, cashflowAt, timelinePoint } from "../core/cashflow-math";
import { defineCalculator } from "../core/schema-validation";
import type { Cashflow, GlobalAssumptions, InputSchema, InputValues, StandardResult, TimelinePoint } from "../core/types";
import {
  CASH_LOAN_ACTORS,
  emi,
  gainTax,
  resolveActor,
  yearlyInterest,
  type AssetClass,
} from "../../lib/cash-vs-loan";

export const cashLoanSchema: InputSchema = [
  { key: "path", label: "Path to model", type: "select", default: "loan", options: [{ value: "cash", label: "Pay cash, invest the EMI as a SIP" }, { value: "loan", label: "Take the loan, keep the cash invested" }], help: "The result below always compares both paths. Add this card twice to chart them together or to compare two buyers." },
  { key: "loanAmount", label: "Price of what you are buying", type: "amount", unit: "INR", default: 2_500_000, min: 0, max: 1_000_000_000, help: "The money in question: paid in cash, or borrowed while the cash stays invested. The loan runs for the years set in 'Years to look ahead'." },
  { key: "loanRatePct", label: "Loan interest rate", type: "percent", unit: "% p.a.", default: 9, min: 0, max: 100 },
  { key: "expectedReturnPct", label: "Expected return on invested money", type: "percent", unit: "% p.a.", default: 10, min: 0, max: 100, help: "Nominal annual rate compounded monthly, as in the original Cash vs Loan tool." },
  { key: "assetClass", label: "Invested in", type: "select", default: "equity", options: [{ value: "equity", label: "Equity (LTCG 12.5%)" }, { value: "debt", label: "Debt fund (taxed at income rate)" }, { value: "fd", label: "Fixed deposit (taxed at income rate)" }] },
  { key: "actor", label: "Who is buying", type: "select", default: "sal", options: CASH_LOAN_ACTORS.map((a) => ({ value: a.id, label: a.name })), help: "Decides whether loan interest can be set off against income." },
];

const MONTHS_PER_YEAR = 12;

/** Whole loan/investment years the workspace horizon covers (the original tool floors to ≥ 1). */
export function tenureYearsOf(globals: GlobalAssumptions): number {
  return Math.max(1, Math.round(globals.horizonMonths / MONTHS_PER_YEAR));
}

interface PathPlan {
  cashflows: Cashflow[];
  timeline: TimelinePoint[];
  gross: number;
  contributed: number;
  tax: number;
  emiAmount: number;
  shieldRefunds: number;
  warnings: string[];
}

/** Replays the original engine's month-by-month maths so the module matches it exactly. */
function planPath(inputs: InputValues, globals: GlobalAssumptions): PathPlan {
  const horizon = globals.horizonMonths;
  const tenureYears = tenureYearsOf(globals);
  const months = tenureYears * MONTHS_PER_YEAR;
  const loanAmount = inputs.loanAmount as number;
  const loanRatePct = inputs.loanRatePct as number;
  const monthlyRate = (inputs.expectedReturnPct as number) / MONTHS_PER_YEAR / 100;
  const actor = resolveActor(inputs.actor as string, globals.taxSlabPct);
  const emiAmount = emi(loanAmount, loanRatePct, months);
  const isCashPath = inputs.path === "cash";
  const refunds = isCashPath || !actor.interestDeductible ? [] : yearlyInterest(loanAmount, loanRatePct, months).map((i) => i * (actor.incomeRatePct / 100));

  const warnings: string[] = [];
  if (months !== horizon) warnings.push(`Workspace horizon (${horizon} months) is not whole years; modelled over ${tenureYears} years like the original tool.`);

  const cashflows: Cashflow[] = [];
  const timeline: TimelinePoint[] = [];
  let value = 0;
  let contributed = 0;
  for (let m = 0; m <= horizon; m++) {
    if (m > 0) value *= 1 + monthlyRate;
    let deposit = 0;
    if (m < months) deposit += isCashPath ? emiAmount : m === 0 ? loanAmount : 0;
    if (!isCashPath && m > 0 && m % MONTHS_PER_YEAR === 0 && m <= months) deposit += refunds[m / MONTHS_PER_YEAR - 1] ?? 0;
    if (deposit > 0) {
      value += deposit;
      contributed += deposit;
      cashflows.push(cashflowAt(globals, m, -deposit, isCashPath ? "SIP of the EMI amount" : m === 0 ? "Cash kept invested" : "Interest tax-shield refund reinvested"));
    }
    // The other leg of the same outlay: it buys the asset or services the loan, so it adds no investment value,
    // but both paths must show the same money going out or the comparison table favours the loan.
    if (isCashPath && m === 0 && loanAmount > 0) cashflows.push(cashflowAt(globals, 0, -loanAmount, "Paid in cash for the purchase"));
    if (!isCashPath && m >= 1 && m <= months && emiAmount > 0) cashflows.push(cashflowAt(globals, m, -emiAmount, "EMI paid to the bank"));
    timeline.push(timelinePoint(globals, m, value));
  }
  const tax = gainTax(value - contributed, inputs.assetClass as AssetClass, actor.incomeRatePct);
  return { cashflows, timeline, gross: value, contributed, tax, emiAmount, shieldRefunds: refunds.reduce((s, r) => s + r, 0), warnings };
}

function compute(inputs: InputValues, globals: GlobalAssumptions): StandardResult {
  const plan = planPath(inputs, globals);
  const exit = cashflowAt(globals, globals.horizonMonths, plan.gross, "Corpus cashed out at horizon", "exit");
  return buildStandardResult({
    calculatorId: "cash-loan",
    globals,
    cashflows: [...plan.cashflows, exit],
    afterTaxCashflows: [...plan.cashflows, { ...exit, amount: plan.gross - plan.tax, label: "Corpus cashed out at horizon (after gain tax)" }],
    timeline: plan.timeline,
    liquidityDays: 3,
    risk: inputs.assetClass === "equity" ? "high" : "low",
    warnings: plan.warnings,
    breakdown: [
      { key: "emi", label: "Monthly EMI of the loan", value: plan.emiAmount, format: "inr" },
      { key: "contributed", label: "Money invested", value: plan.contributed, format: "inr" },
      { key: "otherLeg", label: inputs.path === "cash" ? "Paid in cash for the purchase" : "EMIs paid to the bank", value: inputs.path === "cash" ? (inputs.loanAmount as number) : plan.emiAmount * tenureYearsOf(globals) * MONTHS_PER_YEAR, format: "inr", note: "Counted as money out so both paths spend the same; the thing you bought is the same on both paths and is left out." },
      { key: "corpusGross", label: "Corpus before gain tax", value: plan.gross, format: "inr" },
      { key: "gainTax", label: "Gain tax (tax impact)", value: plan.tax, format: "inr" },
      { key: "corpusNet", label: "Corpus after gain tax", value: plan.gross - plan.tax, format: "inr" },
      { key: "shieldRefunds", label: "Interest tax-shield refunds reinvested", value: plan.shieldRefunds, format: "inr" },
    ],
  });
}

export default defineCalculator({
  manifest: { id: "cash-loan", name: "Cash vs Loan", category: "Loans", version: "1.1.0", icon: "💸", blurb: "Should I pay cash, or borrow and invest the cash?" },
  schema: cashLoanSchema,
  compute,
});
