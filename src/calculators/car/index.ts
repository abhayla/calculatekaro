import { buildStandardResult, cashflowAt, timelinePoint } from "../core/cashflow-math";
import { defaultsFor, defineCalculator } from "../core/schema-validation";
import type { Cashflow, GlobalAssumptions, InputSchema, InputValues, StandardResult, TimelinePoint } from "../core/types";
import {
  ACTORS,
  DEFAULT_INPUTS,
  actorBuyPrice,
  actorLoanAmount,
  actorLoanRatePct,
  computeScenario,
  emi,
  type ActorConfig,
  type Inputs as CarInputs,
  type Mode,
  type ScenarioResult,
} from "../../lib/car-finance";
import { carTaxSaved } from "./cost-lines";
import { FUELS, carPerquisiteMonthly, deriveGstPct, type Fuel } from "../../lib/derive";

const MONTHS_PER_YEAR = 12;
const D = DEFAULT_INPUTS;
/** Past this hold the engine's 25%-a-year maintenance growth dominates the result; the card warns. */
const LONG_HOLD_YEARS = 15;

const FUEL_LABELS: Record<Fuel, string> = { petrol: "Petrol", diesel: "Diesel", cng: "CNG", hybrid: "Hybrid" };

/** Engine-size bands that decide the GST band (1200 cc petrol / 1500 cc diesel) and the employer-car perquisite (1.6 litres). The cc is the top of each band. */
const ENGINE_BANDS = [
  { value: "upto1200", label: "Up to 1200 cc", cc: 1200 },
  { value: "upto1500", label: "1201 to 1500 cc", cc: 1500 },
  { value: "upto1600", label: "1501 to 1600 cc", cc: 1600 },
  { value: "above1600", label: "Above 1600 cc", cc: 2000 },
] as const;
const LENGTH_BANDS = [
  { value: "upto4m", label: "Up to 4 metres", lengthMm: 4000 },
  { value: "over4m", label: "Over 4 metres", lengthMm: 4500 },
] as const;

export const carSchema: InputSchema = [
  { key: "actor", label: "Who is buying", type: "select", default: "sal", options: ACTORS.map((a) => ({ value: a.id, label: a.name })), help: "Legal / tax status of the buyer." },
  {
    key: "mode", label: "How it is acquired", type: "select", default: "loan",
    options: [{ value: "loan", label: "Loan" }, { value: "cash", label: "Full cash" }, { value: "lease", label: "Lease" }, { value: "presumptive", label: "Presumptive (44AD)" }, { value: "ctc", label: "Employer-provided (CTC)" }, { value: "stock", label: "As dealer stock" }],
    help: "Employer cars and dealer stock have one fixed mode; an unsupported choice falls back to the buyer's first mode.",
  },
  { key: "fuel", label: "Fuel", type: "select", default: "petrol", options: FUELS.map((f) => ({ value: f, label: FUEL_LABELS[f] })), help: "Electric cars are not modelled here." },
  { key: "engineBand", label: "Engine size", type: "select", default: "upto1500", options: ENGINE_BANDS.map((b) => ({ value: b.value, label: b.label })), help: "With fuel and length this sets the GST inside the price (18% small car, 40% otherwise) and the employer-car perquisite." },
  { key: "lengthBand", label: "Car length", type: "select", default: "over4m", options: LENGTH_BANDS.map((b) => ({ value: b.value, label: b.label })) },
  { key: "price", label: "Car price (ex-showroom)", type: "amount", unit: "INR", default: D.price, min: 100_000, max: 100_000_000 },
  { key: "loan", label: "Loan amount", type: "amount", unit: "INR", default: D.loan, min: 0, max: 100_000_000, help: "Capped at the car price." },
  { key: "ratePct", label: "Loan rate (before buyer premium)", type: "percent", unit: "% p.a.", default: D.ratePct, min: 0, max: 40 },
  { key: "tenureMonths", label: "Loan tenure", type: "duration", unit: "months", default: D.tenureMonths, min: 1, max: 120 },
  { key: "bizPct", label: "Business use", type: "percent", unit: "%", default: D.bizPct, min: 0, max: 100, advanced: true },
  { key: "fuelYr", label: "Fuel per year", type: "amount", unit: "INR", default: D.fuelYr, min: 0, max: 10_000_000, advanced: true },
  { key: "maintYr1", label: "Maintenance, year 1", type: "amount", unit: "INR", default: D.maintYr1, min: 0, max: 10_000_000, advanced: true },
  { key: "insYr1", label: "Insurance, year 1", type: "amount", unit: "INR", default: D.insYr1, min: 0, max: 10_000_000, advanced: true },
  { key: "miscYr", label: "Other running cost per year", type: "amount", unit: "INR", default: D.miscYr, min: 0, max: 10_000_000, advanced: true },
  { key: "roadTaxPct", label: "Road tax", type: "percent", unit: "%", default: D.roadTaxPct, min: 0, max: 30, advanced: true },
  { key: "leasePct", label: "Lease rental (% of price per year)", type: "percent", unit: "%", default: D.leasePct, min: 0, max: 60, advanced: true },
  { key: "corpPct", label: "Corporate tax rate", type: "percent", unit: "%", default: D.corpPct, min: 0, max: 50, advanced: true },
  { key: "oppPct", label: "Return you give up on locked-up money", type: "percent", unit: "% p.a.", default: D.oppPct, min: 0, max: 40, advanced: true },
  { key: "resaleDropPct", label: "Resale value drop per year", type: "percent", unit: "%", default: D.resaleDropPct, min: 0, max: 60, advanced: true },
  { key: "firstYearFullDep", label: "Car used 180 days or more in the first year", type: "toggle", default: D.firstYearFullDep, advanced: true, help: "On: full first-year depreciation for business buyers. Off: half rate." },
];

