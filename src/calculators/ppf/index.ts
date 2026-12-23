import { buildStandardResult, cashflowAt, timelinePoint } from "../core/cashflow-math";
import { defaultsFor, defineCalculator } from "../core/schema-validation";
import { smallSavingsRate } from "../core/small-savings-constants";
import type { Cashflow, GlobalAssumptions, InputSchema, InputValues, StandardResult, TimelinePoint } from "../core/types";
import { payoutDateText, rateText, rupeeText, shortDateText } from "./format";

const PPF_RATES = smallSavingsRate("ppf");
const MAX_DEPOSIT_PER_YEAR = 150_000;
const MIN_DEPOSIT_PER_YEAR = 500;
const STANDARD_TERM_YEARS = 15;
const MONTHS_PER_YEAR = 12;
const APRIL = 4;
const MARCH = 3;
const DAYS_PER_YEAR = 365.25;
/** A payout this many months or more before the comparison ends gets the "held as cash" warning. */
const HELD_AS_CASH_WARNING_MONTHS = 12;

const schema: InputSchema = [
  { key: "depositPerYear", label: "Deposit each year", type: "amount", unit: "INR", default: MAX_DEPOSIT_PER_YEAR, min: MIN_DEPOSIT_PER_YEAR, max: MAX_DEPOSIT_PER_YEAR, help: "The most PPF allows is ₹1.5 lakh in a financial year (April to March)." },
  {
    key: "payMode", label: "How you deposit", type: "select", default: "yearly",
    options: [{ value: "yearly", label: "Once a year" }, { value: "monthly", label: "Every month" }],
    help: "Once a year: the whole amount goes in at the start of each financial year (April). Every month: the yearly amount is split into 12 and you earn a little less interest.",
  },
  {
    key: "termYears", label: "Account term", type: "select", default: "15",
    options: [
      { value: "15", label: "15 years (standard)" },
      { value: "20", label: "20 years (extend once)" },
      { value: "25", label: "25 years (extend twice)" },
      { value: "30", label: "30 years (extend 3 times)" },
      { value: "35", label: "35 years (extend 4 times)" },
    ],
    help: "To extend the account for 5 more years and keep depositing, you must apply within a year of maturity.",
  },
  { key: "ratePct", label: "Interest rate", type: "percent", unit: "% p.a.", default: PPF_RATES.ratePct, min: 0, max: 15, help: "The government resets this every quarter. Change it to see another rate." },
];

/** Everything the page needs about one account run to its payout, before the comparison horizon cuts it. */
export interface PpfRun {
  /** Months from the start month to the payout month (1 April). */
  maturityMonth: number;
  payoutYear: number;
  payoutDate: string;
  /** Deposit paid in each month 0..maturityMonth-1 (0 where nothing is paid). */
  deposits: number[];
  /** Account value at the START of each month 0..maturityMonth, before that month's deposit. */
  values: number[];
  payout: number;
  totalDeposited: number;
  interest: number;
  depositCount: number;
}

function parseStart(startDate: string): { year: number; month: number } {
  const [year, month] = startDate.split("-").map(Number);
  return { year, month };
}

/** PPF counts the term from the end of the financial year of opening: an April-to-December opening ends in the next calendar year. */
function maturityMonthFor(startDate: string, termYears: number): { months: number; payoutYear: number } {
  const { year, month } = parseStart(startDate);
  const firstFinancialYearEnds = month >= APRIL ? year + 1 : year;
  const payoutYear = firstFinancialYearEnds + termYears;
  return { months: (payoutYear - year) * MONTHS_PER_YEAR + (APRIL - month), payoutYear };
}

const calendarMonth = (startMonth: number, offset: number): number => ((startMonth - 1 + offset) % MONTHS_PER_YEAR) + 1;

function depositSchedule(depositPerYear: number, monthly: boolean, startMonth: number, months: number): number[] {
  return Array.from({ length: months }, (_, m) => {
    if (monthly) return depositPerYear / MONTHS_PER_YEAR;
    return m === 0 || calendarMonth(startMonth, m) === APRIL ? depositPerYear : 0;
  });
}

