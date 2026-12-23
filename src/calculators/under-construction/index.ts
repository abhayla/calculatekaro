import { buildStandardResult, cashflowAt, timelinePoint } from "../core/cashflow-math";
import { defineCalculator } from "../core/schema-validation";
import { InputValidationError, type BreakdownItem, type Cashflow, type GlobalAssumptions, type InputValues, type StandardResult, type TimelinePoint } from "../core/types";
import { monthLabel, planView, underConstructionSchema } from "./plan-input";

const MONTHS_PER_YEAR = 12;
/** A flat under construction cannot be sold quickly or at a known price; same figure as the pre-leased apartment. */
const LIQUIDITY_DAYS = 180;

function yearsText(months: number): string {
  const years = Math.floor(months / MONTHS_PER_YEAR);
  const rest = months % MONTHS_PER_YEAR;
  return [years > 0 ? `${years} ${years === 1 ? "year" : "years"}` : "", rest > 0 ? `${rest} ${rest === 1 ? "month" : "months"}` : ""].filter(Boolean).join(" ");
}

function compute(inputs: InputValues, globals: GlobalAssumptions): StandardResult {
  const { parsed, plan } = planView(inputs, globals.startDate);
  if (parsed.problems.length > 0) throw new InputValidationError("under-construction", parsed.problems);
  const { params } = parsed;
  const horizon = globals.horizonMonths;
  const loanMonths = plan.months.length;
  const warnings: string[] = [];

  const cashflows: Cashflow[] = [];
  if (plan.stampDuty > 0) cashflows.push(cashflowAt(globals, 0, -plan.stampDuty, "Stamp duty and registration"));
  for (const own of plan.ownPayments) if (Math.min(own.month + 1, loanMonths) <= horizon) cashflows.push(cashflowAt(globals, own.month, -own.amount, own.label));
  for (const row of plan.months) {
    if (row.month > horizon || row.payment <= 0) continue;
    cashflows.push(cashflowAt(globals, row.month, -row.payment, row.phase === "emi" || params.mode === "full-emi" ? "EMI" : "Pre-EMI"));
  }

  const unpaidAtHorizon = plan.months[horizon - 1]?.unpaidPrice ?? 0;
  if (unpaidAtHorizon > 0) {
    cashflows.push(cashflowAt(globals, horizon, -unpaidAtHorizon, "Balance owed at the compare horizon", "exit"));
    warnings.push(`The purchase runs ${yearsText(loanMonths)}, longer than the ${yearsText(horizon)} compared here; what is still owed is treated as paid off at that point so every card is settled on the same date. The costs below cover the whole purchase.`);
  }
  const saleCounted = parsed.saleGrowthPct !== undefined && horizon >= params.possessionMonths;
  const saleAt = (month: number): number => params.price * Math.pow(1 + (parsed.saleGrowthPct ?? 0) / 100, month / MONTHS_PER_YEAR);
  if (saleCounted) cashflows.push(cashflowAt(globals, horizon, saleAt(horizon), "Sale of the flat", "exit"));
  if (parsed.saleGrowthPct !== undefined && !saleCounted) warnings.push("The compare period ends before possession, so no sale is counted. Lengthen the horizon under Shared assumptions to include one.");
  if (saleCounted) warnings.push("Capital gains tax on the sale is not counted.");
  if (cashflows.length === 0) cashflows.push(cashflowAt(globals, 0, 0, "Nothing to pay"));

  const totalDue = parsed.payments.reduce((sum, p) => sum + p.amount, 0);
  const flatWorth = (month: number): number => (saleCounted && month >= params.possessionMonths ? saleAt(month) : 0);
  const netWorth = (month: number, stillOwed: number): number => flatWorth(month) - stillOwed || 0;
  const timeline: TimelinePoint[] = [timelinePoint(globals, 0, netWorth(0, plan.months[0]?.unpaidPrice ?? totalDue))];
  for (let m = 1; m <= horizon; m++) timeline.push(timelinePoint(globals, m, netWorth(m, plan.months[m - 1]?.unpaidPrice ?? 0)));

  const inrItem = (key: string, label: string, value: number, note?: string): BreakdownItem => ({ key, label, value, format: "inr", ...(note ? { note } : {}) });
  const possessionLabel = monthLabel(globals.startDate, params.possessionMonths);
  const builderPaidInterest = plan.constructionInterest - plan.buyerInterestToPossession;
  const breakdown: BreakdownItem[] = [
    inrItem("costAtPossession", `Real cost at possession (${possessionLabel})`, plan.costAtPossession, "Price + stamp duty and registration + the interest you paid before possession."),
    inrItem("costAtLoanEnd", "Real cost when the loan ends", plan.costAtLoanEnd, "Price + stamp duty and registration + all the interest you pay. EMI principal repays the price, so it is not added again."),
    ...(params.hasLoan
      ? [
          inrItem("loanAtPossession", "Loan still owed at possession", plan.loanAtPossession),
          inrItem("emi", "EMI after possession", plan.emiAfterPossession),
          inrItem("interestBeforePossession", "Interest you pay before possession", plan.buyerInterestToPossession),
          inrItem("interestTotal", "Interest you pay in all", plan.buyerInterestTotal),
          ...(builderPaidInterest > 0 ? [inrItem("builderPaidInterest", "Interest the builder pays", builderPaidInterest, "Left out of your cost.")] : []),
        ]
      : []),
    ...(saleCounted ? [inrItem("salePrice", `Expected sale price (${yearsText(horizon)} from the start)`, saleAt(horizon), `The builder's price grown ${parsed.saleGrowthPct}% a year. Any loan still owed is repaid out of it.`)] : []),
    ...(plan.stampDuty > 0 ? [inrItem("stampDuty", "Stamp duty and registration", plan.stampDuty)] : []),
    { key: "tax", label: "Tax impact", value: "None under the new regime", format: "text", note: "The home loan interest and principal deductions for a home you live in exist only in the old tax regime." },
  ];

  return buildStandardResult({
    calculatorId: "under-construction",
    globals,
    cashflows,
    afterTaxCashflows: cashflows,
    timeline,
    liquidityDays: LIQUIDITY_DAYS,
    risk: "high",
    warnings,
    breakdown,
  });
}

export default defineCalculator({
  manifest: {
    id: "under-construction",
    name: "Under-construction Home",
    category: "Property",
    version: "1.0.0",
    icon: "🏗️",
    blurb: "What does an under-construction flat really cost with loan interest?",
    defaultHorizonYears: 25,
  },
  schema: underConstructionSchema,
  compute,
});
