import { defaultsFor } from "../core/schema-validation";
import { smallSavingsRate } from "../core/small-savings-constants";
import type { CalculatorViewProps } from "../core/views";
import { YearMonthTable } from "../../components/YearMonthTable";
import { monthRowAtOffset, type MonthRow, type YearMonthColumn } from "../../lib/year-month-table";
import ssy, { headlineFor, ssyRun } from "./index";
import { rateText, rupeeText, shortDateText } from "./format";

const COLUMNS: YearMonthColumn[] = [
  { key: "deposited", label: "Deposited", kind: "flow" },
  { key: "interest", label: "Interest added", kind: "flow" },
  { key: "balance", label: "Balance at year end", kind: "balance" },
];
const GOVERNMENT = smallSavingsRate("sukanya");

/** One row per month: the deposit, the interest earned that month and the balance at the end of it. */
function monthRows(result: CalculatorViewProps["result"], startDate: string): MonthRow[] {
  const { timeline } = result;
  const paid = new Map(result.cashflows.filter((c) => c.kind !== "exit").map((c) => [c.month, -c.amount]));
  return timeline.slice(0, -1).map((point, m) => {
    const deposit = paid.get(m) ?? 0;
    return monthRowAtOffset(m, startDate, m, { deposited: deposit, interest: timeline[m + 1].value - point.value - deposit, balance: timeline[m + 1].value });
  });
}

/** The answer first: her age and what SSY pays, then what you put in, earn and have at 18, then the rate, then the table by year. */
export default function SsyView({ inputs, globals, result }: CalculatorViewProps) {
  const typed = { ...defaultsFor(ssy.schema), ...inputs };
  const run = ssyRun(typed, globals.startDate);
  const monthly = typed.payMode === "monthly";
  const checked = shortDateText(GOVERNMENT.checkedOn);
  const ratePct = Number(typed.ratePct);
  return (
    <div className="rv-view">
      <p className="rv-headline">{headlineFor(typed, globals.startDate)}</p>
      <p className="rv-caption">That is after {run.depositCount} {monthly ? "monthly" : "yearly"} deposits.</p>
      <p className="rv-caption">SSY takes deposits for 15 years and pays out 21 years after you open the account; the money keeps earning interest in the last 6 years.</p>
      <p className="rv-caption">Ages are counted in whole years from her age on the opening day.</p>
      <dl className="rv-tiles">
        <div><dt>You deposit, to the payout date</dt><dd>{rupeeText(run.totalDeposited)}</dd></div>
        <div><dt>Interest you earn, to the payout date</dt><dd>{rupeeText(run.interest)}</dd></div>
        <div><dt>Account value when she is 18</dt><dd>{rupeeText(run.valueAt18)}</dd></div>
      </dl>
      <p className="rv-caption">From 18, up to half of the balance at the end of the previous financial year can be withdrawn for her studies.</p>
      <p className="rv-caption">Rates as of {checked}: {rateText(GOVERNMENT.ratePct)} for {GOVERNMENT.quarter} ({GOVERNMENT.notice}).</p>
      {ratePct !== GOVERNMENT.ratePct ? <p className="rv-caption">You are using {rateText(ratePct)}. The government rate as of {checked} is {rateText(GOVERNMENT.ratePct)}.</p> : null}
      <p className="rv-caption">Assumes every deposit, including the first, is in your account by the 5th (interest is counted on the lowest balance from the 5th to the month end).</p>
      <YearMonthTable ariaLabel="Deposits, interest and balance by year" columns={COLUMNS} months={monthRows(result, globals.startDate)} />
    </div>
  );
}
