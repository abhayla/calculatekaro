import { buildStandardResult, cashflowAt, monthlyRateFromAnnualPct, timelinePoint } from "../core/cashflow-math";
import { defaultsFor, defineCalculator } from "../core/schema-validation";
import type { Cashflow, GlobalAssumptions, InputSchema, InputValues, StandardResult, TimelinePoint } from "../core/types";
import { coverText, durationText, rupeesText } from "./format";

const schema: InputSchema = [
  { key: "monthlySpend", label: "Monthly spending", type: "amount", unit: "INR", default: 40_000, min: 1, max: 10_000_000, help: "Everything you spend in a month, including rent and EMIs." },
  { key: "coverMonths", label: "Months of cover", type: "duration", unit: "months", default: 6, min: 1, max: 36, help: "How many months of spending you want to keep aside, for example 6." },
  { key: "alreadySaved", label: "Already saved", type: "amount", unit: "INR", default: 50_000, min: 0, max: 1_000_000_000, help: "Money you have kept aside for this already. Type 0 if none." },
  { key: "monthlySaving", label: "Monthly saving", type: "amount", unit: "INR", default: 10_000, min: 0, max: 10_000_000, help: "What you can put in every month. Type 0 if nothing yet." },
  { key: "returnPct", label: "Return on savings", type: "percent", unit: "% p.a.", default: 6, min: 0, max: 20, advanced: true, help: "What your savings earn a year, for example in a liquid fund or FD. 0 is allowed." },
];

/** How far ahead "when will I get there" looks, whatever the Workspace horizon: 50 years. */
const MAX_MONTHS = 600;
const MAX_YEARS = MAX_MONTHS / 12;
const TOLERANCE_RUPEES = 0.005;
const LIQUIDITY_DAYS = 1;

interface Plan {
  needed: number;
  spend: number;
  saved: number;
  saving: number;
  monthlyRate: number;
}

function planFrom(inputs: InputValues): Plan {
  const typed = { ...defaultsFor(schema), ...inputs };
  const spend = typed.monthlySpend as number;
  return {
    needed: spend * (typed.coverMonths as number),
    spend,
    saved: typed.alreadySaved as number,
    saving: typed.monthlySaving as number,
    monthlyRate: monthlyRateFromAnnualPct(typed.returnPct as number),
  };
}

const isComplete = (plan: Plan, balance: number): boolean => balance >= plan.needed - TOLERANCE_RUPEES;

interface Simulation {
  /** balances[m] is the fund after m months; index 0 is Already saved. */
  balances: number[];
  /** deposits[m] goes in at the start of month m. */
  deposits: number[];
  /** First month the fund is complete; null when it is not within `months`. */
  reachedAt: number | null;
}

/** The fund month by month: the saving goes in at the start of a month while the fund is incomplete, then the balance earns the monthly rate. */
function simulate(plan: Plan, months: number): Simulation {
  const balances = [plan.saved];
  const deposits: number[] = [];
  let reachedAt = isComplete(plan, plan.saved) ? 0 : null;
  for (let m = 0; m < months; m++) {
    const deposit = reachedAt === null ? plan.saving : 0;
    balances.push((balances[m] + deposit) * (1 + plan.monthlyRate));
    deposits.push(deposit);
    if (reachedAt === null && isComplete(plan, balances[m + 1])) reachedAt = m + 1;
  }
  return { balances, deposits, reachedAt };
}

export type Reach = { kind: "enough" } | { kind: "months"; months: number } | { kind: "never" };

/** When the fund is complete, looking up to 50 years ahead whatever the horizon (a pure function of the typed numbers). */
export function monthsToReach(inputs: InputValues): Reach {
  const { reachedAt } = simulate(planFrom(inputs), MAX_MONTHS);
  if (reachedAt === 0) return { kind: "enough" };
  return reachedAt === null ? { kind: "never" } : { kind: "months", months: reachedAt };
}

