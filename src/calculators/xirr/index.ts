import { buildStandardResult, cashflowAt, timelinePoint } from "../core/cashflow-math";
import { defineCalculator, validateInputs } from "../core/schema-validation";
import { InputValidationError, type Cashflow, type GlobalAssumptions, type InputError, type InputSchema, type InputValues, type RowValue, type StandardResult, type TimelinePoint } from "../core/types";
import { monthRowFromIso, type MonthRow } from "../../lib/year-month-table";
import { isAboveCap, MAX_SHOWN_RATE_PCT, percentText, roundedMagnitude } from "./format";
import { solveXirr, type DatedFlow } from "./solver";

const MAX_ROWS = 200;
const MAX_ROW_AMOUNT = 10_000_000_000;
const MAX_WORTH_NOW = 100_000_000_000;
const FIRST_DATE = "1980-01-01";
const LAST_DATE = "2100-12-31";
const MS_PER_DAY = 86_400_000;
const DAYS_PER_YEAR = 365;
const MONTHS_PER_YEAR = 12;
const DAYS_PER_MONTH = DAYS_PER_YEAR / MONTHS_PER_YEAR;
const SHOWN_ROW_PROBLEMS = 3;
const HUGE_POWER = 1e15;

const NO_PUT_IN = "Add at least one row where you put money in.";
const NO_ANSWER = "These dates and amounts do not give a yearly return. Check that no row has the wrong Put in / Took out choice.";
const ONE_DAY = "All your dates fall on one day, so a yearly return cannot be worked out. Pick an As on date after your first date.";
const DEFAULT_ROWS: RowValue[] = [
  { date: "2023-01-10", kind: "in", amount: 50_000 },
  { date: "2023-06-18", kind: "in", amount: 20_000 },
  { date: "2023-09-05", kind: "out", amount: 15_000 },
];

const schema: InputSchema = [
  {
    key: "flows", label: "Money you put in and took out", type: "rows", maxRows: MAX_ROWS, addLabel: "+ Add a row", inline: true, addCopiesPrevious: true,
    help: "One row for each date. Pick the date, tap Put in or Took out, type the amount. No minus signs.",
    default: DEFAULT_ROWS,
    columns: [
      { key: "date", label: "Date", type: "date" },
      { key: "kind", label: "Put in or took out", type: "choice", options: [{ value: "in", label: "Put in" }, { value: "out", label: "Took out" }], default: "in" },
      { key: "amount", label: "Amount", type: "amount", default: 5_000, min: 1, max: MAX_ROW_AMOUNT },
    ],
  },
  { key: "worthNow", label: "Worth now", type: "amount", unit: "INR", default: 85_000, min: 0, max: MAX_WORTH_NOW, help: "What all of it is worth on the date below. Type 0 if you lost everything." },
  { key: "worthDate", label: "As on", type: "date", default: "2026-01-10", help: "The date of that value: today, or the day you checked it." },
];

interface Row {
  date: string;
  kind: "in" | "out";
  amount: number;
}

interface Typed {
  rows: Row[];
  worthNow: number;
  worthDate: string;
}

const typedFrom = (values: InputValues): Typed => ({ rows: values.flows as unknown as Row[], worthNow: values.worthNow as number, worthDate: values.worthDate as string });

/** Whole days since 1970 for a real calendar day written yyyy-mm-dd, or undefined when the text is not a real day. */
function dayNumber(iso: string): number | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return undefined;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  const real = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return real ? date.getTime() / MS_PER_DAY : undefined;
}

type DateState = "blank" | "missing" | "outside" | "ok";
const stateOf = (iso: string): DateState => (iso === "" ? "blank" : dayNumber(iso) === undefined ? "missing" : iso < FIRST_DATE || iso > LAST_DATE ? "outside" : "ok");

/** The rules only this calculator has, in the order the spec lists them. Empty when every date and row is usable. */
function moduleProblems({ rows, worthDate }: Typed): InputError[] {
  const problems: InputError[] = [];
  const rowProblems: string[] = [];
  const worthState = stateOf(worthDate);
  if (!rows.some((r) => r.kind === "in")) problems.push({ key: "flows", message: NO_PUT_IN });
  const each = (state: DateState, text: (n: number) => string): void => rows.forEach((r, i) => { if (stateOf(r.date) === state) rowProblems.push(text(i + 1)); });
  each("blank", (n) => `Row ${n}: pick a date.`);
  each("missing", (n) => `Row ${n}: that date does not exist.`);
  each("outside", (n) => `Row ${n}: the date must be between 1 Jan 1980 and 31 Dec 2100.`);
  if (worthState === "missing") problems.push({ key: "worthDate", message: "That date does not exist." });
  if (worthState === "outside") problems.push({ key: "worthDate", message: "The date must be between 1 Jan 1980 and 31 Dec 2100." });
  if (worthState === "ok") {
    rows.forEach((r, i) => { if (stateOf(r.date) === "ok" && r.date > worthDate) rowProblems.push(`Row ${i + 1} is dated after the As on date. Move As on to your latest date.`); });
    const everyRowDated = rows.every((r) => stateOf(r.date) === "ok");
    const dates = new Set([worthDate, ...rows.map((r) => r.date)]);
    if (everyRowDated && dates.size === 1) problems.push({ key: "worthDate", message: ONE_DAY });
  }
  const shown = rowProblems.slice(0, SHOWN_ROW_PROBLEMS).map((message) => ({ key: "flows", message }));
  if (rowProblems.length > SHOWN_ROW_PROBLEMS) shown.push({ key: "flows", message: `and ${rowProblems.length - SHOWN_ROW_PROBLEMS} more row problems` });
  return [...problems.filter((p) => p.message === NO_PUT_IN), ...shown, ...problems.filter((p) => p.message !== NO_PUT_IN)];
}

