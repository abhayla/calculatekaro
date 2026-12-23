import { defaultsFor } from "../core/schema-validation";
import type { CalculatorViewProps } from "../core/views";
import { YearMonthTable } from "../../components/YearMonthTable";
import { monthRowAtOffset, type MonthRow, type YearMonthColumn } from "../../lib/year-month-table";
import cagr, { headlineFor } from "./index";
import { gainTileText, growthTileText } from "./format";

const COLUMNS: YearMonthColumn[] = [
  { key: "growth", label: "Growth in the year", kind: "flow" },
  { key: "value", label: "Value at year end", kind: "balance" },
];
const UNDER_A_YEAR = 1;

/** One row per month: the change in value during that month and the value at its end. */
function monthRows(result: CalculatorViewProps["result"], startDate: string): MonthRow[] {
  const { timeline } = result;
  return timeline.slice(0, -1).map((point, m) => monthRowAtOffset(m, startDate, m, { growth: timeline[m + 1].value - point.value, value: timeline[m + 1].value }));
}

/** The answer first: the yearly rate in one sentence, then total growth and gain, then the value by year. */
export default function CagrView({ inputs, globals, result }: CalculatorViewProps) {
  const typed = { ...defaultsFor(cagr.schema), ...inputs };
  const growth = Number(result.breakdown.find((b) => b.key === "totalGrowth")?.value ?? 0);
  const gain = Number(result.breakdown.find((b) => b.key === "gain")?.value ?? 0);
  return (
    <div className="rv-view">
      <p className="rv-headline">{headlineFor(typed)}</p>
      <p className="rv-caption">Same growth every year, before tax.</p>
      {Number(typed.periodYears) < UNDER_A_YEAR ? <p className="rv-caption">For a period under a year this is the yearly rate if the same growth went on for a full year.</p> : null}
      <dl className="rv-tiles">
        <div><dt>Total growth</dt><dd>{growthTileText(growth)}</dd></div>
        <div><dt>Gain</dt><dd>{gainTileText(gain)}</dd></div>
      </dl>
      {result.warnings.map((w) => <p key={w} className="rv-caption" role="status">{w}</p>)}
      <YearMonthTable ariaLabel="Growth and value by year" columns={COLUMNS} months={monthRows(result, globals.startDate)} />
    </div>
  );
}
