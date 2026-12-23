import { ResultByYear } from "../../components/ResultByYear";
import { defaultsFor } from "../core/schema-validation";
import type { CalculatorViewProps } from "../core/views";
import { inr, inrShort } from "../../lib/format";
import { breakEvenReturn, computeCashVsLoan, resolveActor, type AssetClass, type Inputs } from "../../lib/cash-vs-loan";
import { cashLoanSchema, tenureYearsOf } from "./index";

/** Both paths side by side for the chosen buyer, whichever path the card itself models: the verdict, the two corpuses and why. */
export default function CashLoanView({ inputs, globals, result: standardResult }: CalculatorViewProps) {
  const full = { ...defaultsFor(cashLoanSchema), ...inputs };
  const years = tenureYearsOf(globals);
  const engineInputs: Inputs = {
    loanAmount: full.loanAmount as number,
    loanRatePct: full.loanRatePct as number,
    tenureYears: years,
    expectedReturnPct: full.expectedReturnPct as number,
    assetClass: full.assetClass as AssetClass,
    slabPct: globals.taxSlabPct,
  };
  const actor = resolveActor(full.actor as string, globals.taxSlabPct);
  const result = computeCashVsLoan(engineInputs, actor);
  const breakEven = breakEvenReturn(engineInputs, actor);
  const lead = Math.abs(result.deltaAfterTax);
  const span = `${years} year${years === 1 ? "" : "s"}`;
  const headline = lead < 1
    ? `Cash and loan come out level after ${span}`
    : `${result.winner === "cash" ? "Paying cash" : "Taking the loan"} wins by ${inrShort(lead)} after ${span}, after tax`;

  return (
    <div className="rv-view">
      <p className="rv-headline">{headline}</p>
      <dl className="rv-tiles">
        <div><dt>Pay cash, invest the EMI as a SIP</dt><dd>{inrShort(result.corpusCashNet)}</dd></div>
        <div><dt>Take the loan, keep the cash invested</dt><dd>{inrShort(result.corpusLoanNet)}</dd></div>
        <div><dt>Break-even return</dt><dd>{Number.isFinite(breakEven) ? `${breakEven.toFixed(1)}% p.a.` : "None"}</dd></div>
        <div><dt>EMI of the loan</dt><dd>{inr(result.emi)}</dd></div>
      </dl>
      <h3>Why</h3>
      <ul className="rv-why">
        <li>Both paths put the same money to work: the cash buyer invests the EMI every month, the borrower keeps {inrShort(result.loanAmount)} invested from day one and pays the EMI.</li>
        <li>The loan costs {inrShort(result.totalInterest)} of interest over {span}.</li>
        <li>
          {result.shieldRefundTotal > 0
            ? `This buyer can set the interest off against income at ${result.incomeRatePct.toFixed(1)}%: refunds of ${inrShort(result.shieldRefundTotal)} are reinvested on the loan path.`
            : result.interestDeductible
              ? "This buyer can deduct the loan interest, but at a 0% tax rate there is no refund."
              : "This buyer cannot deduct the loan interest, so the loan path gets no tax refund."}
        </li>
        <li>Tax on the gains: {inrShort(result.taxCash)} on the cash path, {inrShort(result.taxLoan)} on the loan path.</li>
        <li>Tax uses the {globals.taxSlabPct}% income slab from Shared assumptions for individuals; firms and companies use their own rate.</li>
        <li>{Number.isFinite(breakEven) ? `Above a return of ${breakEven.toFixed(1)}% a year the loan wins; below it, cash wins.` : "The verdict does not flip at any return between 0% and 100%."}</li>
      </ul>
      <ResultByYear result={standardResult} caption="Before tax. This card only. Paid out includes the money you put into investments, not only what you spend. Open a year to see its months." />
    </div>
  );
}
