import { useMemo } from "react";
import type { StandardResult } from "../calculators/core/types";
import { monthsFromResult, RESULT_COLUMNS } from "../lib/year-month-table";
import { YearMonthTable } from "./YearMonthTable";

/** The "year by year" section every time-based result shows, built straight from the standard result. Open a year to see its months. */
export function ResultByYear({ result, caption = "Money paid out and received, and what it is worth, for each year. Open a year to see its months." }: { result: StandardResult; caption?: string }) {
  const months = useMemo(() => monthsFromResult(result), [result]);
  return (
    <>
      <h3>Year by year</h3>
      <p className="rv-caption">{caption}</p>
      <YearMonthTable ariaLabel="Year by year" columns={RESULT_COLUMNS} months={months} />
    </>
  );
}
