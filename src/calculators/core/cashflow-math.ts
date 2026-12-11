/** Date + cashflow arithmetic shared by every calculator. Pure, framework-free. */

import type {
  BreakdownItem,
  Cashflow,
  GlobalAssumptions,
  RiskLevel,
  StandardResult,
  TimelinePoint,
} from "./types";

const MS_PER_DAY = 86_400_000;
const DAYS_PER_YEAR = 365;

/** ISO date `months` after `startIso`, clamping the day to the target month's length. */
export function addMonthsIso(startIso: string, months: number): string {
  const [y, m, d] = startIso.split("-").map(Number);
  const total = (m - 1) + months;
  const year = y + Math.floor(total / 12);
  const monthIndex = ((total % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const day = Math.min(d, lastDay);
  return new Date(Date.UTC(year, monthIndex, day)).toISOString().slice(0, 10);
}

export function cashflowAt(globals: GlobalAssumptions, month: number, amount: number, label: string): Cashflow {
  return { month, date: addMonthsIso(globals.startDate, month), amount, label };
}

export function timelinePoint(globals: GlobalAssumptions, month: number, value: number): TimelinePoint {
  return { month, date: addMonthsIso(globals.startDate, month), value };
}

/** Equivalent monthly rate for an effective annual rate given in %. */
export function monthlyRateFromAnnualPct(annualPct: number): number {
  return Math.pow(1 + annualPct / 100, 1 / 12) - 1;
}

/**
 * Annualised XIRR (%) over dated cashflows (Actual/365). Returns 0 when the flows
 * have no sign change or the solver cannot converge — never NaN/Infinity.
 */
export function xirrPct(flows: Pick<Cashflow, "date" | "amount">[]): number {
  const hasOut = flows.some((f) => f.amount < 0);
  const hasIn = flows.some((f) => f.amount > 0);
  if (!hasOut || !hasIn) return 0;
  const t0 = Date.parse(flows[0].date);
  const years = flows.map((f) => (Date.parse(f.date) - t0) / MS_PER_DAY / DAYS_PER_YEAR);
  const npv = (rate: number): number =>
    flows.reduce((sum, f, i) => sum + f.amount / Math.pow(1 + rate, years[i]), 0);

  let lo = -0.99;
  let hi = 10;
  let fLo = npv(lo);
  const fHi = npv(hi);
  if (!Number.isFinite(fLo) || !Number.isFinite(fHi) || fLo * fHi > 0) return 0;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    const fMid = npv(mid);
    if (fLo * fMid <= 0) hi = mid;
    else {
      lo = mid;
      fLo = fMid;
    }
  }
  const rate = (lo + hi) / 2;
  return Number.isFinite(rate) ? rate * 100 : 0;
}

/** Discount a month-indexed amount to the start date at the inflation rate. */
export function realValueOf(amount: number, month: number, inflationPct: number): number {
  return amount / Math.pow(1 + inflationPct / 100, month / 12);
}

export interface ResultParts {
  calculatorId: string;
  globals: GlobalAssumptions;
  cashflows: Cashflow[];
  timeline: TimelinePoint[];
  liquidityDays: number;
  risk: RiskLevel;
  breakdown: BreakdownItem[];
  warnings?: string[];
}

/**
 * Derives every SummaryMetrics field from cashflows + timeline so all calculators
 * define the headline numbers identically (the comparison guarantee).
 */
export function buildStandardResult(parts: ResultParts): StandardResult {
  const { globals, cashflows, timeline } = parts;
  const sorted = [...cashflows].sort((a, b) => a.month - b.month);
  const totalInvested = sorted.filter((c) => c.amount < 0).reduce((s, c) => s - c.amount, 0);
  const postTaxValue = sorted.filter((c) => c.amount > 0).reduce((s, c) => s + c.amount, 0);
  const realValue = sorted
    .filter((c) => c.amount > 0)
    .reduce((s, c) => s + realValueOf(c.amount, c.month, globals.inflationPct), 0);
  const last = timeline[timeline.length - 1];
  return {
    calculatorId: parts.calculatorId,
    startDate: globals.startDate,
    horizonMonths: globals.horizonMonths,
    cashflows: sorted,
    timeline,
    summary: {
      totalInvested,
      finalValue: last ? last.value : 0,
      totalGain: postTaxValue - totalInvested,
      xirrPct: xirrPct(sorted),
      postTaxValue,
      realValue,
      liquidityDays: parts.liquidityDays,
      risk: parts.risk,
    },
    breakdown: parts.breakdown,
    warnings: parts.warnings ?? [],
  };
}
