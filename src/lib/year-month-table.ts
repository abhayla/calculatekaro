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
