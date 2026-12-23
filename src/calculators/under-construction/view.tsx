import { useMemo } from "react";
import { defaultsFor } from "../core/schema-validation";
import type { CalculatorViewProps } from "../core/views";
import { YearMonthTable } from "../../components/YearMonthTable";
import { inr, inrShort } from "../../lib/format";
import { monthRowAtOffset, type YearMonthColumn } from "../../lib/year-month-table";
import { monthLabel, planView, underConstructionSchema } from "./plan-input";
import type { PaymentSplit } from "./schedule";

const COLUMNS: YearMonthColumn[] = [
  { key: "loanAmount", label: "Loan", kind: "balance", yearEndKey: "closing" },
  { key: "ownToBuilder", label: "To builder (you)", kind: "flow" },
  { key: "payment", label: "To bank", kind: "flow" },
  { key: "principal", label: "Principal", kind: "flow" },
  { key: "interest", label: "Interest", kind: "flow" },
];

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
  const { parsed, plan, splits, months } = useMemo(() => {
    const view = planView({ ...defaultsFor(underConstructionSchema), ...inputs }, globals.startDate);
    const rows = view.plan.months.map((row) => monthRowAtOffset(row.month, globals.startDate, row.month - 1, {
      loanAmount: row.loanAmount, closing: row.closing, ownToBuilder: row.ownToBuilder, payment: row.payment, principal: row.principal, interest: row.interest,
    }, view.parsed.problems.length === 0 && row.month === view.parsed.params.possessionMonths + 1 ? "EMI starts" : undefined));
    return { ...view, months: rows };
  }, [inputs, globals.startDate]);

  if (parsed.problems.length > 0) return <div className="rv-view"><p className="rv-caption">Fix the highlighted fields to see the result.</p></div>;
  const { params } = parsed;
  const possession = monthLabel(globals.startDate, params.possessionMonths);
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
      <YearMonthTable ariaLabel="Payment schedule" columns={COLUMNS} months={months} />
    </div>
  );
}
