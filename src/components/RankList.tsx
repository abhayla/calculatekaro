import type { SelectedScenario } from "../lib/scenario-model";
import { inr, inrShort } from "../lib/format";

interface RankListProps {
  /** Scenarios sorted ascending by net cost (winner first). Non-empty. */
  rows: SelectedScenario[];
  years: number;
}

/** Horizontal "ranked by net cost" bars + the insight callout, per the mockup. */
export function RankList({ rows, years }: RankListProps) {
  const min = rows[0].result.net;
  const max = rows[rows.length - 1].result.net;
  const winner = rows[0];

  // Bars are scaled from min(0, cheapest) so a negative net cost still renders.
  const lo = Math.min(0, min);
  const span = Math.max(1, max - lo);

  const insightTail =
    winner.actor.special === "ctc"
      ? "The employer-provided car wins because the company buys AND runs it — you pay tax only on a fixed monthly perquisite."
      : winner.result.intSaved > 0
        ? `Its loan interest is set off against income, so the effective rate is ${winner.result.effRatePct.toFixed(
            1,
          )}%, and depreciation + running-cost deductions cut the rest.`
        : "";

  return (
    <>
      <div className="ranks">
        {rows.map((s, i) => {
          const w = Math.max(6, ((s.result.net - lo) / span) * 100);
          return (
            <div className="rankrow" key={s.key}>
              <div className="rlabel">
                <span className="sw" style={{ background: s.color }}></span>
                {s.label}
                {i === 0 ? <span className="wintag">CHEAPEST</span> : null}
              </div>
              <div className="rbar-track">
                <div
                  className={`rbar num ${i === 0 ? "win" : ""}`}
                  style={{ width: `${w}%`, background: s.color }}
                >
                  {inrShort(s.result.net)}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="callout" data-testid="insight">
        Cheapest to own over {years} yrs: <b>{winner.full}</b> at <b>{inr(winner.result.net)}</b> —{" "}
        <b>{inrShort(max - min)}</b> less than the costliest. {insightTail}
      </div>
    </>
  );
}
