import { buildStandardResult, cashflowAt, timelinePoint } from "../core/cashflow-math";
import { defineCalculator } from "../core/schema-validation";
import type { BreakdownItem, Cashflow, GlobalAssumptions, InputSchema, InputValues, StandardResult, TimelinePoint } from "../core/types";
import { MAX_PAYOFF_MONTHS, buildPayoff, durationText, yearlyRates, type CardParams, type Payoff } from "./payoff";

/** GST on credit-card finance charges (financial services, 18%). */
const GST_ON_INTEREST_PCT = 18;

const schema: InputSchema = [
  { key: "outstanding", label: "Outstanding amount", type: "amount", unit: "INR", default: 100_000, min: 0, max: 100_000_000, help: "What you owe on the card today. No new spends are assumed." },
  { key: "monthlyRatePct", label: "Interest a month", type: "percent", unit: "%", default: 3.5, min: 0, max: 10, help: "The finance charge on your statement, per month. Indian cards mostly charge about 2.5% to 3.75%." },
  {
    key: "plan", label: "How you pay", type: "select", default: "fixed",
    options: [{ value: "fixed", label: "A fixed amount every month" }, { value: "minimum", label: "Only the minimum due" }],
    help: "Add this card twice to see both side by side.",
  },
  { key: "fixedPayment", label: "Fixed payment a month", type: "amount", unit: "INR", default: 10_000, min: 0, max: 100_000_000, help: "Used when you pay a fixed amount. Never less than the minimum due." },
  { key: "minimumDuePct", label: "Minimum due", type: "percent", unit: "%", default: 5, min: 1, max: 100, help: "Banks bill the month's interest and GST in full, plus this share of the balance. Many use 5%; some large issuers now use 2%." },
  { key: "minimumDueFloor", label: "Smallest minimum due", type: "amount", unit: "INR", default: 200, min: 0, max: 100_000, advanced: true },
  { key: "gstOnInterest", label: "Add 18% GST on interest", type: "toggle", default: true, advanced: true, help: "Banks charge GST on the interest; it is part of what the debt costs you." },
];

function clearText(plan: Payoff): string {
  return plan.cleared ? durationText(plan.rows.length) : `More than ${durationText(MAX_PAYOFF_MONTHS)}`;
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
  // Balance after month m: from the schedule, or whatever is still left once the schedule has stopped.
  const balanceAfter = (m: number): number => (m <= 0 ? params.outstanding : m <= plan.rows.length ? plan.rows[m - 1].closing : plan.closing);
  for (let m = 1; m <= horizon; m++) {
    const row = plan.rows[m - 1];
    if (row) cashflows.push(cashflowAt(globals, m, -row.payment, "Card payment"));
    const balance = balanceAfter(m);
    timeline.push(timelinePoint(globals, m, balance > 0 ? -balance : 0));
  }
  const outstandingAtHorizon = balanceAfter(horizon);
  if (outstandingAtHorizon > 0) {
    cashflows.push(cashflowAt(globals, horizon, -outstandingAtHorizon, "Balance paid off at horizon", "exit"));
    warnings.push(`The card is still unpaid after the ${durationText(horizon)} compared here; the balance is treated as paid off at that point so every card is settled on the same date. The figures below cover the whole payoff.`);
  }
  if (cashflows.length === 0) cashflows.push(cashflowAt(globals, 0, 0, "Nothing owed"));
  if (!plan.cleared) warnings.push(`At this pace the card is still not cleared after ${durationText(MAX_PAYOFF_MONTHS)}; the figures below stop there. Pay more each month.`);
  if (!payingMinimum && fixed.monthsBelowMinimum > 0) {
    warnings.push(`Your fixed payment is below the minimum due in ${fixed.monthsBelowMinimum} month${fixed.monthsBelowMinimum === 1 ? "" : "s"}; the minimum due is paid in those months, because paying less brings a late fee.`);
  }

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
    { key: "yearlyRate", label: "Card interest for a year", value: `${rates.nominalPct.toFixed(1)}% (${rates.effectivePct.toFixed(1)}% effective)`, format: "text", note: "Monthly rate × 12, and the effective rate with monthly compounding. GST on the interest comes on top." },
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
