import { useMemo } from "react";
import { defaultsFor } from "../core/schema-validation";
import type { CalculatorViewProps } from "../core/views";
import { YearMonthTable } from "../../components/YearMonthTable";
import { inr, inrShort } from "../../lib/format";
import { monthRowAtOffset, type YearMonthColumn } from "../../lib/year-month-table";
import { PREPAY_VS_INVEST_LINK_TEXT, prepayVsInvestHref } from "../../lib/ready-made-comparisons";
import { homeLoanSchema, toLoanParams } from "./index";
import { durationText, summarizeLoan, type LoanSummary } from "./schedule";

const COLUMNS: YearMonthColumn[] = [
  { key: "emi", label: "EMI paid", kind: "flow" },
  { key: "interest", label: "Interest", kind: "flow" },
  { key: "principal", label: "Principal", kind: "flow" },
  { key: "prepayment", label: "Prepayment", kind: "flow" },
  { key: "closing", label: "Balance", kind: "balance" },
];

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
export default function HomeLoanView({ inputs, globals, result }: CalculatorViewProps) {
  const { summary, months, baselineMonths } = useMemo(() => {
    const loan = summarizeLoan(toLoanParams({ ...defaultsFor(homeLoanSchema), ...inputs }));
    const rows = loan.plan.rows.map((row) => monthRowAtOffset(row.month, globals.startDate, row.month, { emi: row.emi, interest: row.interest, principal: row.principal, prepayment: row.prepayment, closing: row.closing }));
    const baselineRows = loan.baseline.rows.map((row) => monthRowAtOffset(row.month, globals.startDate, row.month, { emi: row.emi, interest: row.interest, principal: row.principal, prepayment: row.prepayment, closing: row.closing }));
    return { summary: loan, months: rows, baselineMonths: baselineRows };
  }, [inputs, globals.startDate]);
  const { plan, baseline } = summary;
  const invests = inputs.extraGoesTo === "prepayThenInvest" || inputs.extraGoesTo === "invest";
  const shown = inputs.extraGoesTo === "invest" ? baseline : plan;
  const rows = inputs.extraGoesTo === "invest" ? baselineMonths : months;
  const figure = (key: string) => result.breakdown.find((b) => b.key === key)?.value as number;

  if (invests) {
    return (
      <div className="rv-view">
        <p className="rv-headline">
          {inputs.extraGoesTo === "invest" ? "Extra money invested, loan runs its full term" : "Extra money prepays the loan, then the freed money is invested"}:
          after {durationText(globals.horizonMonths)} you hold {inrShort(figure("corpus"))} and owe {inrShort(figure("balance"))}, a net of {inrShort(figure("netWorth"))}.
        </p>
        <dl className="rv-tiles">
          <div><dt>Loan cleared in</dt><dd>{durationText(shown.rows.length)}</dd></div>
          <div><dt>Invested in total</dt><dd>{inrShort(figure("totalInvested"))}</dd></div>
          <div><dt>Investment value</dt><dd>{inrShort(figure("corpus"))}</dd></div>
          <div><dt>Loan balance</dt><dd>{inrShort(figure("balance"))}</dd></div>
        </dl>
        <p className="rv-caption">Both choices pay out the same money every month, so the one that leaves you further ahead wins. <a href={prepayVsInvestHref()} data-track="prepay-vs-invest-link" data-section="home-loan-result">{PREPAY_VS_INVEST_LINK_TEXT}</a></p>
        <h3>Year by year</h3>
        <p className="rv-caption">The loan itself, whole term. Open a year to see its months.</p>
        <YearMonthTable ariaLabel="Loan repayment schedule" columns={COLUMNS} months={rows} />
      </div>
    );
  }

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
      <YearMonthTable ariaLabel="Loan repayment schedule" columns={COLUMNS} months={months} />
      <p className="rv-caption"><a href={prepayVsInvestHref()} data-track="prepay-vs-invest-link" data-section="home-loan-result">{PREPAY_VS_INVEST_LINK_TEXT}</a></p>
    </div>
  );
}
