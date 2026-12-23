import { addMonthsIso, buildStandardResult, cashflowAt, timelinePoint } from "../core/cashflow-math";
import { defaultsFor, defineCalculator } from "../core/schema-validation";
import { smallSavingsRate } from "../core/small-savings-constants";
import type { Cashflow, GlobalAssumptions, InputSchema, InputValues, StandardResult, TimelinePoint } from "../core/types";
import { longDateText, rateText, rupeeText, shortDateText } from "./format";

const SSY_RATES = smallSavingsRate("sukanya");
const MAX_DEPOSIT_PER_YEAR = 150_000;
const MIN_DEPOSIT_PER_YEAR = 250;
const MONTHS_PER_YEAR = 12;
const DEPOSIT_YEARS = 15;
const MATURITY_YEARS = 21;
const DEPOSIT_MONTHS = DEPOSIT_YEARS * MONTHS_PER_YEAR;
const MATURITY_MONTHS = MATURITY_YEARS * MONTHS_PER_YEAR;
const WITHDRAWAL_AGE = 18;
const MARCH = 3;
const DAYS_PER_YEAR = 365.25;
/** A payout this many months or more before the comparison ends gets the "held as cash" warning. */
const HELD_AS_CASH_WARNING_MONTHS = 12;
const AGE_OPTIONS = Array.from({ length: 10 }, (_, age) => ({ value: String(age), label: age === 0 ? "Under 1 year" : age === 1 ? "1 year" : `${age} years` }));

const schema: InputSchema = [
  { key: "girlAge", label: "Daughter's age at opening", type: "select", default: "5", options: AGE_OPTIONS, help: "Whole years on the day you open the account (the start date). She must be under 10 then." },
  { key: "depositPerYear", label: "Deposit each year", type: "amount", unit: "INR", default: MAX_DEPOSIT_PER_YEAR, min: MIN_DEPOSIT_PER_YEAR, max: MAX_DEPOSIT_PER_YEAR, help: "At least ₹250 and at most ₹1.5 lakh in a financial year (April to March)." },
  {
    key: "payMode", label: "How you deposit", type: "select", default: "yearly",
    options: [{ value: "yearly", label: "Once a year" }, { value: "monthly", label: "Every month" }],
    help: "Once a year: the full amount goes in on the day you open the account and again on every anniversary. Every month: one twelfth each month, which earns a little less interest.",
  },
  { key: "ratePct", label: "Interest rate", type: "percent", unit: "% p.a.", default: SSY_RATES.ratePct, min: 0, max: 15, help: "The government sets this every quarter. The same rate is used for every year." },
];

/** Everything the page needs about one account run to its payout, before the comparison horizon cuts it. */
export interface SsyRun {
  maturityMonth: number;
  payoutDate: string;
  /** Her age on the payout date. */
  payoutAge: number;
  /** Deposit paid in each month 0..maturityMonth-1 (0 where nothing is paid). */
  deposits: number[];
  /** Account value at the START of each month 0..maturityMonth, before that month's deposit. */
  values: number[];
  payout: number;
  totalDeposited: number;
  interest: number;
  depositCount: number;
  /** Account value on her 18th birthday, counted from her age at opening. */
  valueAt18: number;
}

const startMonthOf = (startDate: string): number => Number(startDate.split("-")[1]);
const calendarMonth = (startMonth: number, offset: number): number => ((startMonth - 1 + offset) % MONTHS_PER_YEAR) + 1;

function depositSchedule(depositPerYear: number, monthly: boolean): number[] {
  return Array.from({ length: MATURITY_MONTHS }, (_, m) => {
    if (m >= DEPOSIT_MONTHS) return 0;
    if (monthly) return depositPerYear / MONTHS_PER_YEAR;
    return m % MONTHS_PER_YEAR === 0 ? depositPerYear : 0;
  });
}

/** The full account from the first deposit to the payout. Interest is on the lowest balance of each month (deposits assumed in by the 5th) and credited each 31 March. */
export function ssyRun(inputs: InputValues, startDate: string): SsyRun {
  const typed = { ...defaultsFor(schema), ...inputs };
  const monthlyRatePct = (typed.ratePct as number) / MONTHS_PER_YEAR / 100;
  const startMonth = startMonthOf(startDate);
  const deposits = depositSchedule(typed.depositPerYear as number, typed.payMode === "monthly");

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
  const age = Number(typed.girlAge);
  return {
    maturityMonth: MATURITY_MONTHS, payoutDate: longDateText(addMonthsIso(startDate, MATURITY_MONTHS)), payoutAge: age + MATURITY_YEARS,
    deposits, values, payout, totalDeposited, interest: payout - totalDeposited, depositCount: deposits.filter((d) => d > 0).length,
    valueAt18: values[(WITHDRAWAL_AGE - age) * MONTHS_PER_YEAR],
  };
}

