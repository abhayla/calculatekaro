/** Month-by-month schedule for an under-construction home: staged builder payments, pre-EMI or full EMI, then EMI. Pure, framework-free. */

import { emiFor } from "../core/loan-math";

const MONTHS_PER_YEAR = 12;
/** Default plan: the builder asks for an equal slice of the price at the start of every quarter of construction. */
export const MONTHS_PER_INSTALMENT = 3;
const RESIDUE = 0.005;
/** Percentages are typed by hand; a plan within this much of 100% counts as 100%. */
const PCT_TOLERANCE = 0.01;

/** What the buyer pays the bank while the flat is being built. */
export type ConstructionMode = "pre-emi" | "builder-pays" | "full-emi";

/** Money the buyer owes the builder `month` months after booking (0 = booking day). */
export interface BuilderPayment {
  month: number;
  amount: number;
  label: string;
}

/** One row of a custom plan, as a builder lists it: a stage, the month it falls due (0 = booking month) and the share of the price demanded at that stage. */
export interface PlanRow {
  stage: string;
  month: number;
  /** This stage's own share of the price, as printed in the builder's list (not a running total). */
  pct: number;
}

export interface UnderConstructionParams {
  price: number;
  /** Own money, used up first against the builder's payments; never part of the loan. */
  upfront: number;
  possessionMonths: number;
  /** false = the buyer pays the builder from own money: no loan, no interest. */
  hasLoan: boolean;
  ratePct: number;
  /** Months of EMI after possession. */
  tenureMonths: number;
  mode: ConstructionMode;
  /** Stamp duty and registration: one amount paid from own pocket at booking, outside the builder's 100% and never funded by the loan. Default 0. */
  stampDuty?: number;
  /** The builder's payment plan; defaults to `evenPlan`. */
  payments?: BuilderPayment[];
}

export type Phase = "construction" | "emi";

export interface ScheduleMonth {
  /** 1 = first month after booking. */
  month: number;
  /** Loan year, 1-based: months 1..12 are year 1. */
  year: number;
  phase: Phase;
  /** Loan outstanding during the month, after any new disbursement (0 without a loan). */
  loanAmount: number;
  /** Interest the loan accrues this month, whoever pays it. */
  interest: number;
  principal: number;
  /** What the buyer pays the bank this month (0 while the builder pays pre-EMI). */
  payment: number;
  /** Interest the builder pays instead of the buyer. */
  paidByBuilder: number;
  /** Own money paid to the builder at the start of this month (never part of the loan). */
  ownToBuilder: number;
  /** Loan outstanding at month end. */
  closing: number;
  /** Price not yet paid to the builder at month end, funded by the loan or by own money. */
  unpaidPrice: number;
}

export interface OwnPayment {
  month: number;
  amount: number;
  label: string;
}

export interface UnderConstructionPlan {
  months: ScheduleMonth[];
  /** Own money paid to the builder, dated by when the builder is paid. */
  ownPayments: OwnPayment[];
  loanTotal: number;
  stampDuty: number;
  /** First EMI after possession (0 without a loan). */
  emiAfterPossession: number;
  constructionInterest: number;
  buyerInterestToPossession: number;
  buyerInterestTotal: number;
  loanAtPossession: number;
  /** Price + stamp duty and registration + interest the buyer has paid by possession. */
  costAtPossession: number;
  /** Price + stamp duty and registration + all interest the buyer pays. */
  costAtLoanEnd: number;
}

const monthlyRate = (ratePct: number): number => ratePct / 100 / MONTHS_PER_YEAR;

export function instalmentCountFor(possessionMonths: number): number {
  return Math.max(1, Math.ceil(possessionMonths / MONTHS_PER_INSTALMENT));
}

/** The default plan: the upfront payment at booking, then the rest in equal slices at the start of each quarter. */
export function evenPlan(price: number, upfront: number, possessionMonths: number): BuilderPayment[] {
  const own = Math.min(Math.max(0, upfront), price);
  const count = instalmentCountFor(Math.max(1, Math.round(possessionMonths)));
  const slice = (price - own) / count;
  const slices = Array.from({ length: count }, (_, k) => ({ month: k * MONTHS_PER_INSTALMENT, amount: slice, label: `Instalment ${k + 1}` }));
  return [{ month: 0, amount: own, label: "Upfront payment" }, ...slices].filter((p) => p.amount > 0);
}

