import { monthlyRateFromAnnualPct } from "../core/cashflow-math";
import type { GlobalAssumptions, InputValues } from "../core/types";

const MIN_TOLERANCE_RUPEES = 0.005;
const RELATIVE_TOLERANCE = 1e-9;
/** Inflation at or below this (or not a number) cannot be used to price the future. */
const LOWEST_USABLE_INFLATION_PCT = -50;

export interface Payment {
  /** Months after the goal date. */
  offset: number;
  amount: number;
}

export interface Plan {
  goal: "retirement" | "education";
  /** Months of saving before the goal date. */
  T: number;
  /** Months the page covers: saving phase plus the payment phase. */
  P: number;
  payments: Payment[];
  saved: number;
  /** What the saved money alone grows to at the goal date. */
  savedAtGoal: number;
  need: number;
  needToday: number;
  have: number;
  /** Unrounded monthly saving that makes "have" equal "need"; null when there is no saving phase. */
  savingNeeded: number | null;
  enoughWithoutSaving: boolean;
  onTrack: boolean;
  /** Payments paid in full before the first unpaid one. */
  paidCount: number;
  /** Months of payments paid before the first unpaid one (the whole phase when all are paid). */
  monthsPaid: number;
  retiringAge: number;
  endAge: number;
  lastsAge: number;
  inflationUsed: number;
  inflationOutOfRange: boolean;
  /** Balance after each month 0..P-1. */
  balances: number[];
  savedInMonth: number[];
  takenInMonth: number[];
  /** Fee or planned spend of one course year in today's money (education). */
  feePerYearToday: number;
  courseYears: number;
}

/** Two amounts are equal when they differ by at most this many rupees. */
export const toleranceFor = (a: number, b: number): number => Math.max(MIN_TOLERANCE_RUPEES, RELATIVE_TOLERANCE * Math.max(Math.abs(a), Math.abs(b)));
export const closeEnough = (a: number, b: number): boolean => Math.abs(a - b) <= toleranceFor(a, b);

/** A price today grown by a yearly rise for a number of months. */
export const feeAt = (priceToday: number, risePct: number, months: number): number => priceToday * Math.pow(1 + risePct / 100, months / 12);

/** Growth of what is saved by the goal date, and the weight of one rupee of the first-year saving (with its yearly increase). */
function savingFactors(months: number, returnPct: number, stepUpPct: number): { growth: number; weight: number } {
  const rate = monthlyRateFromAnnualPct(returnPct);
  let weight = 0;
  for (let t = 0; t < months; t++) weight += Math.pow(1 + stepUpPct / 100, Math.floor(t / 12)) * Math.pow(1 + rate, months - t);
  return { growth: Math.pow(1 + rate, months), weight };
}

/** The monthly saving (first year's, raised by the yearly increase) that makes the saved money plus the savings reach `target`; null with no saving phase. */
export function monthlySavingNeeded(target: number, saved: number, months: number, returnPct: number, stepUpPct: number): number | null {
  if (months <= 0) return null;
  const { growth, weight } = savingFactors(months, returnPct, stepUpPct);
  return Math.max(0, (target - saved * growth) / weight);
}

const num = (inputs: InputValues, key: string): number => inputs[key] as number;

interface Goal {
  T: number;
  payments: Payment[];
  paymentMonths: number;
  saved: number;
  saving: number;
  rateBeforePct: number;
  rateAfterPct: number;
  retiringAge: number;
  endAge: number;
  courseYears: number;
  feePerYearToday: number;
}

function retirementGoal(inputs: InputValues, inflationPct: number): Goal {
  const age = num(inputs, "age");
  const retiringAge = Math.max(num(inputs, "retireAge"), age);
  const endAge = num(inputs, "endAge");
  const T = Math.round((retiringAge - age) * 12);
  const N = Math.round(Math.max(0, endAge - retiringAge) * 12);
  const payments = Array.from({ length: N }, (_, m) => ({ offset: m, amount: feeAt(num(inputs, "spend"), inflationPct, T + m) }));
  return { T, payments, paymentMonths: N, saved: num(inputs, "saved"), saving: num(inputs, "saving"), rateBeforePct: num(inputs, "returnBefore"), rateAfterPct: num(inputs, "returnAfter"), retiringAge, endAge, courseYears: 0, feePerYearToday: 0 };
}

