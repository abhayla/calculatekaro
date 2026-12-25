/**
 * Extra money beside a home loan: prepay it, or invest it. Both paths pay out the same total every month
 * (the EMI of the loan with no prepayment, plus the extra money), so their net worth at the horizon can be compared fairly.
 * Pure, framework-free.
 */

import { monthlyRateFromAnnualPct } from "../core/cashflow-math";
import { extraDue, summarizeLoan, type LoanParams } from "./schedule";

/** "prepayThenInvest": prepay while the loan lasts, then invest the money the loan no longer takes. "invest": invest the extra money from day one, the loan runs its full term. */
export type ExtraDestination = "prepayThenInvest" | "invest";

export interface ExtraMoneyRun {
  /** Index 0 = month 1. Money paid out that month, the same for both destinations. */
  outgo: number[];
  emi: number[];
  prepayment: number[];
  invested: number[];
  /** Index 0..horizon: investment value after that month's deposit. */
  corpus: number[];
  /** Index 0..horizon: loan balance after that month's payments. */
  outstanding: number[];
  totalInvested: number;
  /** Investment value minus the loan balance at the horizon. */
  netWorth: number;
}

function oneTimeDue(p: LoanParams, month: number): number {
  return p.oneTimePrepayment > 0 && month === p.oneTimePrepaymentMonth ? p.oneTimePrepayment : 0;
}

export function runExtraMoney(params: LoanParams, destination: ExtraDestination, returnPct: number, horizonMonths: number): ExtraMoneyRun {
  const { plan, baseline } = summarizeLoan(params);
  const loan = destination === "invest" ? baseline : plan;
  const monthlyRate = monthlyRateFromAnnualPct(returnPct);
  const lastBaselineEmi = baseline.rows.at(-1)?.emi ?? 0;
  const run: ExtraMoneyRun = { outgo: [], emi: [], prepayment: [], invested: [], corpus: [0], outstanding: [params.loanAmount], totalInvested: 0, netWorth: 0 };
  let corpus = 0;
  for (let month = 1; month <= horizonMonths; month++) {
    const budgetEmi = baseline.rows[month - 1]?.emi ?? lastBaselineEmi;
    const budget = budgetEmi + extraDue(params, month) + oneTimeDue(params, month);
    const row = loan.rows[month - 1];
    const emi = row?.emi ?? 0;
    const prepayment = row?.prepayment ?? 0;
    const deposit = Math.max(0, budget - emi - prepayment);
    corpus = corpus * (1 + monthlyRate) + deposit;
    run.outgo.push(budget);
    run.emi.push(emi);
    run.prepayment.push(prepayment);
    run.invested.push(deposit);
    run.corpus.push(corpus);
    run.outstanding.push(row ? row.closing : 0);
    run.totalInvested += deposit;
  }
  run.netWorth = corpus - run.outstanding[horizonMonths];
  return run;
}

