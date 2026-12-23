import { buildStandardResult, cashflowAt, monthlyRateFromAnnualPct, timelinePoint } from "../core/cashflow-math";
import { defaultsFor, defineCalculator } from "../core/schema-validation";
import type { Cashflow, GlobalAssumptions, InputSchema, InputValues, StandardResult, TimelinePoint } from "../core/types";
import { inr, inrShort } from "../../lib/format";

const schema: InputSchema = [
  { key: "monthlyContribution", label: "Monthly contribution", type: "amount", unit: "INR", default: 10_000, min: 0, max: 100_000_000, help: "Paid in at the start of every month until you take the money out." },
  { key: "returnPct", label: "Expected return", type: "percent", unit: "% p.a.", default: 10, min: -50, max: 50, help: "10 means 10% a year, the same every year. Markets are not guaranteed. Some other sites divide the typed rate by 12 for each month, which shows a higher corpus when the return is above 0." },
  { key: "ageNow", label: "Your age now", type: "duration", unit: "years", default: 30, min: 18, max: 59, help: "Between 18 and 59." },
  { key: "exitAge", label: "Age when you take the money out", type: "duration", unit: "years", default: 60, min: 60, max: 85, help: "60 is the usual age; you can wait up to 85." },
  {
    key: "subscriber", label: "Subscriber type", type: "select", default: "private",
    options: [{ value: "private", label: "Private, corporate or any citizen" }, { value: "government", label: "Government employee" }],
    help: "Decides the minimum share that must buy an annuity: 20% for private, corporate and any-citizen subscribers, 40% for government.",
  },
  { key: "annuityRatePct", label: "Annuity rate", type: "percent", unit: "% p.a.", default: 6, min: 0, max: 30, help: "What the insurer pays a year on the annuity money. Set by you; 6 is only an illustration, not a quote." },
  { key: "annuityPct", label: "Share of corpus put into annuity", type: "percent", unit: "%", default: null, optional: true, min: 0, max: 100, advanced: true, help: "Leave blank for the minimum the rules require. A higher share gives a bigger pension and a smaller lump sum." },
  { key: "stepUpPct", label: "Increase contribution every year by", type: "percent", unit: "%", default: 0, optional: true, min: 0, max: 50, advanced: true, help: "Raises the monthly contribution by this % after every 12 months. Leave blank for none." },
];

export type Subscriber = "private" | "government";

/** PFRDA Exits and Withdrawals Regulations as amended 12 Dec 2025 (research.md). */
const FULL_LUMP_LIMIT = 800_000;
const MID_BAND_MAX_LUMP = 600_000;
const MID_BAND_LIMIT = 1_200_000;
const MIN_ANNUITY_PCT: Record<Subscriber, number> = { private: 20, government: 40 };
/** Income-tax Act 2025, Schedule II entry 6: this share of the closure amount is exempt. */
const EXEMPT_LUMP_SHARE = 0.6;
const SNAP = 1e-9;
const MAX_LOOK_AHEAD_MONTHS = 480;
const DAYS_PER_YEAR = 365;
const MONTHS_PER_YEAR = 12;

/** The smallest annuity (₹) the rules require for a corpus at a normal exit. */
export function requiredAnnuity(corpus: number, subscriber: Subscriber): number {
  if (corpus <= FULL_LUMP_LIMIT) return 0;
  if (corpus <= MID_BAND_LIMIT) return corpus - MID_BAND_MAX_LUMP;
  return (corpus * MIN_ANNUITY_PCT[subscriber]) / 100;
}

export interface NpsFigures {
  months: number;
  corpus: number;
  annuity: number;
  lump: number;
  pension: number;
  sharePct: number;
  minimumAmount: number;
  minimumPct: number;
  paidIn: number;
  lumpTax: number;
  pensionTax: number;
}

const monthsToExit = (ageNow: number, exitAge: number): number => Math.floor(Math.round(MONTHS_PER_YEAR * (exitAge - ageNow) * 1e9) / 1e9 + 0.5);

const contributionAt = (inputs: InputValues, month: number): number =>
  (inputs.monthlyContribution as number) * Math.pow(1 + (((inputs.stepUpPct as number | null) ?? 0) / 100), Math.floor(month / MONTHS_PER_YEAR));

