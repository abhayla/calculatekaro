import type { SelectedScenario } from "../lib/scenario-model";
import { inrShort } from "../lib/format";
import { actorTaxRate, actorLoanRatePct, type Inputs } from "../lib/car-finance";

interface ScenarioCardsProps {
  /** Scenarios sorted ascending by net cost (winner first). Non-empty. */
  rows: SelectedScenario[];
  years: number;
  inputs: Inputs;
}

/** One card per selected scenario; the cheapest carries the ★ BEST badge.
 *  Each card surfaces the actor's OWN tax rate + loan rate (round-2 feedback). */
export function ScenarioCards({ rows, years, inputs }: ScenarioCardsProps) {
  const min = rows[0].result.net;

  return (
    <div className="scen" id="cards">
      {rows.map((s, i) => {
        const delta = s.result.net - min;
        const win = i === 0;
        const taxPct = (actorTaxRate(s.actor, inputs) * 100).toFixed(s.actor.taxBasis === "corp" ? 2 : 0);
        const loanPct = actorLoanRatePct(s.actor, inputs).toFixed(1);
        const isLoan = s.mode === "loan";
        return (
          <article className={`scard ${win ? "win" : ""}`} key={s.key}>
            <div className="bar" style={{ background: s.color }}></div>
            {win ? <span className="best-badge">★ BEST</span> : null}
            <span className="stag">
              <span
                className="sw"
                style={{ width: 9, height: 9, borderRadius: 2, background: s.color, display: "inline-block" }}
              ></span>
              {s.modeLabel}
            </span>
            <h4>{s.actor.name}</h4>
            <div className="sml">{s.result.note || `net cost of ownership · ${years} yrs`}</div>
            <div className="big num">{inrShort(s.result.net)}</div>
            <div className={`delta ${win ? "best" : "up"}`}>
              {win ? "cheapest option" : `+${inrShort(delta)} vs best`}
            </div>
            <div className="actor-meta">
              <span className="am">
                Tax <b>{taxPct}%</b>
              </span>
              {isLoan ? (
                <span className="am">
                  Interest <b>{loanPct}%</b>
                </span>
              ) : null}
              {s.actor.gstItc ? (
                <span className="am">
                  GST ITC <b>full</b>
                </span>
              ) : null}
              {s.actor.deductsDep ? (
                <span className="am">
                  Depr <b>{Math.round(s.actor.dep * 100)}%</b>
                </span>
              ) : null}
              {s.result.commercial > 0 ? (
                <span className="am">
                  Ins <b>+commercial</b>
                </span>
              ) : null}
            </div>
          </article>
        );
      })}
    </div>
  );
}
