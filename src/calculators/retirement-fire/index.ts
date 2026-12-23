import { buildStandardResult, cashflowAt, timelinePoint } from "../core/cashflow-math";
import { defineCalculator } from "../core/schema-validation";
import type { BreakdownItem, Cashflow, GlobalAssumptions, InputSchema, InputValues, StandardResult } from "../core/types";
import { moneyText, roundedUpRupees, rupeesText } from "./format";
import { balanceAfter, closeEnough, planFrom, type Plan } from "./plan";

const RETIREMENT = { key: "goal", equals: "retirement" } as const;
const EDUCATION = { key: "goal", equals: "education" } as const;

const schema: InputSchema = [
  {
    key: "goal", label: "What are you planning for?", type: "select", default: "retirement",
    options: [{ value: "retirement", label: "Retirement" }, { value: "education", label: "Child's education" }],
    help: "Pick one. Each has its own few questions.",
  },
  { key: "age", label: "Your age now", type: "duration", unit: "years", default: 30, min: 18, max: 80, showWhen: RETIREMENT, help: "Your age today." },
  { key: "retireAge", label: "Retire at age", type: "duration", unit: "years", default: 60, min: 18, max: 90, showWhen: RETIREMENT, help: "Type the age you want to stop working. The same as your age means retiring now." },
  { key: "spend", label: "Monthly spending", type: "amount", unit: "INR", default: 50_000, min: 1, max: 100_000_000, showWhen: RETIREMENT, help: "What you spend in a month today, in today's rupees. We grow it with inflation to the year you retire." },
  { key: "saved", label: "Already saved for retirement", type: "amount", unit: "INR", default: 1_000_000, min: 0, max: 10_000_000_000, showWhen: RETIREMENT, help: "EPF, PPF, NPS, mutual funds and the like. Type 0 if none." },
  { key: "saving", label: "Monthly saving", type: "amount", unit: "INR", default: 20_000, min: 0, max: 100_000_000, showWhen: RETIREMENT, help: "What you put away every month. Type 0 if nothing yet." },
  { key: "returnBefore", label: "Return until you retire", type: "percent", unit: "% p.a.", default: 10, min: -20, max: 40, advanced: true, showWhen: RETIREMENT, help: "What your money earns a year while you save." },
  { key: "returnAfter", label: "Return after you retire", type: "percent", unit: "% p.a.", default: 7, min: -20, max: 40, advanced: true, showWhen: RETIREMENT, help: "What your money earns a year while you spend it, usually safer, so lower." },
  { key: "endAge", label: "Money must last until age", type: "duration", unit: "years", default: 85, min: 30, max: 110, advanced: true, showWhen: RETIREMENT, help: "The age you want your money to last till." },
  { key: "eduCost", label: "Cost of the whole course today", type: "amount", unit: "INR", default: 2_000_000, min: 1, max: 1_000_000_000, showWhen: EDUCATION, help: "Fees for the whole course in today's rupees. We split it equally over the years of the course." },
  { key: "eduStartsIn", label: "Years until the course starts", type: "duration", unit: "years", default: 10, min: 0, max: 30, showWhen: EDUCATION, help: "Type 0 if it starts now." },
  { key: "eduYears", label: "The course lasts", type: "duration", unit: "years", default: 4, min: 1, max: 10, showWhen: EDUCATION, help: "A part year counts as a full year of fees." },
  { key: "eduSaved", label: "Already saved for it", type: "amount", unit: "INR", default: 200_000, min: 0, max: 1_000_000_000, showWhen: EDUCATION, help: "Type 0 if none." },
  { key: "eduSaving", label: "Monthly saving", type: "amount", unit: "INR", default: 15_000, min: 0, max: 100_000_000, showWhen: EDUCATION, help: "Type 0 if nothing yet." },
  { key: "eduReturn", label: "Return on savings", type: "percent", unit: "% p.a.", default: 10, min: -20, max: 40, advanced: true, showWhen: EDUCATION, help: "What your money earns a year, before and during the course." },
  { key: "eduFeeRise", label: "Fees rise by", type: "percent", unit: "% p.a.", default: 8, min: 0, max: 30, advanced: true, showWhen: EDUCATION, help: "How much the course fee goes up each year." },
  { key: "stepUpPct", label: "Increase the saving every year by", type: "percent", unit: "%", default: null, optional: true, min: 0, max: 50, advanced: true, help: "Raises the monthly saving by this % after every 12 months. Leave blank for none." },
];

export interface Tile {
  label: string;
  value: string;
  sub?: string;
}