/** Balance at the start of each month 0..months, before that month's contribution. */
function balances(inputs: InputValues, months: number): number[] {
  const growth = 1 + monthlyRateFromAnnualPct(inputs.returnPct as number);
  const w = [0];
  for (let m = 1; m <= months; m++) w.push((w[m - 1] + contributionAt(inputs, m - 1)) * growth);
  return w;
}

function figuresFromBalances(inputs: InputValues, slabPct: number, months: number, corpus: number): NpsFigures {
  const subscriber = inputs.subscriber as Subscriber;
  const minimumAmount = requiredAnnuity(corpus, subscriber);
  const typedShare = ((inputs.annuityPct as number | null) ?? 0) / 100;
  let annuity = Math.min(corpus, Math.max(minimumAmount, corpus * typedShare));
  if (annuity <= SNAP * corpus) annuity = 0;
  if (corpus - annuity <= SNAP * corpus) annuity = corpus;
  const lump = corpus - annuity;
  const taxable = Math.max(0, lump - EXEMPT_LUMP_SHARE * corpus);
  const pension = (annuity * (inputs.annuityRatePct as number)) / 100 / MONTHS_PER_YEAR;
  let paidIn = 0;
  for (let m = 0; m < months; m++) paidIn += contributionAt(inputs, m);
  return {
    months, corpus, annuity, lump, pension,
    sharePct: corpus > 0 ? (annuity / corpus) * 100 : 0,
    minimumAmount,
    minimumPct: corpus > 0 ? (minimumAmount / corpus) * 100 : 0,
    paidIn,
    lumpTax: taxable <= SNAP * corpus ? 0 : (taxable * slabPct) / 100,
    pensionTax: (pension * slabPct) / 100,
  };
}

/** Every number the page shows, for typed inputs; the maths lives here and nowhere else. */
export function figuresFor(typed: InputValues, slabPct: number): NpsFigures {
  const inputs = { ...defaultsFor(schema), ...typed };
  const months = monthsToExit(inputs.ageNow as number, inputs.exitAge as number);
  return figuresFromBalances(inputs, slabPct, months, balances(inputs, months)[months]);
}

const percentText = (pct: number): string => `${Number(pct.toFixed(1))}%`;

/** The one-sentence answer, also read by the phone's bottom bar. */
export function headlineFor(typed: InputValues): string {
  const inputs = { ...defaultsFor(schema), ...typed };
  if (inputs.monthlyContribution === 0) return "Enter a monthly contribution.";
  const f = figuresFor(inputs, 0);
  const at = `At ${inputs.exitAge}`;
  const nothing = "an annuity that pays nothing at a 0% rate";
  if (f.annuity === 0) return `${at} you would have about ${inrShort(f.corpus)}, all of it available as a lump sum.`;
  if (f.lump === 0) return f.pension === 0 ? `${at} all of your corpus goes into ${nothing}.` : `${at} all of your corpus goes into an annuity paying about ${inr(f.pension)} a month.`;
  if (f.pension === 0) return `${at} you would have about ${inrShort(f.corpus)}: about ${inrShort(f.lump)} as a lump sum, and the rest goes into ${nothing}.`;
  return `${at} you would have about ${inrShort(f.corpus)}: about ${inrShort(f.lump)} as a lump sum and about ${inr(f.pension)} a month as pension.`;
}

function lockedWarning(exitAge: number, months: number): string {
  return months > MAX_LOOK_AHEAD_MONTHS
    ? `NPS pays out only from age ${exitAge}, more than 40 years ahead, which is further than this tool can look, so the payout is not shown.`
    : `NPS pays out only from age ${exitAge}. This period ends before that, so only the balance still locked in is shown and nothing is received. Extend the years to look ahead to see the payout.`;
}

function warningsFor(inputs: InputValues, f: NpsFigures, horizon: number): string[] {
  const warnings: string[] = [];
  if (horizon < f.months) warnings.push(lockedWarning(inputs.exitAge as number, f.months));
  const typedShare = inputs.annuityPct as number | null;
  if (typedShare !== null && f.minimumAmount > 0 && (typedShare * f.corpus) / 100 < f.minimumAmount - SNAP * f.corpus) {
    warnings.push(`The rules need at least ${percentText(f.minimumPct)} of your corpus kept back for a pension, so that is what is used as the annuity.`);
  }
  if (f.corpus > FULL_LUMP_LIMIT && f.corpus <= MID_BAND_LIMIT) {
    warnings.push("Your corpus is between ₹8 lakh and ₹12 lakh, so at most ₹6 lakh can be taken as a lump sum and the rest is treated as an annuity here (PFRDA's December 2025 table, which we apply to every subscriber; it also allows a 6-year systematic withdrawal, not modelled); above ₹12 lakh the 20% or 40% rule applies.");
  }
  return warnings;
}

