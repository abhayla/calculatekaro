/** Date + cashflow arithmetic shared by every calculator. Pure, framework-free. */

import type {
  AfterTaxLayer,
  BreakdownItem,
  Cashflow,
  CashflowKind,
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

export function cashflowAt(globals: GlobalAssumptions, month: number, amount: number, label: string, kind?: CashflowKind): Cashflow {
  const flow: Cashflow = { month, date: addMonthsIso(globals.startDate, month), amount, label };
  return kind ? { ...flow, kind } : flow;
}

/**
 * Month-by-month net money movement (index 0..horizonMonths), pre-tax, excluding the exit lump.
 * Negative = you pay that month, positive = you receive. Derived for every result, so every
 * calculator can be a funding source for another without extra work.
 */
export function monthlyNetSeries(result: Pick<StandardResult, "cashflows" | "horizonMonths">): number[] {
  const series = new Array<number>(result.horizonMonths + 1).fill(0);
  for (const c of result.cashflows) if (c.kind !== "exit") series[c.month] += c.amount;
  return series;
}

export function timelinePoint(globals: GlobalAssumptions, month: number, value: number): TimelinePoint {
  return { month, date: addMonthsIso(globals.startDate, month), value };
}

/** Equivalent monthly rate for an effective annual rate given in %. */
export function monthlyRateFromAnnualPct(annualPct: number): number {
  return Math.pow(1 + annualPct / 100, 1 / 12) - 1;
}

const TOTAL_LOSS_PCT = -100;
const XIRR_USUAL_LOW = -0.99;
const XIRR_USUAL_HIGH = 10;
/** Tried in order when -99% is not low enough: a near-total loss sits just above -100%. */
const XIRR_LOWER_EDGES = [-0.9999, -0.999999, -0.999999999];
/** Largest rate searched (100,000,000% a year); beyond it no real plan exists and 0 is returned. */
const XIRR_HIGHEST_RATE = 1e6;
const XIRR_BISECTION_STEPS = 200;

/**
 * Annualised XIRR (%) over dated cashflows (Actual/365). Returns 0 when the flows
 * have no sign change or no rate can be found — never NaN/Infinity.
 * The usual range (-99% to 1,000%) is searched first, so every answer inside it is unchanged;
 * only when that range holds no answer is it widened (down to -99.9999999% and up to 100,000,000%),
 * so a huge gain or a near-total loss is solved instead of showing 0.
 */
export function xirrPct(flows: Pick<Cashflow, "date" | "amount">[]): number {
  const hasOut = flows.some((f) => f.amount < 0);
  const hasIn = flows.some((f) => f.amount > 0);
  if (!hasOut || !hasIn) return 0;
  const t0 = Date.parse(flows[0].date);
  const years = flows.map((f) => (Date.parse(f.date) - t0) / MS_PER_DAY / DAYS_PER_YEAR);
  const npv = (rate: number): number =>
    flows.reduce((sum, f, i) => sum + f.amount / Math.pow(1 + rate, years[i]), 0);

  const bracket = findXirrBracket(npv);
  if (!bracket) return 0;
  let { lo, hi, fLo } = bracket;
  for (let i = 0; i < XIRR_BISECTION_STEPS; i++) {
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

interface XirrBracket {
  lo: number;
  hi: number;
  fLo: number;
}

/** A rate range where the net present value changes sign, widened only when the usual range has none. */
function findXirrBracket(npv: (rate: number) => number): XirrBracket | null {
  const fUsualLo = npv(XIRR_USUAL_LOW);
  const fUsualHi = npv(XIRR_USUAL_HIGH);
  if (Number.isFinite(fUsualLo) && Number.isFinite(fUsualHi) && fUsualLo * fUsualHi <= 0) {
    return { lo: XIRR_USUAL_LOW, hi: XIRR_USUAL_HIGH, fLo: fUsualLo };
  }
  const lowEdge = [...XIRR_LOWER_EDGES].reverse().find((rate) => Number.isFinite(npv(rate)) && Math.sign(npv(rate)) === -Math.sign(fUsualHi));
  if (lowEdge !== undefined && Number.isFinite(fUsualHi)) return { lo: lowEdge, hi: XIRR_USUAL_HIGH, fLo: npv(lowEdge) };
  if (!Number.isFinite(fUsualLo)) return null;
  for (let hi = XIRR_USUAL_HIGH * 2; hi <= XIRR_HIGHEST_RATE; hi *= 2) {
    const fHi = npv(hi);
    if (!Number.isFinite(fHi)) return null;
    if (Math.sign(fHi) !== Math.sign(fUsualLo)) return { lo: XIRR_USUAL_HIGH, hi, fLo: npv(XIRR_USUAL_HIGH) };
  }
  return null;
}

/** Discount a month-indexed amount to the start date at the inflation rate. */
export function realValueOf(amount: number, month: number, inflationPct: number): number {
  return amount / Math.pow(1 + inflationPct / 100, month / 12);
}

export interface ResultParts {
  calculatorId: string;
  globals: GlobalAssumptions;
  /** PRE-TAX monthly cashflows: these drive `summary`. */
  cashflows: Cashflow[];
  /** The same cashflows after income tax and exit tax at the Workspace slab: these drive `afterTax`. */
  afterTaxCashflows: Cashflow[];
  timeline: TimelinePoint[];
  liquidityDays: number;
  risk: RiskLevel;
  breakdown: BreakdownItem[];
  warnings?: string[];
}

/**
 * The cashflows as they settle: exit lumps falling in the same month are netted into one, so an investment cashed out
 * and a loan balance closed on the same day are one payment, not a receipt plus a separate "investment". Everything else is unchanged.
 * A net exit below zero is money still OWED at the horizon (a loan), not money invested.
 */
export function settledFlows(flows: Cashflow[]): Cashflow[] {
  const exitsByMonth = new Map<number, Cashflow[]>();
  const rest: Cashflow[] = [];
  for (const c of flows) {
    if (c.kind !== "exit") rest.push(c);
    else exitsByMonth.set(c.month, [...(exitsByMonth.get(c.month) ?? []), c]);
  }
  const netted = [...exitsByMonth.values()].map((group) =>
    group.length === 1 ? group[0] : { ...group[0], amount: group.reduce((t, c) => t + c.amount, 0), label: group.map((c) => c.label).join(" and ") },
  );
  return [...rest, ...netted];
}

/** Money still owed once everything settles on the last day (a loan balance not covered by what the card holds); 0 when nothing is owed. */
export function owedAtHorizon(flows: Cashflow[]): number {
  return settledFlows(flows).filter((c) => c.kind === "exit" && c.amount < 0).reduce((s, c) => s - c.amount, 0);
}

/** XIRR for the summary: money that went out and an exit of exactly 0 is a total loss (-100%); with no exit at all there is no return, so 0 (shown as not applicable). */
function summaryReturnPct(flows: Cashflow[]): number {
  const lostEverything =
    flows.some((c) => c.amount < 0) && !flows.some((c) => c.amount > 0) && flows.some((c) => c.kind === "exit" && c.amount === 0);
  return lostEverything ? TOTAL_LOSS_PCT : xirrPct(flows);
}

function summarise(rawFlows: Cashflow[], globals: GlobalAssumptions): AfterTaxLayer["summary"] & { totalInvested: number } {
  const flows = settledFlows(rawFlows).sort((a, b) => a.month - b.month);
  const owed = owedAtHorizon(flows);
  const totalInvested = flows.filter((c) => c.amount < 0).reduce((s, c) => s - c.amount, 0) - owed;
  const moneyReceived = flows.filter((c) => c.amount > 0).reduce((s, c) => s + c.amount, 0);
  const realValue = flows
    .filter((c) => c.amount > 0)
    .reduce((s, c) => s + realValueOf(c.amount, c.month, globals.inflationPct), 0);
  return { totalInvested, moneyReceived, totalGain: moneyReceived - totalInvested - owed, xirrPct: summaryReturnPct(flows), realValue };
}

/**
 * Derives every SummaryMetrics field from cashflows + timeline so all calculators
 * define the headline numbers identically (the comparison guarantee). The core summary is
 * pre-tax; `afterTax` carries the same measures on the taxed cashflows.
 */
export function buildStandardResult(parts: ResultParts): StandardResult {
  const { globals, timeline } = parts;
  const byMonth = (a: Cashflow, b: Cashflow): number => a.month - b.month;
  const sorted = [...parts.cashflows].sort(byMonth);
  const taxedSorted = [...parts.afterTaxCashflows].sort(byMonth);
  const core = summarise(sorted, globals);
  const taxed = summarise(taxedSorted, globals);
  const last = timeline[timeline.length - 1];
  return {
    calculatorId: parts.calculatorId,
    startDate: globals.startDate,
    horizonMonths: globals.horizonMonths,
    cashflows: sorted,
    timeline,
    summary: {
      totalInvested: core.totalInvested,
      finalValue: last ? last.value : 0,
      totalGain: core.totalGain,
      xirrPct: core.xirrPct,
      moneyReceived: core.moneyReceived,
      realValue: core.realValue,
      liquidityDays: parts.liquidityDays,
      risk: parts.risk,
    },
    breakdown: parts.breakdown,
    warnings: parts.warnings ?? [],
    afterTax: {
      cashflows: taxedSorted,
      summary: { totalGain: taxed.totalGain, moneyReceived: taxed.moneyReceived, xirrPct: taxed.xirrPct, realValue: taxed.realValue },
    },
  };
}
