import { defaultsFor } from "../core/schema-validation";
import type { CalculatorViewProps } from "../core/views";
import { YearMonthTable } from "../../components/YearMonthTable";
import { inr } from "../../lib/format";
import { monthRowAtOffset, type MonthRow, type YearMonthColumn } from "../../lib/year-month-table";
import nps, { figuresFor, headlineFor } from "./index";

const COLUMNS: YearMonthColumn[] = [
  { key: "paid", label: "You pay in", kind: "flow" },
  { key: "received", label: "You receive", kind: "flow" },
  { key: "value", label: "Value", kind: "balance" },
];

const ANNUITY_NOTE = "The annuity pays a pension for life; the money used to buy it is not returned. Your pension is taxed as income when you receive it. In Compare, the annuity money counts at what it cost and the pension only as you receive it, so NPS can look weaker just after you exit; money is treated as locked until your exit age, and risk is shown as medium whatever return you type. Partial withdrawals and early exit are not modelled.";
const ASSUMPTIONS_NOTE = "We apply PFRDA's December 2025 small-corpus table to every subscriber, the 60% limit to every corpus size and assume the annuity is bought in the year you exit. Rates and rules as of 23 Dec 2026: PFRDA Exits and Withdrawals (Amendment) Regulations 2025 (12 Dec 2025); Income-tax Act 2025, Schedule II entry 6 and section 124. Not tax advice; a large lump sum can cross a slab and we use one flat slab with no surcharge or cess.";

/** One row per month: what you pay in that month, what arrives by its end, and the value at its end. */
function monthRows(result: CalculatorViewProps["result"], startDate: string): MonthRow[] {
  const paid = new Map<number, number>();
  const received = new Map<number, number>();
  for (const c of result.cashflows) {
    if (c.amount < 0) paid.set(c.month, -c.amount);
    else if (c.amount > 0) received.set(c.month - 1, (received.get(c.month - 1) ?? 0) + c.amount);
  }
  return result.timeline.slice(0, -1).map((_, m) => monthRowAtOffset(m, startDate, m, { paid: paid.get(m) ?? 0, received: received.get(m) ?? 0, value: result.timeline[m + 1].value }));
}

/** The answer first: corpus, lump sum and pension in one sentence, then the three figures behind it and the rules. */
export default function NpsView({ inputs, globals, result }: CalculatorViewProps) {
  const typed = { ...defaultsFor(nps.schema), ...inputs };
  const f = figuresFor(typed, globals.taxSlabPct);
  const saving = (typed.monthlyContribution as number) > 0;
  return (
    <div className="rv-view">
      <p className="rv-headline">{headlineFor(typed)}</p>
      {saving ? <p className="rv-caption">Same return every year, before tax. Rules as of 23 Dec 2026.</p> : null}
      {saving ? (
        <dl className="rv-tiles">
          <div><dt>Paid in until you exit</dt><dd>{inr(f.paidIn)}</dd></div>
          {f.annuity > 0 ? <div><dt>Put into annuity</dt><dd>{inr(f.annuity)}</dd></div> : null}
          <div><dt>Tax on the lump sum</dt><dd>{inr(f.lumpTax)}</dd></div>
        </dl>
      ) : null}
      {saving ? <p className="rv-caption">{ANNUITY_NOTE}</p> : null}
      {saving ? <p className="rv-caption">{result.breakdown.find((b) => b.key === "lumpTax")?.note} {ASSUMPTIONS_NOTE}</p> : null}
      {saving ? <YearMonthTable ariaLabel="Contributions, payout and value by year" columns={COLUMNS} months={monthRows(result, globals.startDate)} /> : null}
    </div>
  );
}