const TAX_NOTE = "As we read the Income-tax Act 2025, 60% of the corpus is tax-free. Above ₹12 lakh PFRDA allows a lump sum of up to 60% (government) or 80% (others), so for others the part above 60% is taxed at your slab; this is our reading, not a settled ruling. Rules as of 23 Dec 2026: PFRDA Exits and Withdrawals (Amendment) Regulations, 12 Dec 2025; Income-tax Act 2025, Schedule II entry 6 and section 124. Check with a tax adviser.";

function compute(typed: InputValues, globals: GlobalAssumptions): StandardResult {
  const inputs = { ...defaultsFor(schema), ...typed };
  const horizon = globals.horizonMonths;
  const months = monthsToExit(inputs.ageNow as number, inputs.exitAge as number);
  const w = balances(inputs, months);
  const f = figuresFromBalances(inputs, globals.taxSlabPct, months, w[months]);
  const saving = (inputs.monthlyContribution as number) > 0;
  const flows: Cashflow[] = [];
  const taxed: Cashflow[] = [];
  const add = (month: number, amount: number, afterTax: number, label: string, kind?: "exit"): void => {
    flows.push(cashflowAt(globals, month, amount, label, kind));
    taxed.push(cashflowAt(globals, month, afterTax, `${label} (after tax)`, kind));
  };
  if (!saving) add(0, 0, 0, "Monthly contribution");
  else {
    for (let m = 0; m < Math.min(months, horizon); m++) add(m, -contributionAt(inputs, m), -contributionAt(inputs, m), "Monthly contribution");
    if (horizon >= months) {
      if (f.lump > 0) add(months, f.lump, f.lump - f.lumpTax, "Lump sum at exit", "exit");
      if (f.pension > 0) for (let m = months + 1; m <= horizon; m++) add(m, f.pension, f.pension - f.pensionTax, "Monthly pension");
    }
  }
  const timeline: TimelinePoint[] = [];
  for (let m = 0; m <= horizon; m++) timeline.push(timelinePoint(globals, m, saving ? (m < months ? w[m] : f.annuity) : 0));
  return buildStandardResult({
    calculatorId: "nps",
    globals,
    cashflows: flows,
    afterTaxCashflows: taxed,
    timeline,
    liquidityDays: Math.round((months * DAYS_PER_YEAR) / MONTHS_PER_YEAR),
    risk: "medium",
    warnings: saving ? warningsFor(inputs, f, horizon) : [],
    breakdown: [
      { key: "corpus", label: "Corpus at exit", value: f.corpus, format: "inr", note: "Counted as locked until your exit age; partial withdrawals and early exit are not modelled. Risk is shown as medium whatever return you type." },
      { key: "lump", label: "Lump sum at exit", value: f.lump, format: "inr" },
      { key: "annuity", label: "Put into annuity", value: f.annuity, format: "inr", note: `${percentText(f.sharePct)} of the corpus; the legal minimum is ${percentText(f.minimumPct)}. Counted at its purchase price; the pension it pays counts only as received.` },
      { key: "pension", label: "Monthly pension before tax", value: f.pension, format: "inr" },
      { key: "lumpTax", label: "Tax on the lump sum", value: f.lumpTax, format: "inr", note: TAX_NOTE },
      { key: "pensionTax", label: "Tax on the monthly pension", value: f.pensionTax, format: "inr", note: "A pension is taxed as income when you receive it, at your slab." },
    ],
  });
}

export default defineCalculator({
  manifest: {
    id: "nps", name: "NPS", category: "Investing", version: "1.0.0", icon: "🏛️", securitiesExposure: false,
    blurb: "What will my NPS corpus be at exit, and what pension will it give?", defaultHorizonYears: 30,
  },
  schema,
  compute,
});
