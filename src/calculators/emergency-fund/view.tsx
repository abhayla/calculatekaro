import { defaultsFor } from "../core/schema-validation";
import type { CalculatorViewProps } from "../core/views";
import { YearMonthTable } from "../../components/YearMonthTable";
import { monthRowAtOffset, type MonthRow, type YearMonthColumn } from "../../lib/year-month-table";
import emergencyFund, { headlineFor, showsSavingNote } from "./index";
import { rupeesText } from "./format";

const COLUMNS: YearMonthColumn[] = [
  { key: "saved", label: "Saved in the year", kind: "flow" },
  { key: "fund", label: "Fund at year end", kind: "balance" },
];
const SAVING_LABEL = "Monthly saving";

/** One row per month: what went in at the start of the month and the fund at its end. */
function monthRows(result: CalculatorViewProps["result"], startDate: string): MonthRow[] {
  const savedByMonth = new Map<number, number>();
  for (const flow of result.cashflows) if (flow.label === SAVING_LABEL) savedByMonth.set(flow.month, -flow.amount);
  return result.timeline.slice(0, -1).map((_, m) => monthRowAtOffset(m, startDate, m, { saved: savedByMonth.get(m) ?? 0, fund: result.timeline[m + 1].value }));
}

/** The answer first: one sentence, then what you need, what you cover now and what is left to save, then the fund by year. */
export default function EmergencyFundView({ inputs, globals, result }: CalculatorViewProps) {
  const typed = { ...defaultsFor(emergencyFund.schema), ...inputs };
  const breakdownValue = (key: string) => result.breakdown.find((b) => b.key === key)?.value ?? 0;
  return (
    <div className="rv-view">
      <p className="rv-headline">{headlineFor(typed)}</p>
      {showsSavingNote(typed) ? <p className="rv-caption">Each month&apos;s saving goes in at the start of the month and earns the return you typed.</p> : null}
      <dl className="rv-tiles">
        <div><dt>You need</dt><dd>{rupeesText(Number(breakdownValue("needed")))}</dd></div>
        <div><dt>Covered now</dt><dd>{String(breakdownValue("coveredNow"))}</dd></div>
        <div><dt>Still to save</dt><dd>{rupeesText(Number(breakdownValue("stillToSave")))}</dd></div>
      </dl>
      <YearMonthTable ariaLabel="Savings and fund balance by year" columns={COLUMNS} months={monthRows(result, globals.startDate)} />
    </div>
  );
}
