import type { ReactNode } from "react";
import { inr } from "../../lib/format";
import type { ApartmentRun } from "./engine";

function Line({ label, value, sub, tone }: { label: string; value: string; sub?: ReactNode; tone?: "total" | "muted" }) {
  return (
    <div className={`apt-line${tone ? ` ${tone}` : ""}`}>
      <span>{label}{sub ? <small>{sub}</small> : null}</span>
      <span>{value}</span>
    </div>
  );
}

const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? "" : "s"}`;

/** The story from top to bottom in plain words: what the flat costs, what you pay, what you get, what is left. */
export function ResultGlance({ run, horizonYears }: { run: ApartmentRun; horizonYears: number }) {
  const p = run.params;
  const t = run.totals;
  const A = run.A;
  const loanOn = run.loan > 0;
  const instOn = p.payMode === "instalments";
  const marketEffective = (p.marketRent * (12 - p.emptyMonths)) / 12;
  return (
    <div className="apt-block" aria-label="At a glance">
      <h3>At a glance</h3>
      <h4>The flat</h4>
      <Line label="Price of the flat" value={inr(run.price)} />
      <Line label="GST and stamp duty on top" value={inr(run.gst + run.stamp)} sub={`GST ${p.gstPct}% and stamp duty with registration ${p.stampPct}%`} />
      <Line label="Total cost of the flat" value={inr(run.cost)} tone="total" />
      <h4>What you pay</h4>
      <Line label="At booking, from your own pocket" value={inr(run.own0)} sub={loanOn ? `down payment ${p.downPct}% plus GST and stamp duty` : instOn ? "10% booking amount plus GST and stamp duty" : "the whole cost"} />
      {instOn ? <Line label="Builder instalments" value={inr(t.instalments)} sub={`${inr((0.9 * run.price) / run.possession)} a month for ${run.possession} months`} /> : null}
      {loanOn ? (
        <>
          <Line label="Loan from the bank (you repay this)" value={inr(run.loan)} tone="muted" />
          <Line label="Interest-only payments while the flat is built" value={inr(t.preEmi)} sub={`first ${run.possession} months, from ${inr(A.pre[1])} rising to ${inr(A.pre[Math.min(run.possession, run.horizon)])} a month`} />
          <Line label="EMI payments" value={inr(t.emi)} sub={`${inr(run.emi)} a month × ${t.emiCount} months, starting after possession`} />
        </>
      ) : null}
      <Line label="Maintenance" value={inr(t.maintenance)} sub={`from ${inr(p.maintenance)} a month after possession`} />
      <Line label="Total you pay" value={inr(t.pay)} tone="total" />
      <h4>What you get</h4>
      {p.rentGuaranteed ? (
        <Line label="Guaranteed rent every month" value={inr(p.guaranteedRent)} sub={`for ${plural(p.guaranteeYears, "year")}${p.builderStopMonth > 0 ? `. Tested: builder stops in month ${p.builderStopMonth}` : ""}`} />
      ) : (
        <Line label="Rent you expect every month once ready" value={inr(marketEffective)} sub={`no guarantee assumed. Market rent ${inr(p.marketRent)} with ${plural(p.emptyMonths, "empty month")} a year. Starts after possession`} />
      )}
      <Line label={`Total rent over ${plural(horizonYears, "year")}`} value={inr(t.rent)} sub={p.rentGuaranteed ? `guaranteed ${inr(t.rentGuaranteed)} + market ${inr(t.rentMarket)}` : undefined} />
      {run.buyBack ? (
        <Line label={`Builder buys the flat back in month ${run.exitMonth}`} value={inr(run.saleNet)} />
      ) : (
        <>
          <Line label={`Selling the flat at year ${horizonYears}`} value={inr(run.A.val[run.exitMonth])} sub={`${inr(run.price)} growing ${p.priceGrowthPct}% a year`} />
          <Line label="Less selling cost" value={inr(-(run.A.val[run.exitMonth] - run.saleNet))} tone="muted" sub={`${p.sellingCostPct}% of the sale price`} />
        </>
      )}
      {run.loanRepaid > 0 ? <Line label="Less loan still owed to the bank" value={inr(-run.loanRepaid)} tone="muted" /> : null}
      <Line label="Cash you get from the sale" value={inr(run.proceedsNet)} />
      <Line label="Total you get" value={inr(t.rent + run.proceedsNet)} tone="total" />
      <h4>The result</h4>
      <Line label="You end ahead by" value={inr(run.gainPreTax)} tone="total" sub="total you get − total you pay, before any tax" />
      <p className="apt-note">
        Rent arrives while you are still paying, so out of your own pocket you put in <b>{inr(t.paidIn)}</b> and take back <b>{inr(t.backIn)}</b> in months when rent is more than your payments. Net <b>{inr(t.pay - t.rent)}</b> after rent. These are the amounts an FD or fund would copy.
      </p>
    </div>
  );
}
