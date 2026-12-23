import { defaultsFor } from "../core/schema-validation";
import { smallSavingsRate } from "../core/small-savings-constants";
import type { CalculatorViewProps } from "../core/views";
import { YearMonthTable } from "../../components/YearMonthTable";
import { monthRowAtOffset, type MonthRow, type YearMonthColumn } from "../../lib/year-month-table";
import ppf, { headlineFor, ppfRun } from "./index";
import { rateText, rupeeText, shortDateText } from "./format";

const COLUMNS: YearMonthColumn[] = [
  { key: "deposited", label: "Deposited", kind: "flow" },
  { key: "interest", label: "Interest added", kind: "flow" },
  { key: "balance", label: "Balance at year end", kind: "balance" },
];
const GOVERNMENT = smallSavingsRate("ppf");

/** One row per month: the deposit, the interest earned that month and the balance at the end of it. */
function monthRows(result: CalculatorViewProps["result"], startDate: string): MonthRow[] {
  const { timeline } = result;
  const paid = new Map(result.cashflows.filter((c) => c.kind !== "exit").map((c) => [c.month, -c.amount]));
  return timeline.slice(0, -1).map((point, m) => {
    const deposit = paid.get(m) ?? 0;
    return monthRowAtOffset(m, startDate, m, { deposited: deposit, interest: timeline[m + 1].value - point.value - deposit, balance: timeline[m + 1].value });
  });
}

/** The answer first: what PPF pays and when, then what you put in and earn, then the rate, then the table by year. */
export default function PpfView({ inputs, globals, result }: CalculatorViewProps) {
  const typed = { ...defaultsFor(ppf.schema), ...inputs };
  const run = ppfRun(typed, globals.startDate);
  const monthly = typed.payMode === "monthly";
  const checked = shortDateText(GOVERNMENT.checkedOn);
  const ratePct = Number(typed.ratePct);
  return (
    <div className="rv-view">
      <p className="rv-headline">{headlineFor(typed, globals.startDate)}</p>
      <p className="rv-caption">That is after {run.depositCount} {monthly ? "monthly" : "yearly"} deposits.</p>
      <p className="rv-caption">PPF pays out {String(typed.termYears)} years after the end of the financial year you open it in.</p>
      <dl className="rv-tiles">
        <div><dt>You deposit, to the payout date</dt><dd>{rupeeText(run.totalDeposited)}</dd></div>
        <div><dt>Interest you earn, to the payout date</dt><dd>{rupeeText(run.interest)}</dd></div>
      </dl>
      <p className="rv-caption">Rates as of {checked}: {rateText(GOVERNMENT.ratePct)} for {GOVERNMENT.quarter} ({GOVERNMENT.notice}).</p>
      {ratePct !== GOVERNMENT.ratePct ? <p className="rv-caption">You are using {rateText(ratePct)}. The government rate as of {checked} is {rateText(GOVERNMENT.ratePct)}.</p> : null}
      <p className="rv-caption">Assumes every deposit, including the first, is in your account by the 5th (PPF counts interest on the lowest balance from the 5th to the month end).</p>
      <YearMonthTable ariaLabel="Deposits, interest and balance by year" columns={COLUMNS} months={monthRows(result, globals.startDate)} />
    </div>
  );
}
