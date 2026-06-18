import { actorDepreciationSchedule, type Inputs } from "../lib/car-finance";
import type { SelectedScenario } from "../lib/scenario-model";
import { inrShort } from "../lib/format";

interface Props {
  rows: SelectedScenario[];
  inputs: Inputs;
  years: number;
}

/**
 * Year-by-year WDV depreciation for the selected depreciating actors — makes the
 * 15%/yr compounding explicit (the cumulative depreciation is large; the tax SAVED
 * on it is smaller = depreciation × the actor's tax rate).
 */
export function DepreciationSchedule({ rows, inputs, years }: Props) {
  // One column per unique depreciating actor among the selected scenarios.
  const seen = new Set<string>();
  const cols = rows.filter((s) => {
    if (!s.actor.deductsDep || s.actor.presumptive) return false;
    if (seen.has(s.actor.id)) return false;
    seen.add(s.actor.id);
    return true;
  });

  if (cols.length === 0) {
    return (
      <div className="empty">
        None of the selected buyer types depreciate the car (only business owners do). Tick a
        company / self-employed / hire scenario to see the 15%/yr schedule.
      </div>
    );
  }

  const schedules = cols.map((s) => ({
    s,
    d: actorDepreciationSchedule(s.actor, inputs, years),
  }));

  return (
    <table className="bd">
      <thead>
        <tr>
          <th>Year</th>
          {schedules.map(({ s }) => (
            <th key={s.key}>
              <span className="sw" style={{ background: s.color }}></span>
              {s.label.split(" · ")[0]}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {Array.from({ length: years }, (_, i) => (
          <tr key={i}>
            <td>Year {i + 1}{i === 0 ? " (half-rate)" : ""}</td>
            {schedules.map(({ s, d }) => (
              <td key={s.key}>{d.perYear[i] ? inrShort(d.perYear[i]) : "—"}</td>
            ))}
          </tr>
        ))}
        <tr className="net">
          <td>Total depreciation ({years} yrs)</td>
          {schedules.map(({ s, d }) => (
            <td key={s.key}>{inrShort(d.total)}</td>
          ))}
        </tr>
        <tr>
          <td>
            <small>= tax saved (× this actor’s rate)</small>
          </td>
          {schedules.map(({ s, d }) => (
            <td key={s.key} className="save-c">
              −{inrShort(d.taxSaved)}
            </td>
          ))}
        </tr>
      </tbody>
    </table>
  );
}
