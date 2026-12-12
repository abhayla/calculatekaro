/** Credit-card payoff on a revolving balance with no new spends. Pure, framework-free. */

const MONTHS_PER_YEAR = 12;
/** Schedules stop here (50 years); a balance still left is reported as not cleared. */
export const MAX_PAYOFF_MONTHS = 600;
const PAISA = 0.005;
/** A balance under one rupee is written off as settled. */
const SETTLED_BELOW = 1;

export interface CardParams {
  outstanding: number;
  /** Finance charge, % per month. */
  monthlyRatePct: number;
  /** Share of the balance billed as minimum due, on top of the month's interest and GST. */
  minimumDuePct: number;
  /** Banks never bill less than this as the minimum due. */
  minimumDueFloor: number;
  /** GST charged on the interest, %; 0 to leave it out. */
  gstOnInterestPct: number;
}

export interface PayoffRow {
  month: number;
  interest: number;
  gst: number;
  /** What the bank bills as minimum due this month. */
  minimumDue: number;
  payment: number;
  closing: number;
}

export interface Payoff {
  rows: PayoffRow[];
  totalInterest: number;
  totalGst: number;
  totalPaid: number;
  /** False when a balance is still left at MAX_PAYOFF_MONTHS. */
  cleared: boolean;
  /** Balance left when the schedule stops (0 when cleared). */
  closing: number;
  /** Months in which the fixed payment was below the minimum due, so the minimum due was paid instead. */
  monthsBelowMinimum: number;
}

/**
 * Each month the bank bills the interest and the GST on it in full, plus a share of the balance
 * (RBI's card directions bar a minimum due that lets the debt grow). So the debt falls every month.
 * `fixedPayment` undefined = pay only the minimum due; otherwise pay the fixed amount, never less than the minimum due.
 */
export function buildPayoff(p: CardParams, fixedPayment?: number): Payoff {
  const rows: PayoffRow[] = [];
  let balance = Math.max(0, p.outstanding);
  let totalInterest = 0;
  let totalGst = 0;
  let totalPaid = 0;
  let monthsBelowMinimum = 0;
  for (let month = 1; balance >= SETTLED_BELOW && month <= MAX_PAYOFF_MONTHS; month++) {
    const interest = (balance * p.monthlyRatePct) / 100;
    const gst = (interest * p.gstOnInterestPct) / 100;
    const owed = balance + interest + gst;
    const minimumDue = Math.min(owed, Math.max(p.minimumDueFloor, interest + gst + (balance * p.minimumDuePct) / 100));
    if (fixedPayment !== undefined && fixedPayment < minimumDue) monthsBelowMinimum++;
    const payment = Math.min(owed, fixedPayment === undefined ? minimumDue : Math.max(fixedPayment, minimumDue));
    balance = owed - payment;
    if (balance < PAISA) balance = 0;
    rows.push({ month, interest, gst, minimumDue, payment, closing: balance });
    totalInterest += interest;
    totalGst += gst;
    totalPaid += payment;
  }
  const cleared = balance < SETTLED_BELOW;
  return { rows, totalInterest, totalGst, totalPaid, cleared, closing: cleared ? 0 : balance, monthsBelowMinimum };
}

/** Nominal yearly rate (monthly × 12) and the effective yearly rate with monthly compounding, both in %. */
export function yearlyRates(monthlyRatePct: number): { nominalPct: number; effectivePct: number } {
  return {
    nominalPct: monthlyRatePct * MONTHS_PER_YEAR,
    effectivePct: (Math.pow(1 + monthlyRatePct / 100, MONTHS_PER_YEAR) - 1) * 100,
  };
}

export function durationText(months: number): string {
  const years = Math.floor(months / MONTHS_PER_YEAR);
  const rest = months % MONTHS_PER_YEAR;
  const parts: string[] = [];
  if (years > 0) parts.push(`${years} year${years === 1 ? "" : "s"}`);
  if (rest > 0 || years === 0) parts.push(`${rest} month${rest === 1 ? "" : "s"}`);
  return parts.join(" ");
}
