import { defaultsFor } from "../core/schema-validation";
import type { CalculatorViewProps } from "../core/views";
import { YearMonthTable } from "../../components/YearMonthTable";
import { inrShort } from "../../lib/format";
import { monthRowAtOffset, type MonthRow, type YearMonthColumn } from "../../lib/year-month-table";
import gratuity, { headlineFor } from "./index";

const COLUMNS: YearMonthColumn[] = [
  { key: "received", label: "Gratuity received", kind: "flow" },
  { key: "ifLeave", label: "Gratuity if you leave then", kind: "balance" },
];

const RULES_NOTE =
  "Gratuity is paid on leaving after 5 years of service, or 1 year on a fixed-term contract; it is also paid on death or disablement without the minimum, and government employees are paid under pension rules, neither of which this calculator covers. Wages are basic + DA, and under the labour codes in force since 21 Nov 2025 at least half of total pay. The legal maximum is ₹20 lakh; the limit on tax-free gratuity is shared with earlier employers. Rates as of 23 Dec 2026. Source: Ministry of Labour FAQs on the labour codes; Income-tax Act 2025, section 19. An estimate, not tax or legal advice.";

/** One row per month of the horizon: what is paid that month and what you would get if you left then. */
function monthRows(result: CalculatorViewProps["result"], startDate: string): MonthRow[] {
  const paid = new Map(result.cashflows.map((c) => [c.month, c.amount]));
  return result.timeline.map((point, m) => monthRowAtOffset(m, startDate, m, { received: paid.get(m) ?? 0, ifLeave: point.value }));
}

function breakdownValue(item: CalculatorViewProps["result"]["breakdown"][number]): string {
  return item.format === "inr" ? inrShort(Number(item.value)) : String(item.value);
}

/** The answer first, then warnings, the year table and the rules in plain words. */
export default function GratuityView({ inputs, globals, result }: CalculatorViewProps) {
  const taxNote = result.breakdown.find((b) => b.key === "tax")?.note;
  const filled = { ...defaultsFor(gratuity.schema), ...inputs };
  return (
    <div className="rv-view">
      <p className="rv-headline">{headlineFor(filled, globals)}</p>
      <dl className="rv-tiles">
        {result.breakdown.map((b) => <div key={b.key}><dt>{b.label}</dt><dd>{breakdownValue(b)}</dd></div>)}
      </dl>
      {taxNote ? <p className="rv-caption">{taxNote}</p> : null}
      {result.warnings.map((w) => <p key={w} className="rv-caption" role="status">{w}</p>)}
      <YearMonthTable ariaLabel="Gratuity by year" columns={COLUMNS} months={monthRows(result, globals.startDate)} />
      <p className="rv-caption">{RULES_NOTE}</p>
    </div>
  );
}
