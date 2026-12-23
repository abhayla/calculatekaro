import { monthRowAtOffset, type MonthRow, type YearMonthColumn } from "../../lib/year-month-table";
import type { Plan } from "./plan";

export const TABLE_COLUMNS: YearMonthColumn[] = [
  { key: "saved", label: "Saved in the year", kind: "flow" },
  { key: "taken", label: "Taken out in the year", kind: "flow" },
  { key: "balance", label: "Money at year end", kind: "balance" },
];

/** One row per month of the whole plan: what was saved, what was taken out, and the money left after that month. */
export function monthRowsFor(plan: Plan, startDate: string): MonthRow[] {
  return plan.balances.map((balance, m) => monthRowAtOffset(m, startDate, m, { saved: plan.savedInMonth[m], taken: plan.takenInMonth[m], balance }));
}