/** The full account from the first deposit to the payout. Interest is on the lowest balance of each month (deposits assumed in by the 5th) and credited each 31 March. */
export function ppfRun(inputs: InputValues, startDate: string): PpfRun {
  const typed = { ...defaultsFor(schema), ...inputs };
  const monthlyRatePct = (typed.ratePct as number) / MONTHS_PER_YEAR / 100;
  const { months, payoutYear } = maturityMonthFor(startDate, Number(typed.termYears));
  const startMonth = parseStart(startDate).month;
  const deposits = depositSchedule(typed.depositPerYear as number, typed.payMode === "monthly", startMonth, months);

  let credited = 0;
  let paidThisYear = 0;
  let accrued = 0;
  const values: number[] = [];
  deposits.forEach((deposit, m) => {
    values.push(credited + paidThisYear + accrued);
    paidThisYear += deposit;
    accrued += (credited + paidThisYear) * monthlyRatePct;
    if (calendarMonth(startMonth, m) === MARCH) {
      credited += paidThisYear + accrued;
      paidThisYear = 0;
      accrued = 0;
    }
  });
  const payout = credited + paidThisYear + accrued;
  values.push(payout);
  const totalDeposited = deposits.reduce((sum, d) => sum + d, 0);
  return {
    maturityMonth: months, payoutYear, payoutDate: payoutDateText(payoutYear), deposits, values, payout,
    totalDeposited, interest: payout - totalDeposited, depositCount: deposits.filter((d) => d > 0).length,
  };
}

/** The one-sentence answer; it is about the payout, whatever the comparison horizon is. */
export function headlineFor(inputs: InputValues, startDate: string): string {
  const run = ppfRun(inputs, startDate);
  return `Your PPF pays ${rupeeText(run.payout)} on ${run.payoutDate}, all tax-free.`;
}

function horizonWarnings(run: PpfRun, horizon: number): string[] {
  const where = `on ${run.payoutDate} (month ${run.maturityMonth} of the comparison)`;
  if (run.maturityMonth > horizon) {
    const yearsNeeded = Math.ceil(run.maturityMonth / MONTHS_PER_YEAR);
    return [`PPF cannot normally be closed before it matures ${where}. The figures stop at month ${horizon} and show what the account is worth then. Set Years to look ahead to ${yearsNeeded} or more to see the payout.`];
  }
  if (horizon - run.maturityMonth >= HELD_AS_CASH_WARNING_MONTHS) {
    return [`Your PPF pays out ${where}, but you are comparing over ${horizon} months. The money is held as cash and not invested again.`];
  }
  return [];
}

function breakdownFor(run: PpfRun, ratePct: number): StandardResult["breakdown"] {
  const governmentRate = `Rates as of ${shortDateText(PPF_RATES.checkedOn)}: ${PPF_RATES.ratePct}% for ${PPF_RATES.quarter} (${PPF_RATES.notice}).`;
  return [
    { key: "totalDeposited", label: "Total you deposit, to the payout date", value: run.totalDeposited, format: "inr" },
    { key: "interestEarned", label: "Interest you earn (tax-free)", value: run.interest, format: "inr" },
    { key: "payout", label: "PPF pays out, on the payout date", value: run.payout, format: "inr" },
    { key: "payoutDate", label: "Payout date", value: run.payoutDate, format: "text" },
    { key: "rateUsed", label: "Interest rate used", value: `${rateText(ratePct)} a year, the same every year`, format: "text", note: governmentRate },
    { key: "tax", label: "Tax", value: "Tax-free", format: "text", note: "PPF interest and the payout are tax-free. Under the new regime the deposit gives no tax saving. Planning figures, not tax advice." },
  ];
}

function compute(inputs: InputValues, globals: GlobalAssumptions): StandardResult {
  const run = ppfRun(inputs, globals.startDate);
  const horizon = globals.horizonMonths;
  const exitMonth = Math.min(run.maturityMonth, horizon);
  const exitAmount = run.values[exitMonth];
  const flows = (): Cashflow[] => [
    ...run.deposits.flatMap((d, m) => (d > 0 && m < exitMonth ? [cashflowAt(globals, m, -d, "Deposit")] : [])),
    cashflowAt(globals, exitMonth, exitAmount, "PPF payout", "exit"),
  ];
  const timeline: TimelinePoint[] = Array.from({ length: horizon + 1 }, (_, m) => timelinePoint(globals, m, run.values[Math.min(m, run.maturityMonth)]));
  return buildStandardResult({
    calculatorId: "ppf",
    globals,
    cashflows: flows(),
    afterTaxCashflows: flows(),
    timeline,
    liquidityDays: Math.round((run.maturityMonth * DAYS_PER_YEAR) / MONTHS_PER_YEAR),
    risk: "low",
    warnings: horizonWarnings(run, horizon),
    breakdown: breakdownFor(run, (inputs.ratePct as number) ?? PPF_RATES.ratePct),
  });
}

export default defineCalculator({
  manifest: {
    id: "ppf", name: "PPF", category: "Investing", version: "1.0.0", icon: "🏦",
    blurb: "What will my PPF pay at maturity?", defaultHorizonYears: 16,
  },
  schema,
  compute,
});
