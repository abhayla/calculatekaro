import { inr } from "../../lib/format";
import type { CalculatorViewProps } from "../core/views";
import type { ApartmentRun } from "./engine";

function rangeText(lo: number, hi: number): string {
  if (Math.abs(hi - lo) < 1) return lo < 0 ? `pay ${inr(-lo)}` : lo > 0 ? `get ${inr(lo)}` : "pay nothing";
  if (hi <= 0) return `pay ${inr(-hi)} to ${inr(-lo)}`;
  if (lo >= 0) return `get ${inr(lo)} to ${inr(hi)}`;
  return `pay up to ${inr(-lo)} or get up to ${inr(hi)}`;
}

function bounds(values: number[]): [number, number] {
  return values.length ? [Math.min(...values), Math.max(...values)] : [0, 0];
}

/** Banks usually cap total EMIs at roughly this share of income. A rule of thumb, not a bank rule. */
const EMI_SHARE_WARN = 0.45;

export function ResultHero({ run, instanceName, result, peers, showTax }: Pick<CalculatorViewProps, "instanceName" | "result" | "peers" | "showTax"> & { run: ApartmentRun }) {
  const p = run.params;
  const tiles = [{ name: instanceName, result, self: true }, ...peers.map((x) => ({ ...x, self: false }))].sort(
    (a, b) => b.result.summary.totalGain - a.result.summary.totalGain,
  );
  const better = peers.filter((x) => x.result.summary.totalGain > result.summary.totalGain).map((x) => x.name);
  const building = bounds(run.A.net.slice(1, Math.min(run.possession, run.exitMonth) + 1));
  const after = bounds(run.A.net.slice(run.possession + 1, run.exitMonth + 1));
  const share = p.takeHome > 0 ? run.emi / p.takeHome : 0;
  const firstAfter = run.A.net[Math.min(run.possession + 1, run.horizon)];
  const atPossession = Math.min(run.possession, run.horizon);
  const paidByPossession = run.A.pay.slice(0, atPossession + 1).reduce((a, b) => a + b, 0);

  return (
    <div className="apt-block" aria-label="The short answer">
      <h3>The short answer</h3>
      <div className="apt-tiles">
        {tiles.map((t) => (
          <div key={t.name} className={`apt-tile${t.self ? " self" : ""}`}>
            <div className="apt-tn">{t.name}</div>
            <div className="apt-tv">{inr(t.result.summary.totalGain)}</div>
            <div className="apt-ts">gain before tax</div>
            <div className="apt-ts"><b>{t.result.summary.xirrPct.toFixed(1)}%</b> a year (XIRR)</div>
            {showTax ? (
              <div className="apt-ts">after tax: {inr(t.result.afterTax.summary.totalGain)} · {t.result.afterTax.summary.xirrPct.toFixed(1)}% a year</div>
            ) : null}
          </div>
        ))}
      </div>
      <p className="apt-verdict">
        {peers.length === 0
          ? "Add an FD or SIP to the workspace to see whether the flat beats putting the same money there."
          : better.length === 0
            ? `${instanceName} ends ahead of every other option.`
            : `${instanceName} is behind ${better.join(" and ")}.`}{" "}
        Figures are before tax, cashed out at the end of the horizon after selling cost and loan repayment.
      </p>
      <div className="apt-strip">
        <div><b>At booking</b>you pay {inr(run.own0)}</div>
        <div><b>Months 1 to {Math.min(run.possession, run.exitMonth)} (building)</b>each month you {rangeText(...building)}</div>
        <div><b>After possession</b>{run.possession < run.exitMonth ? `each month you ${rangeText(...after)}` : "possession is after the end of the horizon"}</div>
      </div>
      <p className="apt-note">
        <b>If the builder fails before possession:</b> by month {atPossession} you have paid {inr(paidByPossession)} from your pocket, the builder has received {inr(run.A.paidForFlat[atPossession])} in all, and you still owe the bank {inr(run.A.bal[atPossession])}. A calculator cannot price that risk; the checklist below is how you reduce it.
      </p>
      {p.takeHome > 0 && run.loan > 0 ? (
        <p className={share > EMI_SHARE_WARN ? "apt-note warn" : "apt-note"}>
          <b>Can you afford it?</b> The EMI after possession is {inr(run.emi)}, which is <b>{(share * 100).toFixed(0)}%</b> of your monthly take-home pay of {inr(p.takeHome)}.
          {firstAfter < 0 ? ` Rent does not cover it, so about ${inr(-firstAfter)} a month comes out of your pay.` : ""}
        </p>
      ) : run.loan > 0 ? (
        <p className="apt-note"><b>Can you afford it?</b> Enter your monthly take-home pay (under Advanced) to see the EMI as a share of it.</p>
      ) : null}
      <p className="apt-note">
        <b>Rent:</b>{" "}
        {p.rentGuaranteed
          ? `${inr(p.rent)} a month${p.rentStart === "possession" ? " after possession" : " from booking"}, guaranteed for ${p.guaranteeYears} years. Make sure it is in your registered agreement. After that the same rent is assumed to continue.`
          : `${inr(p.rent)} a month after possession. No builder guarantee is assumed; you find the tenants.`}
      </p>
      {firstAfter < 0 && run.loan > 0 ? (
        <p className="apt-note warn">
          <b>Read this:</b> the rent does not cover the loan and maintenance. After possession you pay about {inr(-firstAfter)} a month from your own pocket. Over the horizon {inr(run.totals.pay - run.totals.rent)} comes from your own pocket after the rent. The gain comes from the flat&apos;s value at the end and is unrealised until you sell.
        </p>
      ) : null}
    </div>
  );
}
