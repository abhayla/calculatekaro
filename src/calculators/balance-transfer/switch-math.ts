import { emiFor } from "../core/loan-math";

const MONTHS_PER_YEAR = 12;
const HALF_RUPEE_PAISE = 0.005;
const NEGLIGIBLE_RUPEES = 0.5;

export interface SwitchInputs {
  loanOwed: number;
  yearsLeft: number;
  ratePct: number;
  newRatePct: number;
  switchCost: number;
  /** Blank on the form (null) means the same years as the loan has left. */
  newYears: number | null;
}

export type SwitchRule = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface SwitchPlan {
  n0: number;
  n1: number;
  e0: number;
  e1: number;
  stayTotal: number;
  switchTotal: number;
  saving: number;
  interestSaved: number;
  /** First month in which switching is level with or ahead of staying; null when there is no break-even to report. */
  breakEvenMonth: number | null;
  /** Ahead(k) for k = 0..max(n0, n1): paid if you stay minus paid if you switch (cost included). */
  ahead: number[];
  rule: SwitchRule;
}

export const monthsOf = (years: number): number => Math.max(1, Math.round(years * MONTHS_PER_YEAR));

export function durationText(months: number): string {
  const years = Math.floor(months / MONTHS_PER_YEAR);
  const rest = months % MONTHS_PER_YEAR;
  const parts: string[] = [];
  if (years > 0) parts.push(`${years} year${years === 1 ? "" : "s"}`);
  if (rest > 0 || years === 0) parts.push(`${rest} month${rest === 1 ? "" : "s"}`);
  return parts.join(" ");
}

/** Balance still owed on the new loan after `paid` EMIs (never below 0). */
export function newLoanBalance(inputs: SwitchInputs, n1: number, e1: number, paid: number): number {
  const monthlyRate = inputs.newRatePct / 100 / MONTHS_PER_YEAR;
  let balance = inputs.loanOwed;
  for (let m = 1; m <= paid; m++) balance = balance * (1 + monthlyRate) - e1;
  return paid >= n1 ? 0 : Math.max(0, balance);
}

function ruleFor(p: Omit<SwitchPlan, "rule" | "breakEvenMonth" | "ahead">, inputs: SwitchInputs): SwitchRule {
  const { saving, interestSaved, e0, e1, n0, n1 } = p;
  if (Math.abs(saving) <= NEGLIGIBLE_RUPEES) return 6;
  if (saving > 0) {
    if (e1 > e0) return 0;
    return inputs.switchCost > 0 ? 1 : 2;
  }
  if (interestSaved > NEGLIGIBLE_RUPEES) return 4;
  const tenureIsTheCause = n1 > n0 && e1 < e0 && -interestSaved >= inputs.switchCost && inputs.newRatePct <= inputs.ratePct;
  return tenureIsTheCause ? 3 : 5;
}

export function planSwitch(inputs: SwitchInputs): SwitchPlan {
  const n0 = monthsOf(inputs.yearsLeft);
  const n1 = inputs.newYears === null ? n0 : monthsOf(inputs.newYears);
  const e0 = emiFor(inputs.loanOwed, inputs.ratePct, n0);
  const e1 = emiFor(inputs.loanOwed, inputs.newRatePct, n1);
  const stayTotal = e0 * n0;
  const switchTotal = inputs.switchCost + e1 * n1;
  const base = { n0, n1, e0, e1, stayTotal, switchTotal, saving: stayTotal - switchTotal, interestSaved: stayTotal - e1 * n1 };
  const rule = ruleFor(base, inputs);

  const ahead: number[] = [-inputs.switchCost];
  let breakEvenMonth: number | null = null;
  let stayPaid = 0;
  let switchPaid = inputs.switchCost;
  for (let k = 1; k <= Math.max(n0, n1); k++) {
    if (k <= n0) stayPaid += e0;
    if (k <= n1) switchPaid += e1;
    ahead.push(stayPaid - switchPaid);
    if (breakEvenMonth === null && stayPaid - switchPaid >= -HALF_RUPEE_PAISE) breakEvenMonth = k;
  }
  const reported = base.saving > NEGLIGIBLE_RUPEES && e1 <= e0;
  return { ...base, rule, breakEvenMonth: reported ? breakEvenMonth : null, ahead };
}