export interface Answer {
  headline: string;
  tiles: Tile[];
  captions: string[];
}

const unit = (n: number, word: string): string => `${n} ${word}${n === 1 ? "" : "s"}`;
const age = (plan: Plan): number => Math.round(plan.retiringAge);

function retirementHeadline(plan: Plan): string {
  const need = moneyText(plan.need);
  const today = moneyText(plan.needToday);
  const endAge = plan.endAge;
  if (plan.payments.length === 0) return `Nothing to fund: your plan ends at age ${endAge}, which is not after the age you retire at (${age(plan)}).`;
  if (plan.T > 0 && plan.enoughWithoutSaving) return `You already have enough: what you have saved grows to ${moneyText(plan.savedAtGoal)} by age ${age(plan)}, and you need ${need} (${today} in today's money).`;
  if (plan.T === 0) {
    return plan.onTrack
      ? `You can retire now: you have ${moneyText(plan.saved)} and need ${need} to last until age ${endAge}.`
      : `You cannot retire now: you need ${need} and have ${moneyText(plan.saved)}; that is not enough to last until age ${endAge}.`;
  }
  return plan.onTrack
    ? `You are on track: you will have ${moneyText(plan.have)} at age ${age(plan)} and need ${need} (${today} in today's money).`
    : `You will fall short: you will have ${moneyText(plan.have)} at age ${age(plan)} but need ${need} (${today} in today's money), so your money will not last until age ${endAge}.`;
}

function educationHeadline(plan: Plan): string {
  const need = moneyText(plan.need);
  if (plan.T === 0) {
    return plan.onTrack
      ? `You already have enough: you have ${moneyText(plan.saved)} and the course needs ${need}.`
      : `You do not have enough yet: the course needs ${need} and you have ${moneyText(plan.saved)}, so not every year is covered.`;
  }
  if (plan.enoughWithoutSaving) return `You already have enough: what you have saved grows to ${moneyText(plan.savedAtGoal)} by the time the course starts, and you need ${need}.`;
  return plan.onTrack
    ? `You are on track: you will have ${moneyText(plan.have)} when the course starts and need ${need} for the fees.`
    : `You will fall short: you will have ${moneyText(plan.have)} when the course starts but need ${need} for the fees, so not every year is covered.`;
}

function savingTile(plan: Plan, stepUpPct: number): Tile {
  const label = "Saving needed a month";
  if (plan.savingNeeded === null) return { label, value: "n/a" };
  if (plan.payments.length === 0 || plan.enoughWithoutSaving) return { label, value: "₹0" };
  const sub = stepUpPct > 0 ? `the first year's saving, raised ${stepUpPct}% every year` : undefined;
  return { label, value: roundedUpRupees(plan.savingNeeded), sub };
}

function retirementTiles(plan: Plan, spend: number, stepUpPct: number): Tile[] {
  const noSpending = plan.payments.length === 0;
  const first: Tile = noSpending
    ? { label: "Spending in your first month", value: "none" }
    : { label: "Spending in your first month", value: rupeesText(plan.payments[0].amount), sub: plan.T > 0 ? `${rupeesText(spend)} in today's money` : undefined };
  const lasts = noSpending ? "no spending" : plan.onTrack ? `age ${plan.endAge}` : `about age ${plan.lastsAge}`;
  return [savingTile(plan, stepUpPct), first, { label: "Money lasts until", value: lasts }];
}

function educationTiles(plan: Plan, stepUpPct: number): Tile[] {
  const years = plan.courseYears;
  const word = years === 1 ? "year" : "years";
  const fee: Tile = { label: "First year's fee", value: rupeesText(plan.payments[0].amount), sub: plan.T > 0 ? `${rupeesText(plan.feePerYearToday)} in today's money` : undefined };
  const paid: Tile = { label: "Years paid", value: plan.onTrack ? `all ${years} ${word}` : `${plan.paidCount} of ${years} ${word}` };
  return [savingTile(plan, stepUpPct), fee, paid];
}

function captionsFor(plan: Plan, typedInflation: number, horizonMonths: number, feeRisePct: number): string[] {
  const noTax = "Returns are used as you typed them; no tax is taken out.";
  const captions = plan.goal === "retirement"
    ? [`Prices rise ${plan.inflationUsed}% a year (change it under Shared assumptions). Rupee amounts are for the year they happen in; today's money removes that price rise. ${noTax}`]
    : [`Rupee amounts are for the year they happen in. Fees rise ${feeRisePct}% a year (the Inflation box under Shared assumptions is not used here). ${noTax}`];
  if (plan.goal === "retirement" && plan.inflationOutOfRange) captions.push(`Inflation of ${typedInflation}% is outside what this page can use; 0% is used.`);
  if (plan.P > horizonMonths) captions.push(`The answer above covers your whole plan. The comparison below looks ${horizonMonths / 12} years ahead.`);
  return captions;
}

