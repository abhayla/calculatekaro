import { defaultsFor } from "../core/schema-validation";
import type { CalculatorViewProps } from "../core/views";
import { YearMonthTable } from "../../components/YearMonthTable";
import { inrShort } from "../../lib/format";
import { monthRowAtOffset, type MonthRow, type YearMonthColumn } from "../../lib/year-month-table";
import swp, { headlineFor, moneyLasts } from "./index";

const COLUMNS: YearMonthColumn[] = [
  { key: "withdrawn", label: "Withdrawn", kind: "flow" },
  { key: "balance", label: "Balance left", kind: "balance" },
];

/** One row per month: what was withdrawn and the balance after that month's withdrawal and growth. */
function monthRows(result: CalculatorViewProps["result"], startDate: string): MonthRow[] {
  const paid = new Map(result.cashflows.filter((c) => c.kind !== "exit" && c.amount > 0).map((c) => [c.month, c.amount]));
  return result.timeline.slice(0, -1).map((_, m) => monthRowAtOffset(m, startDate, m, { withdrawn: paid.get(m) ?? 0, balance: result.timeline[m + 1].value }));
}

/** The answer first: how long the money lasts, then what was withdrawn and the tax on the gain. */
export default function SwpView({ inputs, globals, result }: CalculatorViewProps) {
  const lasts = moneyLasts({ ...defaultsFor(swp.schema), ...inputs }, globals);
  const tax = result.breakdown.find((b) => b.key === "tax");
  const withdrawn = result.breakdown.find((b) => b.key === "totalWithdrawn");
  const hasInvestment = lasts.kind !== "noInvestment";
  return (
    <div className="rv-view">
      <p className="rv-headline">{headlineFor(lasts)}</p>
      {hasInvestment ? <p className="rv-caption">Same return every year; before tax.</p> : null}
      {hasInvestment ? (
        <dl className="rv-tiles">
          <div><dt>Total withdrawn</dt><dd>{inrShort(Number(withdrawn?.value ?? 0))}</dd></div>
          <div><dt>Tax on the gain</dt><dd>{inrShort(Number(tax?.value ?? 0))}</dd></div>
        </dl>
      ) : null}
      {hasInvestment && tax?.note ? <p className="rv-caption">{tax.note}</p> : null}
      {result.warnings.map((w) => <p key={w} className="rv-caption" role="status">{w}</p>)}
      {hasInvestment ? <YearMonthTable ariaLabel="Withdrawals and balance by year" columns={COLUMNS} months={monthRows(result, globals.startDate)} /> : null}
    </div>
  );
}