/** The amount due at each stage. */
export function planFromRows(price: number, rows: PlanRow[]): BuilderPayment[] {
  return rows
    .map((r, i) => ({ month: Math.round(r.month), amount: (price * r.pct) / 100, label: r.stage.trim() || `Stage ${i + 1}` }))
    .filter((payment) => payment.amount > 0)
    .sort((a, b) => a.month - b.month);
}

/** Running total of the price demanded after each row, in the order the rows are listed. */
export function runningTotals(rows: PlanRow[]): number[] {
  let total = 0;
  return rows.map((r) => (total += r.pct));
}

/** Whole calendar months from the plan's start to a row's date (day of month ignored); NaN when the date is missing or malformed. */
export function monthsFromStart(startIso: string, dateIso: string): number {
  const start = /^(\d{4})-(\d{2})/.exec(startIso);
  const date = /^(\d{4})-(\d{2})/.exec(dateIso);
  if (!start || !date) return NaN;
  return (Number(date[1]) - Number(start[1])) * MONTHS_PER_YEAR + (Number(date[2]) - Number(start[2]));
}

/** Plain-language problems with a custom plan; empty when it is usable. Never adjusts the rows. */
export function planProblems(rows: PlanRow[], possessionMonths: number, nameMonth: (offset: number) => string = (m) => `month ${m}`): string[] {
  if (rows.length === 0) return ["Add at least one payment row."];
  const problems: string[] = [];
  const missing = rows.map((r, i) => (Number.isFinite(r.month) ? 0 : i + 1)).filter(Boolean);
  if (missing.length > 0) problems.push(`Row ${missing.join(", ")} ${missing.length === 1 ? "has" : "have"} no date. Interest cannot be worked out without one.`);
  const dated = rows.filter((r) => Number.isFinite(r.month));
  if (dated.some((r) => r.month < 0)) problems.push("A row is dated before booking. Booking is the first month of the plan.");
  const late = dated.filter((r) => r.month > possessionMonths);
  if (late.length > 0) problems.push(`${late.length === 1 ? "A row falls" : `${late.length} rows fall`} after possession (${nameMonth(possessionMonths)}). Move ${late.length === 1 ? "it" : "them"} to ${nameMonth(possessionMonths)} or earlier.`);
  if (dated.some((r, i) => i > 0 && r.month < dated[i - 1].month)) problems.push("The dates must run in order, earliest first, so the running total adds up as the building goes up.");
  if (rows.some((r) => !(r.pct >= 0))) problems.push("Each stage's % must be 0 or more.");
  const total = rows.reduce((sum, r) => sum + (r.pct >= 0 ? r.pct : 0), 0);
  if (Math.abs(total - 100) > PCT_TOLERANCE) problems.push(`The stages add up to ${Number(total.toFixed(2))}% of the price; they must add up to 100%.`);
  return problems;
}

export interface PaymentSplit extends BuilderPayment {
  /** Part paid from the buyer's own upfront money. */
  fromOwn: number;
  /** Part the bank pays. */
  fromLoan: number;
}

/** How each builder payment is funded, in the order given: own upfront money is used first, the bank pays the rest. */
export function splitEachPayment(payments: BuilderPayment[], upfront: number, hasLoan: boolean): PaymentSplit[] {
  let pool = hasLoan ? Math.max(0, upfront) : Infinity;
  return payments.map((p) => {
    const fromOwn = Math.min(pool, p.amount);
    pool -= fromOwn;
    return { ...p, fromOwn, fromLoan: p.amount - fromOwn };
  });
}

/** Splits each builder payment between own money (used first) and the loan. */
function splitPayments(payments: BuilderPayment[], upfront: number, hasLoan: boolean): { own: OwnPayment[]; loan: Map<number, number> } {
  const own: OwnPayment[] = [];
  const loan = new Map<number, number>();
  for (const p of splitEachPayment(payments, upfront, hasLoan)) {
    if (p.fromOwn > 0) own.push({ month: p.month, amount: p.fromOwn, label: p.label });
    if (p.fromLoan > 0) loan.set(p.month, (loan.get(p.month) ?? 0) + p.fromLoan);
  }
  return { own, loan };
}