/** The one-sentence answer above the detail. */
export function headlineFor(inputs: InputValues): string {
  const plan = planFrom(inputs);
  const fund = `your ${rupeesText(plan.needed)} emergency fund`;
  const reach = monthsToReach(inputs);
  if (reach.kind === "enough") return `You already have ${fund}.`;
  if (reach.kind === "months") return `${plan.saving > 0 ? "You will" : "Without saving more, you will"} reach ${fund} in ${durationText(reach.months)}.`;
  if (plan.saving > 0) return `You will not reach ${fund} within ${MAX_YEARS} years at this saving.`;
  return `You are not saving anything, so you will not reach ${fund}.`;
}

/** The smaller line under the headline: cases 2 and 5 describe the monthly saving, case 3 (nothing saved, the money grows alone) says so; cases 1 and 4 have none. */
export function captionFor(inputs: InputValues): string | null {
  const reach = monthsToReach(inputs);
  const saving = planFrom(inputs).saving;
  if (saving > 0 && reach.kind !== "enough") return "Each month's saving goes in at the start of the month and earns the return you typed.";
  if (reach.kind === "months") return "Nothing more is added; your savings grow at the return you typed.";
  return null;
}

export const notCompleteWarning = (horizon: number): string => `The fund is not complete within the ${horizon} months you are looking at.`;

function reachText(reach: Reach): string {
  if (reach.kind === "enough") return "already there";
  return reach.kind === "months" ? durationText(reach.months) : `not within ${MAX_YEARS} years`;
}

function compute(inputs: InputValues, globals: GlobalAssumptions): StandardResult {
  const plan = planFrom(inputs);
  const horizon = globals.horizonMonths;
  const sim = simulate(plan, Math.max(horizon, MAX_MONTHS));
  const reach = monthsToReach(inputs);
  const finalBalance = sim.balances[horizon];

  const outflows: Cashflow[] = [];
  if (plan.saved > 0) outflows.push(cashflowAt(globals, 0, -plan.saved, "Already saved"));
  sim.deposits.slice(0, horizon).forEach((deposit, m) => {
    if (deposit > 0) outflows.push(cashflowAt(globals, m, -deposit, "Monthly saving"));
  });
  const invested = outflows.reduce((sum, c) => sum - c.amount, 0);
  const interest = finalBalance - invested;
  const tax = Math.max(0, interest) * (globals.taxSlabPct / 100);
  const timeline: TimelinePoint[] = sim.balances.slice(0, horizon + 1).map((value, m) => timelinePoint(globals, m, value));
  const late = reach.kind === "never" || (reach.kind === "months" && reach.months > horizon);

  return buildStandardResult({
    calculatorId: "emergency-fund",
    globals,
    cashflows: [...outflows, cashflowAt(globals, horizon, finalBalance, "Fund balance", "exit")],
    afterTaxCashflows: [...outflows, cashflowAt(globals, horizon, finalBalance - tax, "Fund balance (after tax)", "exit")],
    timeline,
    liquidityDays: LIQUIDITY_DAYS,
    risk: "low",
    warnings: late ? [notCompleteWarning(horizon)] : [],
    breakdown: [
      { key: "needed", label: "Fund needed", value: plan.needed, format: "inr" },
      { key: "coveredNow", label: "Months covered now", value: coverText(plan.saved / plan.spend), format: "text" },
      { key: "stillToSave", label: "Still to save", value: Math.max(0, plan.needed - plan.saved), format: "inr" },
      { key: "reachIn", label: "Time to reach the fund", value: reachText(reach), format: "text", note: "Each month's saving goes in at the start of the month; the fund keeps earning after it is complete." },
    ],
  });
}

export default defineCalculator({
  manifest: {
    id: "emergency-fund", name: "Emergency fund", category: "Investing", version: "1.0.0", icon: "🛟",
    blurb: "How much should I keep aside, and by when?", defaultHorizonYears: 2,
  },
  schema,
  compute,
});
