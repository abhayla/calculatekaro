import { useMemo, useState } from "react";
import { addMonthsIso } from "../core/cashflow-math";
import { defaultsFor } from "../core/schema-validation";
import type { CalculatorViewProps } from "../core/views";
import { inr, inrShort, monthYear } from "../../lib/format";
import { monthLabel, planView, underConstructionSchema } from "./plan-input";
import type { PaymentSplit, ScheduleMonth } from "./schedule";

const COLUMNS = ["loanAmount", "ownToBuilder", "payment", "principal", "interest"] as const;
type Column = (typeof COLUMNS)[number];

interface DatedMonth extends ScheduleMonth {
  calendarYear: number;
  label: string;
}

/** Monthly figures that are balances (the loan outstanding) show the year-end value; the rest are summed. */
function yearValue(rows: DatedMonth[], column: Column): number {
  if (column === "loanAmount") return rows[rows.length - 1].closing;
  return rows.reduce((sum, row) => sum + row[column], 0);
}

function PlanTable({ splits, startDate }: { splits: PaymentSplit[]; startDate: string }) {
  return (
    <>
      <h3>Your payment plan</h3>
      <p className="rv-caption">What is due at each stage, and who pays it. Your upfront money is used first, then the bank pays.</p>
      <div className="ws-scroll ws-cf-scroll">
        <table className="ws-table" aria-label="Builder payment plan">
          <thead>
            <tr><th scope="col">Stage</th><th scope="col">Due</th><th scope="col">Amount due</th><th scope="col">You pay</th><th scope="col">Bank pays</th></tr>
          </thead>
          <tbody>
            {splits.map((s, i) => (
              <tr key={`${s.label}-${i}`}>
                <th scope="row">{s.label}</th>
                <td>{monthLabel(startDate, s.month)}</td>
                <td>{inr(s.amount)}</td>
                <td>{inr(s.fromOwn)}</td>
                <td>{inr(s.fromLoan)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/** Whole-purchase result: the two real costs, the builder's plan split between you and the bank, and a yearly table that opens into months. */
export default function UnderConstructionView({ inputs, globals }: CalculatorViewProps) {
  const [open, setOpen] = useState<Set<number>>(new Set());
  const { parsed, plan, splits, years } = useMemo(() => {
    const view = planView({ ...defaultsFor(underConstructionSchema), ...inputs }, globals.startDate);
    const byYear = new Map<number, DatedMonth[]>();
    for (const row of view.plan.months) {
      const iso = addMonthsIso(globals.startDate, row.month - 1);
      const calendarYear = Number(iso.slice(0, 4));
      byYear.set(calendarYear, [...(byYear.get(calendarYear) ?? []), { ...row, calendarYear, label: monthYear(iso) }]);
    }
    return { ...view, years: byYear };
  }, [inputs, globals.startDate]);

  if (parsed.problems.length > 0) return <div className="rv-view"><p className="rv-caption">Fix the highlighted fields to see the result.</p></div>;
  const { params } = parsed;
  const possession = monthLabel(globals.startDate, params.possessionMonths);
  const toggle = (year: number): void => setOpen((prev) => {
    const next = new Set(prev);
    if (next.has(year)) next.delete(year);
    else next.add(year);
    return next;
  });
  const builderPaid = plan.constructionInterest - plan.buyerInterestToPossession;
  const headline = params.hasLoan
    ? `Real cost ${inrShort(plan.costAtPossession)} by possession (${possession}) and ${inrShort(plan.costAtLoanEnd)} when the loan ends.`
    : `With no loan you pay ${inrShort(plan.costAtLoanEnd)} in all, by ${possession}.`;
  const parts = [`price ${inrShort(params.price)}`, ...(plan.stampDuty > 0 ? [`stamp duty and registration ${inrShort(plan.stampDuty)}`] : []), ...(params.hasLoan ? ["all the interest you pay"] : [])];

  return (
    <div className="rv-view">
      <p className="rv-headline">{headline}</p>
      <dl className="rv-tiles">
        {params.hasLoan ? (
          <>
            <div><dt>Real cost at possession</dt><dd>{inrShort(plan.costAtPossession)}</dd></div>
            <div><dt>Real cost when loan ends</dt><dd>{inrShort(plan.costAtLoanEnd)}</dd></div>
            <div><dt>Loan owed at possession</dt><dd>{inrShort(plan.loanAtPossession)}</dd></div>
            <div><dt>EMI after possession</dt><dd>{inr(plan.emiAfterPossession)}</dd></div>
          </>
        ) : (
          <div><dt>Real cost</dt><dd>{inrShort(plan.costAtLoanEnd)}</dd></div>
        )}
      </dl>
      <p className="rv-caption">
        Real cost = {parts.join(" + ")}.{params.hasLoan ? " EMI principal repays the price, so it is not added again." : ""}
        {builderPaid > 0 ? ` The ${inrShort(builderPaid)} of interest the builder pays before possession is left out.` : ""}
      </p>
      {parsed.planRows ? <PlanTable splits={splits} startDate={globals.startDate} /> : null}
      <h3>Year by year</h3>
      <p className="rv-caption">Whole purchase, not just the compare horizon. Open a year to see its months.</p>
      <div className="ws-scroll ws-cf-scroll">
        <table className="ws-table" aria-label="Payment schedule">
          <thead>
            <tr><th scope="col">Period</th><th scope="col">Loan</th><th scope="col">To builder (you)</th><th scope="col">To bank</th><th scope="col">Principal</th><th scope="col">Interest</th></tr>
          </thead>
          <tbody>
            {[...years.entries()].flatMap(([year, rows]) => [
              <tr key={year} className="rv-year">
                <th scope="row">
                  <button type="button" aria-expanded={open.has(year)} aria-label={`Months of ${year}`} onClick={() => toggle(year)}>{open.has(year) ? "−" : "+"}</button> {year}
                </th>
                {COLUMNS.map((column) => <td key={column}>{inr(yearValue(rows, column))}</td>)}
              </tr>,
              ...(open.has(year) ? rows.map((row) => (
                <tr key={`${year}-${row.month}`} className="rv-month">
                  <th scope="row">{row.label}{row.month === params.possessionMonths + 1 ? " · EMI starts" : ""}</th>
                  {COLUMNS.map((column) => <td key={column}>{inr(row[column])}</td>)}
                </tr>
              )) : []),
            ])}
          </tbody>
        </table>
      </div>
    </div>
  );
}
