import { defaultsFor } from "../core/schema-validation";
import type { CalculatorViewProps } from "../core/views";
import { inrShort } from "../../lib/format";
import swp, { headlineFor, moneyLasts } from "./index";

/** The answer first: how long the money lasts, then what was withdrawn and the tax on the gain. */
export default function SwpView({ inputs, globals, result }: CalculatorViewProps) {
  const lasts = moneyLasts({ ...defaultsFor(swp.schema), ...inputs }, globals);
  const tax = result.breakdown.find((b) => b.key === "tax");
  const withdrawn = result.breakdown.find((b) => b.key === "totalWithdrawn");
  const hasInvestment = lasts.kind !== "noInvestment";
  return (
    <div className="rv-view">
      <p className="rv-headline">{headlineFor(lasts)}</p>
      {hasInvestment ? <p className="rv-caption">Same return every year; before tax.</p> : null}
      {hasInvestment ? (
        <dl className="rv-tiles">
          <div><dt>Total withdrawn</dt><dd>{inrShort(Number(withdrawn?.value ?? 0))}</dd></div>
          <div><dt>Tax on the gain</dt><dd>{inrShort(Number(tax?.value ?? 0))}</dd></div>
        </dl>
      ) : null}
      {hasInvestment && tax?.note ? <p className="rv-caption">{tax.note}</p> : null}
      {result.warnings.map((w) => <p key={w} className="rv-caption" role="status">{w}</p>)}
    </div>
  );
}
