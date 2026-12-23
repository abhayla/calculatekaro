import { defaultsFor } from "../core/schema-validation";
import type { CalculatorViewProps } from "../core/views";
import { YearMonthTable } from "../../components/YearMonthTable";
import { inr } from "../../lib/format";
import { monthRowAtOffset, type MonthRow, type YearMonthColumn } from "../../lib/year-month-table";
import eighthPay, { captionFor, figuresFor, headlineFor } from "./index";

const COLUMNS: YearMonthColumn[] = [
  { key: "received", label: "Extra pay received", kind: "flow" },
  { key: "total", label: "Total received so far", kind: "balance" },
];

const NOT_INCLUDED = "Not included: HRA and allowances, later DA instalments (arrears are worked at today's DA, so real arrears are likely a little lower), pension contribution and tax on these figures.";

function todayIso(): string {
  const now = new Date();
  const two = (n: number): string => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

/** One row per month 0..H: the extra pay received that month (arrears included) and the total so far. */
function monthRows(result: CalculatorViewProps["result"], startDate: string): MonthRow[] {
  const received = new Map<number, number>();
  for (const c of result.cashflows) received.set(c.month, (received.get(c.month) ?? 0) + c.amount);
  return result.timeline.map((point) => monthRowAtOffset(point.month, startDate, point.month, { received: received.get(point.month) ?? 0, total: point.value }));
}

/** The answer first: how much more every month and the arrears, then pay now and the new basic, then the table by year. */
export default function EighthPayView({ inputs, globals, result }: CalculatorViewProps) {
  const typed = { ...defaultsFor(eighthPay.schema), ...inputs };
  const hasBasic = typed.currentBasic !== 0;
  const figures = figuresFor(typed);
  const paid = result.cashflows.some((c) => c.amount > 0);
  return (
    <div className="rv-view">
      <p className="rv-headline">{headlineFor(typed)}</p>
      <p className="rv-caption">{captionFor(todayIso())}</p>
      {hasBasic ? (
        <dl className="rv-tiles">
          <div><dt>Pay now (basic + DA)</dt><dd>{inr(figures.payNow)}</dd></div>
          <div><dt>New basic pay</dt><dd>{inr(figures.newPay)}</dd></div>
        </dl>
      ) : null}
      {result.warnings.map((w) => <p key={w} className="rv-caption" role="status">{w}</p>)}
      {hasBasic ? <p className="rv-caption">{NOT_INCLUDED}</p> : null}
      {paid ? <YearMonthTable ariaLabel="Extra pay by year" columns={COLUMNS} months={monthRows(result, globals.startDate)} /> : null}
    </div>
  );
}
