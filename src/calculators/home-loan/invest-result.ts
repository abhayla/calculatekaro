import { buildStandardResult, cashflowAt, timelinePoint } from "../core/cashflow-math";
import { EQUITY_EXEMPT, EQUITY_LTCG_PCT } from "../core/tax-constants";
import type { BreakdownItem, Cashflow, GlobalAssumptions, InputValues, StandardResult } from "../core/types";
import { runExtraMoney, type ExtraDestination } from "./extra-money";
import { durationText, summarizeLoan, type LoanParams } from "./schedule";

const inrItem = (key: string, label: string, value: number): BreakdownItem => ({ key, label, value, format: "inr" });

/** Home loan card whose extra money is invested: every month pays out the same total as the other destination, and the card settles at the horizon as investment value minus loan balance. */
export function computeWithInvestment(inputs: InputValues, params: LoanParams, globals: GlobalAssumptions): StandardResult {
  const destination = inputs.extraGoesTo as ExtraDestination;
  const horizon = globals.horizonMonths;
  const run = runExtraMoney(params, destination, inputs.investReturnPct as number, horizon);
  const { plan, baseline } = summarizeLoan(params);
  const loan = destination === "invest" ? baseline : plan;

  const payments: Cashflow[] = [];
  for (let m = 1; m <= horizon; m++) {
    const i = m - 1;
    if (run.emi[i] > 0) payments.push(cashflowAt(globals, m, -run.emi[i], "EMI"));
    if (run.prepayment[i] > 0) payments.push(cashflowAt(globals, m, -run.prepayment[i], "Prepayment"));
    if (run.invested[i] > 0) payments.push(cashflowAt(globals, m, -run.invested[i], "Invested"));
  }
  const outstanding = run.outstanding[horizon];
  const settle = (corpusReceived: number, label: string): Cashflow[] => [
    cashflowAt(globals, horizon, corpusReceived, label, "exit"),
    ...(outstanding > 0 ? [cashflowAt(globals, horizon, -outstanding, "Loan balance closed at horizon", "exit")] : []),
  ];
  const corpus = run.corpus[horizon];
  const gain = corpus - run.totalInvested;
  const tax = gain > 0 ? Math.max(0, gain - EQUITY_EXEMPT) * (EQUITY_LTCG_PCT / 100) : 0;
  const cashflows = [...payments, ...settle(corpus, "Investment cashed out at horizon")];
  const afterTaxCashflows = [...payments, ...settle(corpus - tax, "Investment cashed out at horizon (after tax)")];

  const timeline = run.corpus.map((value, m) => timelinePoint(globals, m, value - run.outstanding[m]));
  const loanMonths = loan.rows.length;
  const breakdown: BreakdownItem[] = [
    inrItem("emi", "Monthly EMI", loan.firstEmi),
    { key: "loanEnds", label: "Loan is cleared in", value: durationText(loanMonths), format: "text" },
    inrItem("totalPaid", "Money paid out each month, in total", run.outgo.reduce((t, v) => t + v, 0)),
    inrItem("totalInvested", "Of which invested", run.totalInvested),
    inrItem("corpus", "Investment value at the horizon", corpus),
    inrItem("balance", "Loan balance at the horizon", outstanding),
    inrItem("netWorth", "Investment value minus loan balance", run.netWorth),
    { key: "tax", label: "Tax on the investment gain", value: tax, format: "inr", note: "Equity fund: 12.5% above ₹1.25 lakh, applied in the tax view. The loan has no tax effect under the new regime." },
  ];
  const warnings = [
    destination === "invest"
      ? "The extra money is invested from day one and the loan runs its full term; once the loan ends, the EMI is invested too."
      : "The extra money prepays the loan; once the loan ends, the EMI and the extra money are invested.",
  ];
  return buildStandardResult({
    calculatorId: "home-loan", globals, cashflows, afterTaxCashflows, timeline,
    ...(run.totalInvested > 0 ? { liquidityDays: 3, risk: "high" as const } : { liquidityDays: 0, risk: "low" as const }), warnings, breakdown,
  });
}