function educationGoal(inputs: InputValues): Goal {
  const T = Math.round(num(inputs, "eduStartsIn") * 12);
  const years = Math.max(1, Math.ceil(num(inputs, "eduYears") - 1e-9));
  const perYear = num(inputs, "eduCost") / years;
  const payments = Array.from({ length: years }, (_, k) => ({ offset: 12 * k, amount: feeAt(perYear, num(inputs, "eduFeeRise"), T + 12 * k) }));
  const rate = num(inputs, "eduReturn");
  return { T, payments, paymentMonths: 12 * years, saved: num(inputs, "eduSaved"), saving: num(inputs, "eduSaving"), rateBeforePct: rate, rateAfterPct: rate, retiringAge: 0, endAge: 0, courseYears: years, feePerYearToday: perYear };
}

interface PaymentRun {
  paidCount: number;
  monthsPaid: number;
  balances: number[];
  taken: number[];
}

/** Takes each payment at the start of its month; the first one the balance cannot pay in full ends the paying. */
function runPayments(startBalance: number, goal: Goal, rate: number): PaymentRun {
  const due = new Map(goal.payments.map((p) => [p.offset, p.amount]));
  const run: PaymentRun = { paidCount: 0, monthsPaid: goal.paymentMonths, balances: [], taken: [] };
  let balance = startBalance;
  let stopped = false;
  for (let k = 0; k < goal.paymentMonths; k++) {
    const planned = due.get(k) ?? 0;
    const short = planned > balance && !closeEnough(planned, balance);
    if (short && !stopped) {
      stopped = true;
      run.monthsPaid = k;
    }
    const paid = planned > 0 ? Math.min(planned, balance) : 0;
    if (planned > 0 && !stopped) run.paidCount++;
    run.taken.push(paid);
    balance = (balance - paid) * (1 + rate);
    run.balances.push(balance);
  }
  return run;
}

export function planFrom(inputs: InputValues, globals: GlobalAssumptions): Plan {
  const retirement = inputs.goal !== "education";
  const typedInflation = globals.inflationPct;
  const inflationOutOfRange = !Number.isFinite(typedInflation) || typedInflation <= LOWEST_USABLE_INFLATION_PCT;
  const inflationUsed = inflationOutOfRange ? 0 : typedInflation;
  const goal = retirement ? retirementGoal(inputs, inflationUsed) : educationGoal(inputs);
  const stepUpPct = (inputs.stepUpPct as number | null) ?? 0;
  const rateBefore = monthlyRateFromAnnualPct(goal.rateBeforePct);
  const rateAfter = monthlyRateFromAnnualPct(goal.rateAfterPct);

  const savedInMonth: number[] = [];
  let have = goal.saved;
  const savingBalances: number[] = [];
  for (let t = 0; t < goal.T; t++) {
    const deposit = goal.saving * Math.pow(1 + stepUpPct / 100, Math.floor(t / 12));
    savedInMonth.push(deposit);
    have = (have + deposit) * (1 + rateBefore);
    savingBalances.push(have);
  }

  const need = goal.payments.reduce((sum, p) => sum + p.amount / Math.pow(1 + rateAfter, p.offset), 0);
  const { growth } = savingFactors(goal.T, goal.rateBeforePct, stepUpPct);
  const savedAtGoal = goal.saved * growth;
  const final = runPayments(have, goal, rateAfter);
  const enoughWithoutSaving = runPayments(savedAtGoal, goal, rateAfter).paidCount === goal.payments.length;
  const onTrack = final.paidCount === goal.payments.length;
  const savingNeeded = monthlySavingNeeded(need, goal.saved, goal.T, goal.rateBeforePct, stepUpPct);
  const monthsPaid = final.monthsPaid;

  return {
    goal: retirement ? "retirement" : "education",
    T: goal.T,
    P: goal.T + goal.paymentMonths,
    payments: goal.payments,
    saved: goal.saved,
    savedAtGoal,
    need,
    needToday: need / Math.pow(1 + inflationUsed / 100, goal.T / 12),
    have,
    savingNeeded,
    enoughWithoutSaving,
    onTrack,
    paidCount: final.paidCount,
    monthsPaid,
    retiringAge: goal.retiringAge,
    endAge: goal.endAge,
    lastsAge: Math.max(goal.retiringAge, Math.floor(goal.retiringAge + monthsPaid / 12)),
    inflationUsed,
    inflationOutOfRange,
    balances: [...savingBalances, ...final.balances],
    savedInMonth: [...savedInMonth, ...final.taken.map(() => 0)],
    takenInMonth: [...savedInMonth.map(() => 0), ...final.taken],
    feePerYearToday: goal.feePerYearToday,
    courseYears: goal.courseYears,
  };
}

/** Balance after `months` months of the plan; flat once the plan has ended. */
export function balanceAfter(plan: Plan, months: number): number {
  if (months <= 0 || plan.P === 0) return plan.saved;
  return plan.balances[Math.min(months, plan.P) - 1];
}
