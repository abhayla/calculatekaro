import type { SelectedScenario } from "../lib/scenario-model";
import { inrShort } from "../lib/format";

interface ScenarioCardsProps {
  /** Scenarios sorted ascending by net cost (winner first). Non-empty. */
  rows: SelectedScenario[];
  years: number;
}

/** One card per selected scenario; the cheapest carries the ★ BEST badge. */
export function ScenarioCards({ rows, years }: ScenarioCardsProps) {
  const min = rows[0].result.net;

  return (
    <div className="scen" id="cards">
      {rows.map((s, i) => {
        const delta = s.result.net - min;
        const win = i === 0;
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
          </article>
        );
      })}
    </div>
  );
}
