import { buildStandardResult, cashflowAt, timelinePoint } from "../core/cashflow-math";
import { defineCalculator } from "../core/schema-validation";
import type { BreakdownItem, Cashflow, GlobalAssumptions, InputSchema, InputValues, StandardResult, TimelinePoint } from "../core/types";
import { MAX_PAYOFF_MONTHS, buildPayoff, durationText, yearlyRates, type CardParams, type Payoff } from "./payoff";

/** GST on credit-card finance charges (financial services, 18%). */
const GST_ON_INTEREST_PCT = 18;

const schema: InputSchema = [
  { key: "outstanding", label: "Outstanding amount", type: "amount", unit: "INR", default: 100_000, min: 0, max: 100_000_000, help: "What you owe on the card today. No new spends are assumed." },
  { key: "monthlyRatePct", label: "Interest a month", type: "percent", unit: "%", default: 3.5, min: 0, max: 10, help: "The finance charge on your statement, per month. Most Indian cards charge 3% to 3.75%." },
  {
    key: "plan", label: "How you pay", type: "select", default: "fixed",
    options: [{ value: "fixed", label: "A fixed amount every month" }, { value: "minimum", label: "Only the minimum due" }],
    help: "Add this card twice to see both side by side.",
  },
  { key: "fixedPayment", label: "Fixed payment a month", type: "amount", unit: "INR", default: 10_000, min: 0, max: 100_000_000, help: "Used when you pay a fixed amount. Never less than the minimum due." },
  { key: "minimumDuePct", label: "Minimum due", type: "percent", unit: "%", default: 5, min: 1, max: 100, help: "Share of the balance the bank asks for each month." },
  { key: "minimumDueFloor", label: "Smallest minimum due", type: "amount", unit: "INR", default: 200, min: 0, max: 100_000, advanced: true },
  { key: "gstOnInterest", label: "Add 18% GST on interest", type: "toggle", default: true, advanced: true, help: "Banks charge GST on the interest; it is part of what the debt costs you." },
];

function clearText(plan: Payoff): string {
  return plan.cleared ? durationText(plan.rows.length) : `Not cleared even after ${durationText(MAX_PAYOFF_MONTHS)}`;
}

function compute(inputs: InputValues, globals: GlobalAssumptions): StandardResult {
  const params: CardParams = {
    outstanding: inputs.outstanding as number,
    monthlyRatePct: inputs.monthlyRatePct as number,
    minimumDuePct: inputs.minimumDuePct as number,
    minimumDueFloor: inputs.minimumDueFloor as number,
    gstOnInterestPct: inputs.gstOnInterest === true ? GST_ON_INTEREST_PCT : 0,
  };
  const minimumOnly = buildPayoff(params);
  const fixed = buildPayoff(params, inputs.fixedPayment as number);
  const payingMinimum = inputs.plan === "minimum";
  const plan = payingMinimum ? minimumOnly : fixed;
  const horizon = globals.horizonMonths;
  const warnings: string[] = [];

  const cashflows: Cashflow[] = [];
  const timeline: TimelinePoint[] = [timelinePoint(globals, 0, params.outstanding > 0 ? -params.outstanding : 0)];
  for (let m = 1; m <= horizon; m++) {
    const row = plan.rows[m - 1];
    if (row) cashflows.push(cashflowAt(globals, m, -row.payment, "Card payment"));
    timeline.push(timelinePoint(globals, m, row && row.closing > 0 ? -row.closing : 0));
  }
  const outstandingAtHorizon = plan.rows.length > horizon ? (horizon > 0 ? plan.rows[horizon - 1].closing : params.outstanding) : 0;
  if (outstandingAtHorizon > 0) {
    cashflows.push(cashflowAt(globals, horizon, -outstandingAtHorizon, "Balance paid off at horizon", "exit"));
    warnings.push(`The card is still unpaid after the ${durationText(horizon)} compared here; the balance is treated as paid off at that point so every card is settled on the same date.`);
  }
  if (cashflows.length === 0) cashflows.push(cashflowAt(globals, 0, 0, "Nothing owed"));
  if (!plan.cleared) warnings.push("This payment barely covers the interest, so the debt is never cleared. Pay more each month.");

  const rates = yearlyRates(params.monthlyRatePct);
  const cost = (p: Payoff): number => p.totalInterest + p.totalGst;
  const inrItem = (key: string, label: string, value: number): BreakdownItem => ({ key, label, value, format: "inr" });
  const breakdown: BreakdownItem[] = [
    { key: "clearedIn", label: payingMinimum ? "Paying only the minimum clears it in" : "Your fixed payment clears it in", value: clearText(plan), format: "text" },
    inrItem("interestPaid", params.gstOnInterestPct > 0 ? "Interest and GST you pay" : "Interest you pay", cost(plan)),
    inrItem("totalPaid", "Total you pay back", plan.totalPaid),
    ...(payingMinimum
      ? [inrItem("firstMinimumDue", "First minimum due", minimumOnly.rows[0]?.payment ?? 0)]
      : [
          { key: "minimumClearedIn", label: "Minimum only would take", value: clearText(minimumOnly), format: "text" } as BreakdownItem,
          inrItem("minimumInterest", "Minimum only would cost", cost(minimumOnly)),
          inrItem("interestSaved", "Saved against minimum only", cost(minimumOnly) - cost(fixed)),
        ]),
    { key: "yearlyRate", label: "Yearly rate you are paying", value: `${rates.nominalPct.toFixed(1)}% (${rates.effectivePct.toFixed(1)}% effective)`, format: "text", note: "Monthly rate × 12, and the effective rate with monthly compounding, before GST." },
    ...(outstandingAtHorizon > 0 ? [inrItem("outstandingAtHorizon", "Balance at the compare horizon", outstandingAtHorizon)] : []),
  ];

  return buildStandardResult({
    calculatorId: "credit-card",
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
  manifest: { id: "credit-card", name: "Credit Card", category: "Loans", version: "1.0.0", icon: "💳", blurb: "What does paying only the minimum cost?" },
  schema,
  compute,
});