/** The schedule row (1-based) in which a builder payment due `month` months after booking is paid; the last row takes anything later. */
function rowOf(month: number, lastRow: number): number {
  return Math.min(month + 1, lastRow);
}

function sumByRow(items: { month: number; amount: number }[], lastRow: number): Map<number, number> {
  const byRow = new Map<number, number>();
  for (const item of items) byRow.set(rowOf(item.month, lastRow), (byRow.get(rowOf(item.month, lastRow)) ?? 0) + item.amount);
  return byRow;
}

export function buildPlan(p: UnderConstructionParams): UnderConstructionPlan {
  const possession = Math.max(1, Math.round(p.possessionMonths));
  const tenure = p.hasLoan ? Math.max(1, Math.round(p.tenureMonths)) : 0;
  const payments = p.payments ?? evenPlan(p.price, p.upfront, possession);
  const { own, loan: loanPayments } = splitPayments(payments, p.upfront, p.hasLoan);
  const loanTotal = [...loanPayments.values()].reduce((a, b) => a + b, 0);
  const totalPaid = payments.reduce((a, b) => a + b.amount, 0);
  const stampDuty = Math.max(0, p.stampDuty ?? 0);
  const rate = monthlyRate(p.ratePct);
  const totalMonths = possession + tenure;
  const dueAt = sumByRow(payments, totalMonths);
  const ownAt = sumByRow(own, totalMonths);
  const loanAt = sumByRow([...loanPayments].map(([month, amount]) => ({ month, amount })), totalMonths);

  const months: ScheduleMonth[] = [];
  let balance = 0;
  let paidToBuilder = 0;
  let emi = 0;
  let constructionInterest = 0;
  let buyerInterestToPossession = 0;
  let buyerInterestTotal = 0;

  for (let month = 1; month <= totalMonths; month++) {
    const phase: Phase = month <= possession ? "construction" : "emi";
    paidToBuilder += dueAt.get(month) ?? 0;
    balance += loanAt.get(month) ?? 0;
    if (p.hasLoan && (loanAt.get(month) ?? 0) > 0 && p.mode === "full-emi") emi = emiFor(balance, p.ratePct, totalMonths - month + 1);
    if (p.hasLoan && month === possession + 1 && p.mode !== "full-emi") emi = emiFor(balance, p.ratePct, tenure);

    const loanAmount = balance;
    const interest = balance * rate;
    const amortises = p.hasLoan && (p.mode === "full-emi" || phase === "emi");
    const paidByBuilder = p.hasLoan && !amortises && p.mode === "builder-pays" ? interest : 0;
    const payment = amortises ? Math.min(emi, balance + interest) : p.hasLoan ? interest - paidByBuilder : 0;
    const principal = amortises ? payment - interest : 0;
    const closing = month === totalMonths || balance - principal < RESIDUE ? 0 : balance - principal;
    balance = closing;

    const buyerInterest = interest - paidByBuilder;
    if (phase === "construction") {
      constructionInterest += interest;
      buyerInterestToPossession += buyerInterest;
    }
    buyerInterestTotal += buyerInterest;
    months.push({
      month,
      year: Math.ceil(month / MONTHS_PER_YEAR),
      phase,
      loanAmount,
      interest,
      principal,
      payment,
      paidByBuilder,
      ownToBuilder: ownAt.get(month) ?? 0,
      closing,
      unpaidPrice: closing + (totalPaid - paidToBuilder),
    });
  }

  return {
    months,
    ownPayments: own,
    loanTotal,
    stampDuty,
    emiAfterPossession: months[possession]?.payment ?? 0,
    constructionInterest,
    buyerInterestToPossession,
    buyerInterestTotal,
    loanAtPossession: (months[possession - 1]?.closing ?? 0) + (loanAt.get(possession + 1) ?? 0),
    costAtPossession: totalPaid + stampDuty + buyerInterestToPossession,
    costAtLoanEnd: totalPaid + stampDuty + buyerInterestTotal,
  };
}
