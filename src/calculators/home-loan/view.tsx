import { useMemo, useState } from "react";
import { addMonthsIso } from "../core/cashflow-math";
import { defaultsFor } from "../core/schema-validation";
import type { CalculatorViewProps } from "../core/views";
import { inr, inrShort } from "../../lib/format";
import { homeLoanSchema, toLoanParams } from "./index";
import { durationText, summarizeLoan, type LoanSummary, type ScheduleRow } from "./schedule";

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const COLUMNS = ["emi", "interest", "principal", "prepayment"] as const;

interface DatedRow extends ScheduleRow { year: number; label: string }

function headline({ plan, interestSaved, monthsSaved }: LoanSummary): string {
  const emiText = `EMI ${inr(plan.firstEmi)} a month`;
  if (plan.firstEmi <= 0) return "No loan to repay.";
  if (plan.totalPrepaid <= 0) return `${emiText}. No prepayment, so nothing is saved yet.`;
  const saving = `saves ${inrShort(interestSaved)} of interest`;
  if (monthsSaved > 0) return `${emiText}. Prepaying ends the loan ${durationText(monthsSaved)} early and ${saving}.`;
  if (plan.lastEmi < plan.firstEmi - 1) return `${emiText}, falling to ${inr(plan.lastEmi)}. Prepaying ${saving}.`;
  return `${emiText}. Prepaying ${saving}.`;
}

/** Full-life loan result: the one-line answer, four figures, and a yearly table that opens into months. */
export default function HomeLoanView({ inputs, globals }: CalculatorViewProps) {
  const [open, setOpen] = useState<Set<number>>(new Set());
  const { summary, years } = useMemo(() => {
    const loan = summarizeLoan(toLoanParams({ ...defaultsFor(homeLoanSchema), ...inputs }));
    const byYear = new Map<number, DatedRow[]>();
    for (const row of loan.plan.rows) {
      const [y, m] = addMonthsIso(globals.startDate, row.month).split("-").map(Number);
      byYear.set(y, [...(byYear.get(y) ?? []), { ...row, year: y, label: `${MONTH_NAMES[m - 1]} ${y}` }]);
    }
    return { summary: loan, years: byYear };
  }, [inputs, globals.startDate]);
  const { plan, baseline } = summary;
  const toggle = (year: number): void => setOpen((prev) => {
    const next = new Set(prev);
    if (next.has(year)) next.delete(year);
    else next.add(year);
    return next;
  });
  const total = (rows: DatedRow[], key: (typeof COLUMNS)[number]): number => rows.reduce((sum, r) => sum + r[key], 0);

  return (
    <div className="rv-view">
      <p className="rv-headline">{headline(summary)}</p>
      <dl className="rv-tiles">
        <div><dt>Loan cleared in</dt><dd>{durationText(plan.rows.length)}</dd></div>
        {plan.totalPrepaid > 0 ? (
          <>
            <div><dt>Interest without prepayment</dt><dd>{inrShort(baseline.totalInterest)}</dd></div>
            <div><dt>Interest with prepayment</dt><dd>{inrShort(plan.totalInterest)}</dd></div>
            <div><dt>Total prepaid</dt><dd>{inrShort(plan.totalPrepaid)}</dd></div>
          </>
        ) : (
          <div><dt>Total interest</dt><dd>{inrShort(plan.totalInterest)}</dd></div>
        )}
      </dl>
      <h3>Year by year</h3>
      <p className="rv-caption">Whole loan, not just the compare horizon. Open a year to see its months.</p>
      <div className="ws-scroll ws-cf-scroll">
        <table className="ws-table" aria-label="Loan repayment schedule">
          <thead>
            <tr><th scope="col">Period</th><th scope="col">EMI paid</th><th scope="col">Interest</th><th scope="col">Principal</th><th scope="col">Prepayment</th><th scope="col">Balance</th></tr>
          </thead>
          <tbody>
            {[...years.entries()].flatMap(([year, rows]) => [
              <tr key={year} className="rv-year">
                <th scope="row">
                  <button type="button" aria-expanded={open.has(year)} aria-label={`Months of ${year}`} onClick={() => toggle(year)}>{open.has(year) ? "−" : "+"}</button> {year}
                </th>
                {COLUMNS.map((key) => <td key={key}>{inr(total(rows, key))}</td>)}
                <td>{inr(rows[rows.length - 1].closing)}</td>
              </tr>,
              ...(open.has(year) ? rows.map((r) => (
                <tr key={`${year}-${r.month}`} className="rv-month">
                  <th scope="row">{r.label}</th>
                  {COLUMNS.map((key) => <td key={key}>{inr(r[key])}</td>)}
                  <td>{inr(r.closing)}</td>
                </tr>
              )) : []),
            ])}
          </tbody>
        </table>
      </div>
    </div>
  );
}
