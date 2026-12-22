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

/** One row of a custom plan: a stage, the month it is expected, and the TOTAL share of the price paid by then (a running total, not this stage's slice). */
export interface PlanRow {
  stage: string;
  month: number;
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
  /** First EMI after possession (0 without a loan). */
  emiAfterPossession: number;
  constructionInterest: number;
  buyerInterestToPossession: number;
  buyerInterestTotal: number;
  loanAtPossession: number;
  /** Price + interest the buyer has paid by possession. */
  costAtPossession: number;
  /** Price + all interest the buyer pays. */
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

const byMonth = (a: PlanRow, b: PlanRow): number => a.month - b.month;

/** The amount due at each stage: the rise in the running total since the row before it. */
export function planFromRows(price: number, rows: PlanRow[]): BuilderPayment[] {
  let paidPct = 0;
  return [...rows].sort(byMonth).flatMap((r, i) => {
    const slicePct = r.pct - paidPct;
    paidPct = Math.max(paidPct, r.pct);
    return slicePct > 0 ? [{ month: Math.round(r.month), amount: (price * slicePct) / 100, label: r.stage.trim() || `Stage ${i + 1}` }] : [];
  });
}

/** Plain-language problems with a custom plan; empty when it is usable. Never adjusts the rows. */
export function planProblems(rows: PlanRow[], possessionMonths: number): string[] {
  if (rows.length === 0) return ["Add at least one payment row."];
  const problems: string[] = [];
  const ordered = [...rows].sort(byMonth);
  if (rows.some((r) => r.month < 0)) problems.push("A month cannot be negative.");
  const late = rows.filter((r) => r.month > possessionMonths);
  if (late.length > 0) problems.push(`${late.length === 1 ? "A row falls" : `${late.length} rows fall`} after possession (month ${possessionMonths}). Move ${late.length === 1 ? "it" : "them"} to month ${possessionMonths} or earlier.`);
  if (rows.some((r) => r.pct < 0 || r.pct > 100 + PCT_TOLERANCE)) problems.push("Each percentage is the total paid by then, so it must be between 0% and 100%.");
  if (ordered.some((r, i) => i > 0 && r.pct < ordered[i - 1].pct)) problems.push("The total paid cannot go down from one date to the next. Each row's % is everything paid so far, not just that stage.");
  const last = ordered[ordered.length - 1].pct;
  if (Math.abs(last - 100) > PCT_TOLERANCE && last < 100) problems.push(`The last row reaches ${Number(last.toFixed(2))}%; the plan must reach 100% of the price.`);
  return problems;
}

/** Splits each builder payment between own money (used first) and the loan. */
function splitPayments(payments: BuilderPayment[], upfront: number, hasLoan: boolean): { own: OwnPayment[]; loan: Map<number, number> } {
  const own: OwnPayment[] = [];
  const loan = new Map<number, number>();
  let pool = hasLoan ? Math.max(0, upfront) : Infinity;
  for (const p of payments) {
    const fromOwn = Math.min(pool, p.amount);
    pool -= fromOwn;
    if (fromOwn > 0) own.push({ month: p.month, amount: fromOwn, label: p.label });
    if (p.amount - fromOwn > 0) loan.set(p.month, (loan.get(p.month) ?? 0) + p.amount - fromOwn);
  }
  return { own, loan };
}

export function buildPlan(p: UnderConstructionParams): UnderConstructionPlan {
  const possession = Math.max(1, Math.round(p.possessionMonths));
  const tenure = p.hasLoan ? Math.max(1, Math.round(p.tenureMonths)) : 0;
  const payments = p.payments ?? evenPlan(p.price, p.upfront, possession);
  const { own, loan: loanPayments } = splitPayments(payments, p.upfront, p.hasLoan);
  const loanTotal = [...loanPayments.values()].reduce((a, b) => a + b, 0);
  const totalPaid = payments.reduce((a, b) => a + b.amount, 0);
  const rate = monthlyRate(p.ratePct);
  const totalMonths = possession + tenure;

  const months: ScheduleMonth[] = [];
  let balance = 0;
  let paidToBuilder = 0;
  let emi = 0;
  let constructionInterest = 0;
  let buyerInterestToPossession = 0;
  let buyerInterestTotal = 0;

  for (let month = 1; month <= Math.max(totalMonths, possession); month++) {
    const phase: Phase = month <= possession ? "construction" : "emi";
    const dueThisMonth = payments.filter((x) => x.month === month - 1).reduce((a, b) => a + b.amount, 0);
    paidToBuilder += dueThisMonth;
    const disbursed = loanPayments.get(month - 1) ?? 0;
    balance += disbursed;
    if (p.hasLoan && disbursed > 0 && p.mode === "full-emi") emi = emiFor(balance, p.ratePct, totalMonths - month + 1);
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
      closing,
      unpaidPrice: closing + (totalPaid - paidToBuilder),
    });
  }

  const atPossession = months[possession - 1];
  const dueAtPossession = loanPayments.get(possession) ?? 0;
  return {
    months,
    ownPayments: own,
    loanTotal,
    emiAfterPossession: months[possession]?.payment ?? 0,
    constructionInterest,
    buyerInterestToPossession,
    buyerInterestTotal,
    loanAtPossession: (atPossession?.closing ?? 0) + dueAtPossession,
    costAtPossession: totalPaid + buyerInterestToPossession,
    costAtLoanEnd: totalPaid + buyerInterestTotal,
  };
}
