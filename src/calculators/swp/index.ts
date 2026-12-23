import { addMonthsIso, buildStandardResult, cashflowAt, monthlyRateFromAnnualPct, timelinePoint } from "../core/cashflow-math";
import { defineCalculator } from "../core/schema-validation";
import { EQUITY_EXEMPT, EQUITY_LONG_TERM_MONTHS, EQUITY_LTCG_PCT, EQUITY_STCG_PCT } from "../core/tax-constants";
import type { Cashflow, GlobalAssumptions, InputSchema, InputValues, StandardResult, TimelinePoint } from "../core/types";

const schema: InputSchema = [
  { key: "investment", label: "Total investment", type: "amount", unit: "INR", default: 5_000_000, min: 0, max: 1_000_000_000, help: "Lump sum you invest on the start date." },
  { key: "monthlyWithdrawal", label: "Monthly withdrawal", type: "amount", unit: "INR", default: 30_000, min: 0, max: 100_000_000, help: "The first withdrawal is on the start date, then one every month." },
  { key: "returnPct", label: "Expected return", type: "percent", unit: "% p.a.", default: 10, min: -50, max: 50, help: "10 means 10% a year, the same every year. Markets are not guaranteed." },
  { key: "withdrawalIncreasePct", label: "Increase withdrawal every year by", type: "percent", unit: "%", default: 0, optional: true, min: 0, max: 50, advanced: true, help: "Raises the monthly withdrawal by this % after every 12 months. Leave blank for none." },
  {
    key: "fundType", label: "Fund type", type: "select", default: "equity",
    options: [{ value: "equity", label: "Equity fund (also hybrids with 65% or more in equity)" }, { value: "debt", label: "Debt fund (gain taxed at your slab)" }],
    help: "Decides how the gain inside each withdrawal is taxed.",
  },
];

/** The most months "money lasts" looks ahead, whatever the horizon. */
const MAX_LASTS_MONTHS = 1200;
const TOLERANCE_RUPEES = 0.005;
const TOLERANCE_RELATIVE = 1e-9;

export type MoneyLasts =
  | { kind: "noInvestment" }
  | { kind: "none" }
  | { kind: "firstNotCovered" }
  | { kind: "over100" }
  | { kind: "months"; months: number };

interface Plan {
  investment: number;
  withdrawal: number;
  rate: number;
  increase: number;
}

function planFrom(inputs: InputValues): Plan {
  return {
    investment: inputs.investment as number,
    withdrawal: inputs.monthlyWithdrawal as number,
    rate: monthlyRateFromAnnualPct(inputs.returnPct as number),
    increase: 1 + ((inputs.withdrawalIncreasePct as number | null) ?? 0) / 100,
  };
}

const plannedWithdrawal = (plan: Plan, month: number): number => plan.withdrawal * Math.pow(plan.increase, Math.floor(month / 12));
const tolerance = (balance: number): number => Math.max(TOLERANCE_RUPEES, TOLERANCE_RELATIVE * balance);

/** What the balance can pay this month: the whole planned amount, or (when it falls short by more than the tolerance) everything left. */
function payable(balance: number, planned: number): { paid: number; short: boolean } {
  if (planned - balance <= tolerance(balance)) return { paid: Math.min(planned, balance), short: false };
  return { paid: balance, short: true };
}

/** How long the money lasts, looking up to 100 years ahead whatever the horizon (a pure function of the typed numbers, no tax). */
export function moneyLasts(inputs: InputValues, _globals: GlobalAssumptions): MoneyLasts {
  const plan = planFrom({ investment: 5_000_000, monthlyWithdrawal: 30_000, returnPct: 10, ...inputs });
  if (plan.investment <= 0) return { kind: "noInvestment" };
  if (plan.withdrawal <= 0) return { kind: "none" };
  let balance = plan.investment;
  for (let m = 0; m <= MAX_LASTS_MONTHS; m++) {
    const { paid, short } = payable(balance, plannedWithdrawal(plan, m));
    if (short) return m === 0 ? { kind: "firstNotCovered" } : { kind: "months", months: m };
    balance = (balance - paid) * (1 + plan.rate);
  }
  return { kind: "over100" };
}

function monthsText(months: number): string {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const unit = (n: number, word: string): string => `${n} ${word}${n === 1 ? "" : "s"}`;
  return [years > 0 ? unit(years, "year") : "", rest > 0 ? unit(rest, "month") : ""].filter(Boolean).join(" ");
}

/** The text the Compare table shows for "Money lasts". */
export function lastsCell(lasts: MoneyLasts): string {
  switch (lasts.kind) {
    case "noInvestment": return "no investment";
    case "none": return "no withdrawals";
    case "firstNotCovered": return "not the first withdrawal";
    case "over100": return "more than 100 years";
    case "months": return monthsText(lasts.months);
  }
}

/** The one-sentence answer above the detail. */
export function headlineFor(lasts: MoneyLasts): string {
  switch (lasts.kind) {
    case "noInvestment": return "Enter an amount to invest";
    case "none": return "You are not withdrawing anything.";
    case "firstNotCovered": return "Your money does not cover the first withdrawal.";
    case "over100": return "Your money lasts more than 100 years.";
    case "months": return `Your money lasts ${monthsText(lasts.months)}.`;
  }
}

function financialYearOf(isoDate: string): number {
  const [year, month] = isoDate.split("-").map(Number);
  return month >= 4 ? year : year - 1;
}

interface TaxState {
  /** Long-term gain already counted in each financial year (keyed by the year it starts, 2026 = Apr 2026 to Mar 2027). */
  longTermGainByYear: Map<number, number>;
}

