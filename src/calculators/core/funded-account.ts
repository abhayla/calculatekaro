import { buildStandardResult, cashflowAt, timelinePoint } from "./cashflow-math";
import { InputValidationError, type BreakdownItem, type GlobalAssumptions, type RiskLevel, type StandardResult } from "./types";

export interface FundedAccountRun {
  deposits: number[];
  withdrawals: number[];
  balance: number[];
  /** Withdrawal requested by the funding series but not available in the account, per month. */
  shortfall: number[];
  totalDeposited: number;
  totalWithdrawn: number;
  finalBalance: number;
  totalShortfall: number;
}

/**
 * Account funded by a monthly net series: a negative month is deposited, a positive month is
 * withdrawn (capped at the balance). `openingLump` is added in month 0. Growth is applied
 * before the month's movement, so month-m money earns from month m+1.
 */
export function runFundedAccount(funding: number[], openingLump: number, monthlyRate: number): FundedAccountRun {
  const months = funding.length;
  const run: FundedAccountRun = {
    deposits: new Array<number>(months).fill(0),
    withdrawals: new Array<number>(months).fill(0),
    balance: new Array<number>(months).fill(0),
    shortfall: new Array<number>(months).fill(0),
    totalDeposited: 0,
    totalWithdrawn: 0,
    finalBalance: 0,
    totalShortfall: 0,
  };
  let balance = 0;
  for (let m = 0; m < months; m++) {
    if (m > 0) balance *= 1 + monthlyRate;
    const deposit = Math.max(0, -funding[m]) + (m === 0 ? openingLump : 0);
    const wanted = Math.max(0, funding[m]);
    const withdrawn = Math.min(wanted, balance);
    balance += deposit - withdrawn;
    run.deposits[m] = deposit;
    run.withdrawals[m] = withdrawn;
    run.shortfall[m] = wanted - withdrawn;
    run.balance[m] = balance;
    run.totalDeposited += deposit;
    run.totalWithdrawn += withdrawn;
    run.totalShortfall += wanted - withdrawn;
  }
  run.finalBalance = balance;
  return run;
}

export interface FundedResultSpec {
  calculatorId: string;
  globals: GlobalAssumptions;
  funding: number[];
  openingLump: number;
  monthlyRate: number;
  liquidityDays: number;
  risk: RiskLevel;
  /** Tax (₹) on the total gain, settled once at the horizon. */
  taxOnGain: (gain: number) => number;
  breakdown: BreakdownItem[];
  warnings: string[];
}

/** Builds a StandardResult for an alternative funded from another card's monthly net series. */
export function buildFundedResult(spec: FundedResultSpec): StandardResult {
  const { globals, funding } = spec;
  if (funding.length !== globals.horizonMonths + 1) {
    throw new InputValidationError(spec.calculatorId, [
      { key: "funding", message: `series has ${funding.length} months, expected ${globals.horizonMonths + 1}` },
    ]);
  }
  const run = runFundedAccount(funding, spec.openingLump, spec.monthlyRate);
  const cashflows = run.deposits.flatMap((deposit, m) => {
    const net = run.withdrawals[m] - deposit;
    return Math.abs(net) < 0.005 ? [] : [cashflowAt(globals, m, net, net < 0 ? "Deposit funded from linked card" : "Withdrawal to cover linked card")];
  });
  const exit = cashflowAt(globals, globals.horizonMonths, run.finalBalance, "Balance cashed out at horizon", "exit");
  const gain = run.finalBalance + run.totalWithdrawn - run.totalDeposited;
  const tax = Math.max(0, spec.taxOnGain(gain));
  const warnings = [...spec.warnings];
  if (run.totalShortfall > 0.5) {
    warnings.push(`The linked card's inflows needed ₹${Math.round(run.totalShortfall).toLocaleString("en-IN")} more than this account held; that part could not be withdrawn.`);
  }
  return buildStandardResult({
    calculatorId: spec.calculatorId,
    globals,
    cashflows: [...cashflows, exit],
    afterTaxCashflows: [...cashflows, { ...exit, amount: exit.amount - tax, label: "Balance cashed out at horizon (after tax)" }],
    timeline: run.balance.map((v, m) => timelinePoint(globals, m, v)),
    liquidityDays: spec.liquidityDays,
    risk: spec.risk,
    warnings,
    breakdown: [
      { key: "fundedDeposits", label: "Deposited from linked card", value: run.totalDeposited, format: "inr" },
      { key: "fundedWithdrawals", label: "Withdrawn to cover linked card", value: run.totalWithdrawn, format: "inr" },
      { key: "fundedShortfall", label: "Withdrawals that could not be met", value: run.totalShortfall, format: "inr" },
      { key: "fundedGain", label: "Gain (pre-tax)", value: gain, format: "inr" },
      { key: "fundedTax", label: "Tax on the gain (tax impact)", value: tax, format: "inr", note: "Settled once at the horizon; only counted in the tax-impact view." },
      ...spec.breakdown,
    ],
  });
}