const OVERRIDE_FREE_KEYS = ["bizPct", "fuelYr", "maintYr1", "insYr1", "miscYr", "roadTaxPct", "leasePct", "corpPct", "oppPct", "resaleDropPct", "price", "loan", "ratePct", "tenureMonths"] as const;

/** GST inside the price and the employer-car perquisite, derived from the car's fuel, engine band and length band (never typed). */
export function carTaxBands(inputs: InputValues): { gstPct: number; perqMonthly: number } {
  const engine = ENGINE_BANDS.find((b) => b.value === inputs.engineBand) ?? ENGINE_BANDS[1];
  const length = LENGTH_BANDS.find((b) => b.value === inputs.lengthBand) ?? LENGTH_BANDS[1];
  const fuel = FUELS.includes(inputs.fuel as Fuel) ? (inputs.fuel as Fuel) : "petrol";
  return { gstPct: deriveGstPct({ fuel, cc: engine.cc, lengthMm: length.lengthMm }), perqMonthly: carPerquisiteMonthly(engine.cc) };
}

/** Whole years the car is kept: the workspace horizon, at least one year. */
export function holdYearsOf(globals: GlobalAssumptions): number {
  return Math.max(1, Math.round(globals.horizonMonths / MONTHS_PER_YEAR));
}

/** Engine inputs from the schema values (defaults fill gaps) + the workspace tax slab and horizon. */
export function carEngineInputs(inputs: InputValues, globals: GlobalAssumptions): CarInputs {
  const full = { ...defaultsFor(carSchema), ...inputs };
  const picked = Object.fromEntries(OVERRIDE_FREE_KEYS.map((k) => [k, full[k] as number]));
  return { ...D, ...picked, ...carTaxBands(full), firstYearFullDep: full.firstYearFullDep === true, years: holdYearsOf(globals), slabPct: globals.taxSlabPct };
}

export function resolveMode(actor: ActorConfig, requested: string): { mode: Mode; fellBack: boolean } {
  const supported = actor.modes.map((m) => m.key);
  if (supported.includes(requested as Mode)) return { mode: requested as Mode, fellBack: false };
  return { mode: supported[0], fellBack: true };
}

export function resolveActor(actorId: unknown): ActorConfig {
  return ACTORS.find((a) => a.id === actorId) ?? ACTORS[0];
}

interface CarPlan {
  core: Cashflow[];
  taxed: Cashflow[];
  timeline: TimelinePoint[];
  scenario: ScenarioResult;
  warnings: string[];
}

