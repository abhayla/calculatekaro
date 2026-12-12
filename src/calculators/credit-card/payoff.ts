/** Credit-card payoff on a revolving balance with no new spends. Pure, framework-free. */

const MONTHS_PER_YEAR = 12;
/** A plan still unpaid after this long is reported as "never clears" (50 years). */
export const MAX_PAYOFF_MONTHS = 600;
const PAISA = 0.005;

export interface CardParams {
  outstanding: number;
  /** Finance charge, % per month. */
  monthlyRatePct: number;
  /** Minimum amount due as % of the month's balance. */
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
  payment: number;
  closing: number;
}

export interface Payoff {
  rows: PayoffRow[];
  totalInterest: number;
  totalGst: number;
  totalPaid: number;
  /** False when the balance is still unpaid at MAX_PAYOFF_MONTHS. */
  cleared: boolean;
}

function minimumDue(balance: number, p: CardParams): number {
  return Math.min(balance, Math.max(p.minimumDueFloor, (balance * p.minimumDuePct) / 100));
}

/**
 * Each month: interest (and GST on it) is added to the balance, then the payment is taken.
 * `fixedPayment` undefined = pay only the minimum due; otherwise pay the fixed amount, never less than the minimum due.
 */
export function buildPayoff(p: CardParams, fixedPayment?: number): Payoff {
  const rows: PayoffRow[] = [];
  let balance = Math.max(0, p.outstanding);
  let totalInterest = 0;
  let totalGst = 0;
  let totalPaid = 0;
  for (let month = 1; balance > PAISA && month <= MAX_PAYOFF_MONTHS; month++) {
    const interest = (balance * p.monthlyRatePct) / 100;
    const gst = (interest * p.gstOnInterestPct) / 100;
    balance += interest + gst;
    const due = minimumDue(balance, p);
    const payment = Math.min(balance, fixedPayment === undefined ? due : Math.max(fixedPayment, due));
    balance -= payment;
    if (balance <= PAISA) balance = 0;
    rows.push({ month, interest, gst, payment, closing: balance });
    totalInterest += interest;
    totalGst += gst;
    totalPaid += payment;
  }
  return { rows, totalInterest, totalGst, totalPaid, cleared: balance === 0 };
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