/** Everything the page says about a plan: the one-sentence answer, three tiles and the captions. Inputs are already validated and defaulted. */
export function answerFor(inputs: InputValues, globals: GlobalAssumptions): Answer {
  const plan = planFrom(inputs, globals);
  const stepUpPct = (inputs.stepUpPct as number | null) ?? 0;
  const retirement = plan.goal === "retirement";
  return {
    headline: retirement ? retirementHeadline(plan) : educationHeadline(plan),
    tiles: retirement ? retirementTiles(plan, inputs.spend as number, stepUpPct) : educationTiles(plan, stepUpPct),
    captions: captionsFor(plan, globals.inflationPct, globals.horizonMonths, inputs.eduFeeRise as number),
  };
}

function lastsText(plan: Plan): string {
  if (plan.goal === "education") return plan.onTrack ? `all ${unit(plan.courseYears, "year")}` : `${plan.paidCount} of ${unit(plan.courseYears, "year")}`;
  if (plan.payments.length === 0) return "nothing to fund";
  return plan.onTrack ? `to age ${plan.endAge}` : `until about age ${plan.lastsAge}`;
}

function breakdownFor(plan: Plan): BreakdownItem[] {
  const items: BreakdownItem[] = [{ key: "needed", label: "Needed at the goal date", value: plan.need, format: "inr" }];
  if (plan.goal === "retirement") items.push({ key: "neededToday", label: "Needed, in today's money", value: plan.needToday, format: "inr" });
  items.push(
    { key: "have", label: "You will have at the goal date", value: plan.have, format: "inr" },
    { key: "gap", label: "Gap", value: plan.onTrack ? 0 : Math.max(0, plan.need - plan.have), format: "inr" },
    plan.savingNeeded === null
      ? { key: "savingNeeded", label: "Monthly saving needed", value: "n/a", format: "text" }
      : { key: "savingNeeded", label: "Monthly saving needed", value: plan.payments.length === 0 || plan.enoughWithoutSaving ? 0 : Math.ceil(plan.savingNeeded - 1e-9), format: "inr" },
    { key: "lasts", label: "Money lasts", value: lastsText(plan), format: "text" },
  );
  return items;
}

function cashflowsFor(plan: Plan, globals: GlobalAssumptions, savingLabel: string, paymentLabel: string): Cashflow[] {
  const horizon = globals.horizonMonths;
  const flows: Cashflow[] = [];
  if (plan.saved > 0) flows.push(cashflowAt(globals, 0, -plan.saved, "Already saved"));
  for (let t = 0; t < Math.min(plan.T, horizon); t++) if (plan.savedInMonth[t] > 0) flows.push(cashflowAt(globals, t, -plan.savedInMonth[t], savingLabel));
  for (let m = plan.T; m < Math.min(plan.P, horizon); m++) if (plan.takenInMonth[m] > 0) flows.push(cashflowAt(globals, m, plan.takenInMonth[m], paymentLabel));
  const left = balanceAfter(plan, horizon);
  if (left > 0.005 || flows.length === 0) flows.push(cashflowAt(globals, horizon, Math.max(0, left), "Money left", "exit"));
  return flows;
}

function compute(inputs: InputValues, globals: GlobalAssumptions): StandardResult {
  const plan = planFrom(inputs, globals);
  const used: GlobalAssumptions = { ...globals, inflationPct: plan.inflationUsed };
  const flows = cashflowsFor(plan, used, "Monthly saving", plan.goal === "retirement" ? "Retirement spending" : "Course fee");
  return buildStandardResult({
    calculatorId: "retirement-fire",
    globals: used,
    cashflows: flows,
    afterTaxCashflows: flows,
    timeline: Array.from({ length: used.horizonMonths + 1 }, (_, t) => timelinePoint(used, t, balanceAfter(plan, t))),
    liquidityDays: 3,
    risk: "medium",
    breakdown: breakdownFor(plan),
  });
}

export { closeEnough };

export default defineCalculator({
  manifest: {
    id: "retirement-fire", name: "Retirement and FIRE", category: "Investing", version: "1.0.0", icon: "🏖️", securitiesExposure: true,
    blurb: "How much do I need to retire, or to pay for my child's education, and am I on track?", defaultHorizonYears: 40,
  },
  schema,
  compute,
});
