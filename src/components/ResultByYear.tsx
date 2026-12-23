import { useMemo } from "react";
import type { StandardResult } from "../calculators/core/types";
import { monthsFromResult, resultColumns, type ResultTableOptions } from "../lib/year-month-table";
import { YearMonthTable } from "./YearMonthTable";

interface Props extends ResultTableOptions {
  result: StandardResult;
  /** Says what the columns mean for this calculator; keep it to one or two short sentences. */
  caption?: string;
}

const DEFAULT_CAPTION = "Before tax. Money paid out and received, and what it is worth, for each year. Open a year to see its months.";

/** The "year by year" section every time-based result shows, built straight from the standard result. */
export function ResultByYear({ result, caption = DEFAULT_CAPTION, ...options }: Props) {
  const { outLabel, inLabel, valueLabel, valueSign, skipExit } = options;
  const months = useMemo(() => monthsFromResult(result, { valueSign, skipExit }), [result, valueSign, skipExit]);
  const columns = useMemo(() => resultColumns({ outLabel, inLabel, valueLabel }), [outLabel, inLabel, valueLabel]);
  const negativeColumns = valueSign === -1 ? [] : ["value"];
  return (
    <>
      <h3>Year by year</h3>
      <p className="rv-caption">{caption}</p>
      <YearMonthTable ariaLabel="Year by year" columns={columns} months={months} negativeColumns={negativeColumns} />
    </>
  );
}
