import { defaultsFor } from "../core/schema-validation";
import { GST_FINANCIAL_SERVICES } from "../core/gst-constants";
import type { CalculatorViewProps } from "../core/views";
import { YearMonthTable } from "../../components/YearMonthTable";
import { monthsFromResult, type YearMonthColumn } from "../../lib/year-month-table";
import noCostEmi, { captionFor, countedMonths, gstNoteFor, headlineFor } from "./index";
import { rupeesText } from "./format";

const COLUMNS: YearMonthColumn[] = [
  { key: "out", label: "Paid in the year", kind: "flow" },
  { key: "value", label: "Still to pay", kind: "balance" },
];

/** The answer first: one sentence, what it is made of, the rule it rests on, then what is paid and still owed by year. */
export default function NoCostEmiView({ inputs, result }: CalculatorViewProps) {
  const typed = { ...defaultsFor(noCostEmi.schema), ...inputs };
  const breakdownValue = (key: string) => Number(result.breakdown.find((b) => b.key === key)?.value ?? 0);
  const planMonths = countedMonths(typed.months as number);
  const rows = monthsFromResult(result, { inLabel: null, valueSign: -1, skipExit: true }).slice(0, Math.min(result.horizonMonths, planMonths) + 1);
  return (
    <div className="rv-view">
      <p className="rv-headline">{headlineFor(typed)}</p>
      <p className="rv-caption">{captionFor(typed)}</p>
      <p className="rv-caption">{gstNoteFor(typed)}</p>
      <dl className="rv-tiles">
        <div><dt>Discount you give up</dt><dd>{rupeesText(breakdownValue("discountGivenUp"))}</dd></div>
        <div><dt>GST on the interest</dt><dd>{rupeesText(breakdownValue("gstInterest"))}</dd></div>
        <div><dt>Fee with GST</dt><dd>{rupeesText(breakdownValue("feeWithGst"))}</dd></div>
      </dl>
      <YearMonthTable ariaLabel="Paid and still to pay by year" columns={COLUMNS} months={rows} />
      <p className="rv-caption">GST rule: {GST_FINANCIAL_SERVICES.notes}. Figures are planning-grade.</p>
    </div>
  );
}