interface Analysis {
  typed: Typed;
  /** Rows in date order (ties keep the typed order). */
  rows: (Row & { day: number })[];
  worthDay: number;
  /** Days of the earliest date, the day every other day is counted from. */
  firstDay: number;
  /** The rate used as the answer, in percent a year, capped at 10,00,000. */
  ratePct: number;
  aboveCap: boolean;
  roots: number[];
}

const signedAmount = (row: Row): number => (row.kind === "in" ? -row.amount : row.amount);

function analyse(values: InputValues): Analysis {
  const typed = typedFrom(values);
  const problems = moduleProblems(typed);
  if (problems.length > 0) throw new InputValidationError("xirr", problems);
  const rows = typed.rows.map((r) => ({ ...r, day: dayNumber(r.date)! })).sort((a, b) => a.day - b.day);
  const worthDay = dayNumber(typed.worthDate)!;
  const firstDay = Math.min(rows[0].day, worthDay);
  const flows: DatedFlow[] = [...rows.map((r) => ({ days: r.day - firstDay, amount: signedAmount(r) })), { days: worthDay - firstDay, amount: typed.worthNow }];
  const solved = solveXirr(flows);
  if (solved.status === "none") throw new InputValidationError("xirr", [{ key: "flows", message: NO_ANSWER }]);
  const aboveCap = solved.aboveScan || isAboveCap(solved.ratePct);
  const stored = Math.min(solved.ratePct, MAX_SHOWN_RATE_PCT);
  return { typed, rows, worthDay, firstDay, ratePct: roundedMagnitude(stored) === 0 ? 0 : stored, aboveCap, roots: solved.roots };
}

function analyseInputs(inputs: InputValues): Analysis {
  const { values, errors } = validateInputs(schema, inputs);
  if (errors.length > 0) throw new InputValidationError("xirr", errors);
  return analyse(values);
}

/** The yearly rate in percent for typed (complete) inputs, as the summary stores it. Throws InputValidationError when there is no answer. */
export const xirrPctOf = (inputs: InputValues): number => analyseInputs(inputs).ratePct;

/** The one-sentence answer above the detail. Cases are checked in this order. */
export function headlineFor(inputs: InputValues): string {
  const { ratePct, aboveCap } = analyseInputs(inputs);
  if (ratePct === -100) return "You lost all the money you put in.";
  if (aboveCap) return "Your money grew more than 10,00,000% a year.";
  if (roundedMagnitude(ratePct) === 0) return "Your money did not grow.";
  if (ratePct > 0) return `Your money grew ${percentText(ratePct)} a year.`;
  return `Your money shrank ${percentText(ratePct).replace("−", "")} a year.`;
}

const monthOfDays = (days: number): number => Math.floor(days / DAYS_PER_MONTH + 0.5);

/** How many months the typed dates cover, counted the way Compare places them. */
export function monthsCovered(inputs: InputValues): number {
  const a = analyseInputs(inputs);
  return monthOfDays(a.worthDay - a.firstDay);
}

/** Money put in compounded at the rate for `years`; a power that is not finite is read as 1e15. */
function grown(amount: number, growth: number, years: number): number {
  const value = amount * Math.pow(growth, years);
  return Number.isFinite(value) ? Math.min(value, HUGE_POWER) : HUGE_POWER;
}

/** What a row's money is worth after growing at the rate: positive for money put in, negative for money taken out. */
const compounded = (row: Row, growth: number, years: number): number => (row.kind === "in" ? 1 : -1) * grown(row.amount, growth, years);

const tidy = (n: number): number => Math.min(Math.max(n, 0), HUGE_POWER);

function severalAnswersNotice(a: Analysis): string[] {
  if (a.roots.length < 2) return [];
  const listed = a.roots.slice(0, 3).map((r) => percentText(r));
  const shown = percentText(a.ratePct);
  const text = listed.length === 2 ? `${listed[0]} and ${listed[1]}` : `${listed.slice(0, -1).join(", ")} and ${listed.at(-1)}`;
  return [`These dates and amounts fit more than one yearly return: ${text}. We show ${shown}, the one closest to zero.`];
}