/** Tax (₹) on the gain inside one redemption taken after `monthsHeld` months. All units were bought on the start date, so oldest-first and average cost agree. */
function taxOnGain(gain: number, monthsHeld: number, isoDate: string, fundType: string, slabPct: number, state: TaxState): number {
  if (gain <= 0) return 0;
  if (fundType !== "equity") return gain * (slabPct / 100);
  if (monthsHeld <= EQUITY_LONG_TERM_MONTHS) return gain * (EQUITY_STCG_PCT / 100);
  const year = financialYearOf(isoDate);
  const before = state.longTermGainByYear.get(year) ?? 0;
  state.longTermGainByYear.set(year, before + gain);
  const taxable = Math.max(0, before + gain - Math.max(before, EQUITY_EXEMPT));
  return taxable * (EQUITY_LTCG_PCT / 100);
}

export interface SwpRun {
  cashflows: Cashflow[];
  afterTaxCashflows: Cashflow[];
  timeline: TimelinePoint[];
  totalWithdrawn: number;
  totalTax: number;
  finalBalance: number;
  /** First withdrawal (counted from 1) the balance could not pay in full inside the horizon, or null. */
  firstShortWithdrawal: number | null;
  unpaid: number;
}

export function runSwp(inputs: InputValues, globals: GlobalAssumptions): SwpRun {
  const horizon = globals.horizonMonths;
  const plan = planFrom(inputs);
  const fundType = inputs.fundType as string;
  const state: TaxState = { longTermGainByYear: new Map() };
  const cashflows: Cashflow[] = [cashflowAt(globals, 0, -plan.investment, "Investment")];
  const afterTaxCashflows: Cashflow[] = [cashflowAt(globals, 0, -plan.investment, "Investment")];
  const timeline: TimelinePoint[] = [];
  const run: SwpRun = { cashflows, afterTaxCashflows, timeline, totalWithdrawn: 0, totalTax: 0, finalBalance: 0, firstShortWithdrawal: null, unpaid: 0 };
  let balance = plan.investment;
  let nav = 1;

  for (let m = 0; m < horizon; m++) {
    timeline.push(timelinePoint(globals, m, balance));
    const planned = plan.investment > 0 ? plannedWithdrawal(plan, m) : 0;
    const { paid, short } = payable(balance, planned);
    if (short && run.firstShortWithdrawal === null) run.firstShortWithdrawal = m + 1;
    run.unpaid += planned - paid;
    if (paid > 0) {
      const tax = taxOnGain(paid * (1 - 1 / nav), m, addMonthsIso(globals.startDate, m), fundType, globals.taxSlabPct, state);
      run.totalWithdrawn += paid;
      run.totalTax += tax;
      cashflows.push(cashflowAt(globals, m, paid, "Monthly withdrawal"));
      afterTaxCashflows.push(cashflowAt(globals, m, paid - tax, "Monthly withdrawal (after tax)"));
    }
    balance = (balance - paid) * (1 + plan.rate);
    nav *= 1 + plan.rate;
  }

  timeline.push(timelinePoint(globals, horizon, balance));
  run.finalBalance = balance;
  if (balance > TOLERANCE_RUPEES) {
    const tax = taxOnGain(balance * (1 - 1 / nav), horizon, addMonthsIso(globals.startDate, horizon), fundType, globals.taxSlabPct, state);
    run.totalTax += tax;
    cashflows.push(cashflowAt(globals, horizon, balance, "Remaining balance redeemed", "exit"));
    afterTaxCashflows.push(cashflowAt(globals, horizon, balance - tax, "Remaining balance redeemed (after tax)", "exit"));
  }
  return run;
}

const rupees = (n: number): string => `₹${Math.round(n).toLocaleString("en-IN")}`;

function compute(inputs: InputValues, globals: GlobalAssumptions): StandardResult {
  const run = runSwp(inputs, globals);
  const equity = inputs.fundType === "equity";
  const warnings: string[] = [];
  if (run.firstShortWithdrawal !== null) {
    warnings.push(`From withdrawal ${run.firstShortWithdrawal} the money is not enough; ${rupees(run.unpaid)} of the planned withdrawals goes unpaid.`);
  }
  return buildStandardResult({
    calculatorId: "swp",
    globals,
    cashflows: run.cashflows,
    afterTaxCashflows: run.afterTaxCashflows,
    timeline: run.timeline,
    liquidityDays: 3,
    risk: equity ? "high" : "low",
    warnings,
    breakdown: [
      { key: "totalWithdrawn", label: "Total withdrawn (pre-tax)", value: run.totalWithdrawn, format: "inr" },
      {
        key: "tax", label: "Tax on the gain in withdrawals and the balance left", value: run.totalTax, format: "inr",
        note: (equity
          ? `Only the gain inside each withdrawal is taxed: ${EQUITY_STCG_PCT}% within ${EQUITY_LONG_TERM_MONTHS} months, then ${EQUITY_LTCG_PCT}% above ₹${EQUITY_EXEMPT.toLocaleString("en-IN")} of gain a financial year.`
          : `Only the gain inside each withdrawal is taxed, at the ${globals.taxSlabPct}% slab.`)
          + " Assumes all the money was invested on the start date at the amount typed, no other equity gains, no surcharge or cess, and the 2026-27 rules for every date.",
      },
      { key: "lasts", label: "Money lasts", value: lastsCell(moneyLasts(inputs, globals)), format: "text" },
    ],
  });
}

export default defineCalculator({
  manifest: {
    id: "swp", name: "Systematic Withdrawal (SWP)", category: "Investing", version: "2.0.0", icon: "💸", securitiesExposure: true,
    blurb: "How long will my savings last at this monthly withdrawal?", defaultHorizonYears: 20,
  },
  schema,
  compute,
});
