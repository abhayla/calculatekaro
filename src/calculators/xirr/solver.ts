/** The XIRR rule (Excel): sum of amount / (1 + r)^(days / 365) = 0, solved by scanning ln(1 + r) and bisecting every sign change. */

export interface DatedFlow {
  /** Days from the earliest date. */
  days: number;
  /** Negative = money put in, positive = money back. */
  amount: number;
}

export type Solved =
  | {
      status: "ok";
      /** The rate used as the answer, in percent a year. */
      ratePct: number;
      /** Every rate found inside the scan, nearest to zero first. */
      roots: number[];
      /** The rate lies above the top of the scan. */
      aboveScan: boolean;
      /** The rate lies below the bottom of the scan. */
      belowScan: boolean;
    }
  | { status: "none" };

export const SCAN_BOTTOM_PCT = -99.9999999999;
export const SCAN_TOP_PCT = 100_000_000;
const SCAN_STEPS = 4_000;
const DAYS_PER_YEAR = 365;
const X_BOTTOM = Math.log(1e-12);
const X_TOP = Math.log(1_000_001);
const BISECT_WIDTH = 1e-12;
const SMALLEST_NORMAL = 2.2250738585072014e-308;

interface Point {
  sum: number;
  /** The sum is exactly 0 but some flow's term underflowed, so the sign is unknown. */
  undetermined: boolean;
}

const pctOf = (x: number): number => (Math.exp(x) - 1) * 100;

function signOf(n: number): number {
  return n > 0 ? 1 : n < 0 ? -1 : 0;
}

/** Sum of the terms at x = ln(1 + r), scaled so that nothing overflows: only its sign and its zero matter. */
function evaluate(flows: DatedFlow[], years: number[], lastYear: number, x: number): Point {
  let sum = 0;
  let abnormal = false;
  flows.forEach((flow, i) => {
    if (flow.amount === 0) return;
    const exponent = x < 0 ? x * (lastYear - years[i]) : -x * years[i];
    const term = flow.amount * Math.exp(exponent);
    if (!Number.isFinite(term) || Math.abs(term) < SMALLEST_NORMAL) abnormal = true;
    if (Number.isFinite(term)) sum += term;
  });
  return { sum, undetermined: sum === 0 && abnormal };
}

function amountOnFirstDay(flows: DatedFlow[], fromEnd: boolean): number {
  const byDay = new Map<number, number>();
  for (const f of flows) byDay.set(f.days, (byDay.get(f.days) ?? 0) + f.amount);
  const days = [...byDay.keys()].sort((a, b) => (fromEnd ? b - a : a - b));
  const day = days.find((d) => byDay.get(d) !== 0);
  return day === undefined ? 0 : byDay.get(day)!;
}

function bisect(flows: DatedFlow[], years: number[], lastYear: number, from: { x: number; sign: number }, to: { x: number }): number {
  let lo = from.x;
  let hi = to.x;
  let loSign = from.sign;
  while (hi - lo > BISECT_WIDTH) {
    const mid = (lo + hi) / 2;
    const p = evaluate(flows, years, lastYear, mid);
    if (p.sum === 0 && !p.undetermined) return mid;
    const sign = p.undetermined ? loSign : signOf(p.sum);
    if (sign === loSign) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export function solveXirr(flows: DatedFlow[]): Solved {
  const hasMoneyBack = flows.some((f) => f.amount > 0);
  const hasMoneyIn = flows.some((f) => f.amount < 0);
  if (!hasMoneyBack && hasMoneyIn) return { status: "ok", ratePct: -100, roots: [-100], aboveScan: false, belowScan: false };
  if (!hasMoneyBack || !hasMoneyIn) return { status: "none" };

  const everyDayNets = new Map<number, number>();
  for (const f of flows) everyDayNets.set(f.days, (everyDayNets.get(f.days) ?? 0) + f.amount);
  if ([...everyDayNets.values()].every((net) => net === 0)) return { status: "none" };

  const years = flows.map((f) => f.days / DAYS_PER_YEAR);
  const lastYear = Math.max(...years);
  const xs: number[] = [];
  const found: number[] = [];
  let previous: { x: number; sign: number } | null = null;
  let firstSign = 0;
  let lastSign = 0;
  for (let i = 0; i <= SCAN_STEPS; i++) {
    const x = X_BOTTOM + ((X_TOP - X_BOTTOM) * i) / SCAN_STEPS;
    xs.push(x);
    const p = evaluate(flows, years, lastYear, x);
    if (p.undetermined) continue;
    if (p.sum === 0) {
      found.push(x);
      previous = null;
      continue;
    }
    const sign = signOf(p.sum);
    if (firstSign === 0) firstSign = sign;
    lastSign = sign;
    if (previous && previous.sign !== sign) found.push(bisect(flows, years, lastYear, previous, { x }));
    previous = { x, sign };
  }

  if (found.length > 0) {
    const roots = found
      .map(pctOf)
      .sort((a, b) => Math.abs(a) - Math.abs(b) || a - b)
      .filter((r, i, all) => i === 0 || Math.abs(r - all[i - 1]) > 1e-9);
    return { status: "ok", ratePct: roots[0], roots, aboveScan: false, belowScan: false };
  }

  const earliest = amountOnFirstDay(flows, false);
  const latest = amountOnFirstDay(flows, true);
  const above = lastSign !== 0 && earliest !== 0 && signOf(earliest) !== lastSign;
  const below = firstSign !== 0 && latest !== 0 && signOf(latest) !== firstSign;
  if (below) return { status: "ok", ratePct: SCAN_BOTTOM_PCT, roots: [], aboveScan: false, belowScan: true };
  if (above) return { status: "ok", ratePct: SCAN_TOP_PCT, roots: [], aboveScan: true, belowScan: false };
  return { status: "none" };
}