function compute(values: InputValues, globals: GlobalAssumptions): StandardResult {
  const a = analyse(values);
  const horizon = globals.horizonMonths;
  const growth = 1 + a.ratePct / 100;
  const placed = a.rows.map((r) => ({ ...r, month: monthOfDays(r.day - a.firstDay) }));
  const worthMonth = monthOfDays(a.worthDay - a.firstDay);
  const kept = placed.filter((r) => r.month <= horizon);
  const exitMonth = Math.min(worthMonth, horizon);
  const valueAt = (month: number): number => tidy(kept.filter((r) => r.month <= month).reduce((sum, r) => sum + compounded(r, growth, (month - r.month) / MONTHS_PER_YEAR), 0));
  const exitAmount = worthMonth <= horizon ? a.typed.worthNow : valueAt(horizon);
  const flows = (): Cashflow[] => [
    ...kept.map((r) => cashflowAt(globals, r.month, signedAmount(r), r.kind === "in" ? "Put in" : "Took out")),
    cashflowAt(globals, exitMonth, exitAmount, "Worth now", "exit"),
  ];
  const timeline: TimelinePoint[] = Array.from({ length: horizon + 1 }, (_, m) => timelinePoint(globals, m, m >= exitMonth ? exitAmount : valueAt(m)));
  const putIn = a.rows.filter((r) => r.kind === "in").reduce((s, r) => s + r.amount, 0);
  const gotBack = a.rows.filter((r) => r.kind === "out").reduce((s, r) => s + r.amount, 0) + a.typed.worthNow;
  const rateText = a.aboveCap ? "more than 10,00,000%" : percentText(a.ratePct);

  const result = buildStandardResult({
    calculatorId: "xirr",
    globals,
    cashflows: flows(),
    afterTaxCashflows: flows(),
    timeline,
    liquidityDays: 3,
    risk: "medium",
    warnings: severalAnswersNotice(a),
    breakdown: [
      { key: "xirr", label: "Yearly return (XIRR)", value: rateText, format: "text", note: "Before tax. The asset is not known, so no tax is taken off." },
      { key: "putIn", label: "Money you put in", value: putIn, format: "inr" },
      { key: "gotBack", label: "Money you got back", value: gotBack, format: "inr" },
      { key: "gain", label: "Gain", value: gotBack - putIn, format: "inr", note: "Equals the net gain unless your dates run past the time window you chose." },
    ],
  });
  result.summary.xirrPct = a.ratePct;
  result.afterTax.summary.xirrPct = a.ratePct;
  return result;
}

const monthEndIso = (year: number, month: number): string => new Date(Date.UTC(year, month + 1, 0)).toISOString().slice(0, 10);

/** One row per real calendar month from the earliest date to As on: money put in, money got back and what it is worth at the month's end. */
export function historyTable(inputs: InputValues): MonthRow[] {
  const a = analyseInputs(inputs);
  const growth = 1 + a.ratePct / 100;
  const first = new Date(a.firstDay * MS_PER_DAY);
  const last = new Date(a.worthDay * MS_PER_DAY);
  const rows: MonthRow[] = [];
  let year = first.getUTCFullYear();
  let month = first.getUTCMonth();
  for (let id = 0; ; id++) {
    const monthKey = `${year}-${String(month + 1).padStart(2, "0")}`;
    const inMonth = (iso: string): boolean => iso.startsWith(monthKey);
    const isWorthMonth = year === last.getUTCFullYear() && month === last.getUTCMonth();
    const putIn = a.rows.filter((r) => r.kind === "in" && inMonth(r.date)).reduce((s, r) => s + r.amount, 0);
    const back = a.rows.filter((r) => r.kind === "out" && inMonth(r.date)).reduce((s, r) => s + r.amount, 0) + (isWorthMonth ? a.typed.worthNow : 0);
    const endDay = dayNumber(monthEndIso(year, month))!;
    const worth = isWorthMonth ? a.typed.worthNow : tidy(a.rows.filter((r) => r.day <= endDay).reduce((sum, r) => sum + compounded(r, growth, (endDay - r.day) / DAYS_PER_YEAR), 0));
    rows.push(monthRowFromIso(id, `${monthKey}-01`, { putIn: putIn || undefined, gotBack: back || undefined, worth }));
    if (isWorthMonth) return rows;
    if (++month === MONTHS_PER_YEAR) { month = 0; year++; }
  }
}

export default defineCalculator({
  manifest: {
    id: "xirr", name: "XIRR", category: "Investing", version: "1.0.0", icon: "📊",
    blurb: "What yearly return is that?", defaultHorizonYears: 3,
  },
  schema,
  compute: (values, globals) => compute(values, globals),
});
