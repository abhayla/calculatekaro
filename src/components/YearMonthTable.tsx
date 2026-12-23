import { useMemo, useState } from "react";
import { inr } from "../lib/format";
import { groupByYear, type MonthRow, type YearMonthColumn } from "../lib/year-month-table";

interface Props {
  ariaLabel: string;
  columns: YearMonthColumn[];
  months: MonthRow[];
  /** Columns whose negative figures are shown in red (money going out). */
  negativeColumns?: string[];
  /** Accessible name of a year's open/close button. */
  toggleLabel?: (year: number, open: boolean) => string;
}

const defaultToggleLabel = (year: number): string => `Months of ${year}`;

/** The one table for anything that runs over time: a row per calendar year, each opening into its months. */
export function YearMonthTable({ ariaLabel, columns, months, negativeColumns = [], toggleLabel = defaultToggleLabel }: Props) {
  const [open, setOpen] = useState<Set<number>>(new Set());
  const years = useMemo(() => groupByYear(months, columns), [months, columns]);
  const toggle = (year: number): void => setOpen((prev) => {
    const next = new Set(prev);
    if (next.has(year)) next.delete(year);
    else next.add(year);
    return next;
  });
  const cell = (key: string, value: number | undefined) => (
    <td key={key} className={value !== undefined && value < 0 && negativeColumns.includes(key) ? "apt-neg" : undefined}>{value === undefined ? "—" : inr(value)}</td>
  );

  return (
    <div className="ws-scroll ws-cf-scroll">
      <table className="ws-table" aria-label={ariaLabel}>
        <thead>
          <tr>
            <th scope="col">Period</th>
            {columns.map((c) => <th scope="col" key={c.key}>{c.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {years.flatMap((group) => [
            <tr key={group.year} className="rv-year">
              <th scope="row">
                <button type="button" aria-expanded={open.has(group.year)} aria-label={toggleLabel(group.year, open.has(group.year))} onClick={() => toggle(group.year)}>{open.has(group.year) ? "−" : "+"}</button> {group.year}
              </th>
              {columns.map((c) => cell(c.key, group.values[c.key]))}
            </tr>,
            ...(open.has(group.year) ? group.months.map((m) => (
              <tr key={`${group.year}-${m.id}`} className="rv-month">
                <th scope="row">{m.label}{m.note ? ` · ${m.note}` : ""}</th>
                {columns.map((c) => cell(c.key, m.values[c.key]))}
              </tr>
            )) : []),
          ])}
        </tbody>
      </table>
    </div>
  );
}
