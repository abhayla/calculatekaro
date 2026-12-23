import type { CalculatorViewProps } from "../core/views";
import { YearMonthTable } from "../../components/YearMonthTable";
import type { YearMonthColumn } from "../../lib/year-month-table";
import { headlineFor, historyTable, monthsCovered } from "./index";
import { gainTileText, putInTileText } from "./format";

const COLUMNS: YearMonthColumn[] = [
  { key: "putIn", label: "Put in", kind: "flow" },
  { key: "gotBack", label: "Got back", kind: "flow" },
  { key: "worth", label: "Worth", kind: "balance" },
];
/** A gain of ₹1,000 crore or more is wider than a phone tile; let it break instead of being cut. */
const WRAP_LONG_NUMBERS = { overflowWrap: "anywhere" } as const;

const monthsText = (n: number): string => `${n} ${n === 1 ? "month" : "months"}`;

/** The answer first: the yearly return in one sentence, then what went in and the gain, then the money by year. */
export default function XirrView({ inputs, globals, result, peers }: CalculatorViewProps) {
  const covered = monthsCovered(inputs);
  const horizon = globals.horizonMonths;
  const amountOf = (key: string): number => Number(result.breakdown.find((b) => b.key === key)?.value ?? 0);
  return (
    <div className="rv-view">
      <p className="rv-headline">{headlineFor(inputs)}</p>
      <p className="rv-caption">Before tax. Days are counted over a 365-day year, the same way Excel's XIRR does.</p>
      {peers.length > 0 ? <p className="rv-caption">In Compare, your first date sits on the shared start date and every other date keeps its gap from it, to the nearest month.</p> : null}
      <dl className="rv-tiles">
        <div><dt>Put in</dt><dd style={WRAP_LONG_NUMBERS}>{putInTileText(amountOf("putIn"))}</dd></div>
        <div><dt>Gain</dt><dd style={WRAP_LONG_NUMBERS}>{gainTileText(amountOf("gain"))}</dd></div>
      </dl>
      {covered < horizon && peers.length > 0 ? (
        <p className="rv-caption" role="status">Your dates cover {monthsText(covered)}, shorter than the {monthsText(horizon)} set in "Years to look ahead". In Compare, what it is worth now is kept as it is, not invested again, for the rest of that time.</p>
      ) : null}
      {covered > horizon ? (
        <p className="rv-caption" role="status">Your dates cover {monthsText(covered)}, longer than the {monthsText(horizon)} set in "Years to look ahead". The comparison figures stop at {monthsText(horizon)}, with your money worth what it would be if it kept growing at the same yearly rate. The answer above uses all your dates.</p>
      ) : null}
      <YearMonthTable ariaLabel="Your money by year" columns={COLUMNS} months={historyTable(inputs)} />
    </div>
  );
}