/** The one-sentence answer, in the parent's terms: her age and the payout; it is about the payout, whatever the comparison horizon is. */
export function headlineFor(inputs: InputValues, startDate: string): string {
  const run = ssyRun(inputs, startDate);
  return `When your daughter is ${run.payoutAge}, SSY pays ${rupeeText(run.payout)} on ${run.payoutDate}, all tax-free.`;
}

function horizonWarnings(run: SsyRun, horizon: number): string[] {
  const where = `on ${run.payoutDate} (month ${run.maturityMonth} of the comparison)`;
  if (run.maturityMonth > horizon) {
    return [`SSY cannot normally be closed before it matures ${where}. The figures stop at month ${horizon} and show what the account is worth then. Set Years to look ahead to ${MATURITY_YEARS} or more to see the payout.`];
  }
  if (horizon - run.maturityMonth >= HELD_AS_CASH_WARNING_MONTHS) {
    return [`Your SSY pays out ${where}, but you are comparing over ${horizon} months. The money is held as cash and not invested again.`];
  }
  return [];
}

function breakdownFor(run: SsyRun, ratePct: number): StandardResult["breakdown"] {
  const governmentRate = `Rates as of ${shortDateText(SSY_RATES.checkedOn)}: ${SSY_RATES.ratePct}% for ${SSY_RATES.quarter} (${SSY_RATES.notice}).`;
  return [
    { key: "totalDeposited", label: "Total you deposit, to the payout date", value: run.totalDeposited, format: "inr" },
    { key: "interestEarned", label: "Interest you earn (tax-free)", value: run.interest, format: "inr" },
    { key: "payout", label: "SSY pays out, on the payout date", value: run.payout, format: "inr" },
    { key: "payoutDate", label: "Payout date", value: run.payoutDate, format: "text" },
    { key: "valueAt18", label: "Account value when she is 18", value: run.valueAt18, format: "inr" },
    { key: "rateUsed", label: "Interest rate used", value: `${rateText(ratePct)} a year, the same every year`, format: "text", note: governmentRate },
    { key: "tax", label: "Tax", value: "Tax-free", format: "text", note: "SSY interest and the payout are tax-free. Under the new regime the deposit gives no tax saving. Planning figures, not tax advice." },
  ];
}

function compute(inputs: InputValues, globals: GlobalAssumptions): StandardResult {
  const run = ssyRun(inputs, globals.startDate);
  const horizon = globals.horizonMonths;
  const exitMonth = Math.min(run.maturityMonth, horizon);
  const exitAmount = run.values[exitMonth];
  const flows = (): Cashflow[] => [
    ...run.deposits.flatMap((d, m) => (d > 0 && m < exitMonth ? [cashflowAt(globals, m, -d, "Deposit")] : [])),
    cashflowAt(globals, exitMonth, exitAmount, "SSY payout", "exit"),
  ];
  const timeline: TimelinePoint[] = Array.from({ length: horizon + 1 }, (_, m) => timelinePoint(globals, m, run.values[Math.min(m, run.maturityMonth)]));
  return buildStandardResult({
    calculatorId: "sukanya",
    globals,
    cashflows: flows(),
    afterTaxCashflows: flows(),
    timeline,
    liquidityDays: Math.round((run.maturityMonth * DAYS_PER_YEAR) / MONTHS_PER_YEAR),
    risk: "low",
    warnings: horizonWarnings(run, horizon),
    breakdown: breakdownFor(run, (inputs.ratePct as number) ?? SSY_RATES.ratePct),
  });
}

export default defineCalculator({
  manifest: {
    id: "sukanya", name: "Sukanya Samriddhi", category: "Investing", version: "1.0.0", icon: "👧",
    blurb: "What will my Sukanya Samriddhi account give her?", defaultHorizonYears: MATURITY_YEARS,
  },
  schema,
  compute,
});
