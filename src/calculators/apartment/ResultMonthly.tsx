import { useMemo } from "react";
import { YearMonthTable } from "../../components/YearMonthTable";
import { monthRowAtOffset, type YearMonthColumn } from "../../lib/year-month-table";
import type { ApartmentRun } from "./engine";

const COLUMNS: YearMonthColumn[] = [
  { key: "pay", label: "You pay", kind: "flow" },
  { key: "rent", label: "Rent you get", kind: "flow" },
  { key: "net", label: "Net (minus = out of your pocket)", kind: "flow" },
];
const toggleLabel = (year: number, open: boolean): string => `${open ? "Hide" : "Show"} months of ${year}`;

/** Calendar-year rows that open into months: what you pay, the rent you get, and the net. */
export function ResultMonthly({ run, startDate }: { run: ApartmentRun; startDate: string }) {
  const months = useMemo(
    () => Array.from({ length: run.exitMonth + 1 }, (_, m) => monthRowAtOffset(m, startDate, m, { pay: run.A.pay[m], rent: run.A.rec[m], net: run.A.net[m] })),
    [run, startDate],
  );
  return (
    <div className="apt-block" aria-label="Month by month">
      <h3>Month by month</h3>
      <YearMonthTable ariaLabel="Monthly money in and out" columns={COLUMNS} months={months} negativeColumns={["net"]} toggleLabel={toggleLabel} />
    </div>
  );
}
