/** Reducing-balance home-loan schedule with prepayments and one rate change. Pure, framework-free. */

const MONTHS_PER_YEAR = 12;
/** Banks rarely let a home loan run past this; a rate rise in "keep the EMI" mode is capped here. */
export const MAX_LOAN_MONTHS = 480;
const PAISA = 0.005;

export type PrepaymentMode = "tenure" | "emi";

export interface LoanParams {
  loanAmount: number;
  ratePct: number;
  tenureMonths: number;
  /** Paid at the end of every loan year (month 12, 24, ...) while a balance remains. */
  yearlyPrepayment: number;
  /** "tenure": the EMI stays and the loan ends sooner. "emi": the end date stays and the EMI falls. */
  mode: PrepaymentMode;
  oneTimePrepayment: number;
  /** Month after which the one-time prepayment is made; 0 = none. */
  oneTimePrepaymentMonth: number;
  newRatePct: number;
  /** Number of EMIs paid at the old rate; 0 = the rate never changes. */
  rateChangeAfterMonths: number;
}

export interface ScheduleRow {
  /** 1 = first EMI, one month after disbursal. */
  month: number;
  ratePct: number;
  emi: number;
  interest: number;
  principal: number;
  prepayment: number;
  closing: number;
}

export interface LoanSchedule {
  rows: ScheduleRow[];
  firstEmi: number;
  /** The scheduled EMI when the loan ends (differs from firstEmi after an EMI-reducing prepayment or a rate change). */
  lastEmi: number;
  totalInterest: number;
  totalPrepaid: number;
  /** True when a rate rise forced the EMI up because the old EMI could no longer repay the loan in time. */
  emiRaised: boolean;
}

/** EMI = P·r·(1+r)^n / ((1+r)^n − 1), r = monthly rate; P/n when the rate is zero. */
export function emiFor(principal: number, annualRatePct: number, months: number): number {
  const n = Math.max(1, Math.round(months));
  const r = annualRatePct / 100 / MONTHS_PER_YEAR;
  if (principal <= 0) return 0;
  if (r === 0) return principal / n;
  const growth = Math.pow(1 + r, n);
  return (principal * r * growth) / (growth - 1);
}

/** Months a fixed EMI needs to clear a balance; Infinity when the EMI does not even cover the interest. */
function monthsToClear(balance: number, monthlyRate: number, emi: number): number {
  if (monthlyRate === 0) return emi > 0 ? balance / emi : Infinity;
  const interest = balance * monthlyRate;
  if (emi <= interest) return Infinity;
  return -Math.log(1 - interest / emi) / Math.log(1 + monthlyRate);
}

export function buildSchedule(p: LoanParams): LoanSchedule {
  const tenureMonths = Math.max(1, Math.round(p.tenureMonths));
  const rateAt = (month: number): number =>
    p.rateChangeAfterMonths > 0 && month > p.rateChangeAfterMonths ? p.newRatePct : p.ratePct;
  const rows: ScheduleRow[] = [];
  let balance = Math.max(0, p.loanAmount);
  let emi = emiFor(balance, p.ratePct, tenureMonths);
  const firstEmi = emi;
  let emiRaised = false;
  let totalInterest = 0;
  let totalPrepaid = 0;

  for (let month = 1; balance > PAISA && month <= MAX_LOAN_MONTHS; month++) {
    const ratePct = rateAt(month);
    const monthlyRate = ratePct / 100 / MONTHS_PER_YEAR;
    const remainingOriginal = Math.max(1, tenureMonths - (month - 1));

    if (p.rateChangeAfterMonths > 0 && month === p.rateChangeAfterMonths + 1) {
      const lastAllowed = MAX_LOAN_MONTHS - (month - 1);
      if (p.mode === "emi") emi = emiFor(balance, ratePct, remainingOriginal);
      else if (monthsToClear(balance, monthlyRate, emi) > lastAllowed) {
        emi = emiFor(balance, ratePct, remainingOriginal);
        emiRaised = true;
      }
    }

    const interest = balance * monthlyRate;
    const principal = Math.min(balance, Math.max(0, emi - interest));
    const paidEmi = interest + principal;
    balance -= principal;

    let wanted = 0;
    if (p.yearlyPrepayment > 0 && month % MONTHS_PER_YEAR === 0) wanted += p.yearlyPrepayment;
    if (p.oneTimePrepayment > 0 && month === p.oneTimePrepaymentMonth) wanted += p.oneTimePrepayment;
    const prepayment = Math.min(balance, wanted);
    balance -= prepayment;
    if (balance <= PAISA) balance = 0;

    rows.push({ month, ratePct, emi: paidEmi, interest, principal, prepayment, closing: balance });
    totalInterest += interest;
    totalPrepaid += prepayment;

    if (prepayment > 0 && p.mode === "emi" && balance > 0 && month < tenureMonths) {
      emi = emiFor(balance, rateAt(month + 1), tenureMonths - month);
    }
  }

  return { rows, firstEmi, lastEmi: emi, totalInterest, totalPrepaid, emiRaised };
}

/** The same loan with no prepayments at all (the rate change still applies): the "do nothing" yardstick. */
export function withoutPrepayments(p: LoanParams): LoanParams {
  return { ...p, yearlyPrepayment: 0, oneTimePrepayment: 0, oneTimePrepaymentMonth: 0 };
}

/** "14 years 10 months" style text for a month count. */
export function durationText(months: number): string {
  const years = Math.floor(months / MONTHS_PER_YEAR);
  const rest = months % MONTHS_PER_YEAR;
  const parts: string[] = [];
  if (years > 0) parts.push(`${years} year${years === 1 ? "" : "s"}`);
  if (rest > 0 || years === 0) parts.push(`${rest} month${rest === 1 ? "" : "s"}`);
  return parts.join(" ");
}