function planCar(inputs: InputValues, globals: GlobalAssumptions): CarPlan {
  const horizon = globals.horizonMonths;
  const years = holdYearsOf(globals);
  const actor = resolveActor(inputs.actor);
  const { mode, fellBack } = resolveMode(actor, inputs.mode as string);
  const inp = carEngineInputs(inputs, globals);
  const scenario = computeScenario(actor, mode, inp, years);
  const warnings: string[] = [];
  if (fellBack) warnings.push(`"${actor.name}" cannot use the chosen mode; modelled as ${mode}.`);
  if (years * MONTHS_PER_YEAR !== horizon) warnings.push(`Workspace horizon (${horizon} months) is not whole years; modelled over ${years} whole years.`);

  if (years > LONG_HOLD_YEARS) warnings.push(`Maintenance is assumed to rise 25% a year, so totals beyond ${LONG_HOLD_YEARS} years are not reliable.`);

  const months = years * MONTHS_PER_YEAR;
  const at = (m: number) => Math.min(m, horizon);
  const core: Cashflow[] = [];
  const price = actorBuyPrice(actor, inp);
  const loan = scenario.hasLoan ? Math.min(Math.max(0, actorLoanAmount(actor, inp)), price) : 0;
  const tenure = Math.max(1, inp.tenureMonths);
  const monthsHeld = Math.min(months, tenure);
  const emiValue = scenario.hasLoan ? emi(loan, actorLoanRatePct(actor, inp), tenure) : 0;
  const remainingLoan = scenario.hasLoan ? loan - (loan * monthsHeld) / tenure : 0;

  if (actor.special === "ctc") {
    for (let m = 1; m <= months; m++) core.push(cashflowAt(globals, at(m), -scenario.net / months, "Perquisite tax on the employer car"));
  } else {
    const upfront = scenario.acq + scenario.tcs + scenario.commercial - loan;
    if (upfront > 0) core.push(cashflowAt(globals, 0, -upfront, loan > 0 ? "Down payment, road tax and TCS" : "Purchase, road tax and TCS"));
    for (let m = 1; m <= monthsHeld && emiValue > 0; m++) core.push(cashflowAt(globals, at(m), -emiValue, "Loan EMI"));
    for (let m = 1; m <= months; m++) {
      const running = (scenario.opex + scenario.rental) / months;
      if (running > 0) core.push(cashflowAt(globals, at(m), -running, scenario.rental > 0 ? "Lease rental and running cost" : "Running cost"));
    }
    if (remainingLoan > 0.005) core.push(cashflowAt(globals, at(months), -remainingLoan, "Loan balance settled at sale", "exit"));
    if (scenario.resale > 0) core.push(cashflowAt(globals, at(months), scenario.resale, "Resale value", "exit"));
  }

  const taxed = core.map((c) => ({ ...c }));
  const yearlyBenefit = (scenario.depSaved + scenario.intSaved + scenario.opexSaved + scenario.itc + scenario.itcOpex + scenario.tcsCredit) / years;
  if (yearlyBenefit > 0) for (let y = 1; y <= years; y++) taxed.push(cashflowAt(globals, at(y * MONTHS_PER_YEAR), yearlyBenefit, "Tax saved (depreciation, interest, running cost, GST credit)"));
  if (scenario.clawback > 0) taxed.push(cashflowAt(globals, at(months), -scenario.clawback, "Tax on sale above written-down value", "exit"));

  const timeline: TimelinePoint[] = [];
  for (let m = 0; m <= horizon; m++) {
    const owns = actor.special !== "ctc" && mode !== "lease";
    const carValue = owns ? price * Math.pow(1 - inp.resaleDropPct / 100, m / MONTHS_PER_YEAR) : 0;
    const owed = scenario.hasLoan ? loan * (1 - Math.min(m, tenure) / tenure) : 0;
    timeline.push(timelinePoint(globals, m, carValue - owed));
  }
  return { core, taxed, timeline, scenario, warnings };
}

function compute(inputs: InputValues, globals: GlobalAssumptions): StandardResult {
  const plan = planCar(inputs, globals);
  const s = plan.scenario;
  return buildStandardResult({
    calculatorId: "car",
    globals,
    cashflows: plan.core,
    afterTaxCashflows: plan.taxed,
    timeline: plan.timeline,
    liquidityDays: 30,
    risk: "low",
    warnings: plan.warnings,
    breakdown: [
      { key: "netAfterTaxCost", label: "Net after-tax cost of owning (incl. return given up)", value: s.net, format: "inr", note: "The original Car Buy headline; lower is cheaper." },
      { key: "returnGivenUp", label: "Return given up on locked-up money", value: s.opp, format: "inr", note: "Opportunity cost, not a cash flow." },
      { key: "interest", label: "Loan interest paid", value: s.interest, format: "inr" },
      { key: "opex", label: "Running costs", value: s.opex, format: "inr" },
      { key: "resale", label: "Resale value", value: s.resale, format: "inr" },
      { key: "taxSaved", label: "Tax saved (tax impact)", value: carTaxSaved(s), format: "inr", note: "Net of tax on a sale above written-down value." },
    ],
  });
}

export default defineCalculator({
  manifest: { id: "car", name: "Car Buy", category: "Vehicle", version: "2.0.0", icon: "🚗", blurb: "What does owning this car really cost me?", defaultHorizonYears: D.years },
  schema: carSchema,
  compute,
});
