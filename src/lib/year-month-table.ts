import { addMonthsIso } from "../calculators/core/cashflow-math";
import { monthYear } from "./format";

/** A flow (money paid or received in the month) is summed per year; a balance (money owed or held) shows the year-end value. */
export type ColumnKind = "flow" | "balance";

export interface YearMonthColumn {
  key: string;
  label: string;
  kind: ColumnKind;
  /** Balance columns only: a year shows this other figure of its last month (for example the closing balance, when the month rows show the balance during the month). */
  yearEndKey?: string;
}

export interface MonthRow {
  id: string | number;
  year: number;
  /** "Jan 2027". */
  label: string;
  /** A missing value means "nothing for this month" and shows as a dash. */
  values: Record<string, number | undefined>;
  /** Short tag after the label, for example "EMI starts". */
  note?: string;
}

export interface YearGroup {
  year: number;
  months: MonthRow[];
  values: Record<string, number | undefined>;
}

export function monthRowFromIso(id: string | number, iso: string, values: MonthRow["values"], note?: string): MonthRow {
  return { id, year: Number(iso.slice(0, 4)), label: monthYear(iso), values, note };
}

/** A month counted from a start date: offset 0 is the start month. */
export function monthRowAtOffset(id: string | number, startIso: string, offset: number, values: MonthRow["values"], note?: string): MonthRow {
  return monthRowFromIso(id, addMonthsIso(startIso, offset), values, note);
}

function yearValue(months: MonthRow[], column: YearMonthColumn): number | undefined {
  const key = column.kind === "balance" ? column.yearEndKey ?? column.key : column.key;
  const present = months.map((m) => m.values[key]).filter((v): v is number => v !== undefined);
  if (present.length === 0) return undefined;
  return column.kind === "balance" ? present[present.length - 1] : present.reduce((sum, v) => sum + v, 0);
}

/** Groups months (in order) by calendar year and works out each year's figure per column. */
export function groupByYear(months: MonthRow[], columns: YearMonthColumn[]): YearGroup[] {
  const byYear = new Map<number, MonthRow[]>();
  for (const row of months) byYear.set(row.year, [...(byYear.get(row.year) ?? []), row]);
  return [...byYear.entries()].map(([year, rows]) => ({
    year,
    months: rows,
    values: Object.fromEntries(columns.map((c) => [c.key, yearValue(rows, c)])),
  }));
}

/** How a calculator words its standard-result table. Defaults suit an investment: paid out, received, value. */
export interface ResultTableOptions {
  outLabel?: string;
  /** null hides the "received" column (for example a card that only ever pays out). */
  inLabel?: string | null;
  valueLabel?: string;
  /** -1 shows a liability stored as a negative value (credit card) as a positive "still owed". */
  valueSign?: 1 | -1;
  /** Leave out the settlement lump added at the horizon (an unpaid card balance), which the value column already shows. */
  skipExit?: boolean;
}

export function resultColumns(options: ResultTableOptions = {}): YearMonthColumn[] {
  return [
    { key: "out", label: options.outLabel ?? "Paid out", kind: "flow" },
    ...(options.inLabel === null ? [] : [{ key: "in", label: options.inLabel ?? "Received", kind: "flow" as const }]),
    { key: "value", label: options.valueLabel ?? "Value", kind: "balance" },
  ];
}

interface ResultLike {
  cashflows: { month: number; amount: number; kind?: string }[];
  timeline: { month: number; date: string; value: number }[];
}

/**
 * One row per month of the timeline: the money that left (shown as a positive amount), the money that arrived, and the
 * value at the end of the month. The last month is tagged as the end of the horizon, because the exit lands there.
 */
export function monthsFromResult(result: ResultLike, options: ResultTableOptions = {}): MonthRow[] {
  const out = new Map<number, number>();
  const into = new Map<number, number>();
  for (const c of result.cashflows) {
    if (options.skipExit && c.kind === "exit") continue;
    const bucket = c.amount < 0 ? out : into;
    bucket.set(c.month, (bucket.get(c.month) ?? 0) + Math.abs(c.amount));
  }
  const sign = options.valueSign ?? 1;
  const last = result.timeline.length - 1;
  return result.timeline.map((p, i) =>
    monthRowFromIso(p.month, p.date, { out: out.get(p.month) ?? 0, in: into.get(p.month) ?? 0, value: sign * p.value || 0 }, i === last && last > 0 ? "end of horizon" : undefined),
  );
}
