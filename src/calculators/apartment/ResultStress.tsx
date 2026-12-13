import { inr } from "../../lib/format";
import type { GlobalAssumptions, InputValues } from "../core/types";
import apartment from "./index";
import { stressInputs } from "./stress";

/** Each bad case re-runs the flat alone: gain and yearly return. */
export function ResultStress({ inputs, globals }: { inputs: InputValues; globals: GlobalAssumptions }) {
  const rows = stressInputs(inputs).map((c) => {
    const r = apartment.compute(c.inputs, globals);
    return { ...c, gain: r.summary.totalGain, xirr: r.summary.xirrPct };
  });
  const cell = (gain: number, xirr: number, key: string) => (
    <td key={key} className={gain < 0 ? "apt-neg" : ""}>{inr(gain)} <small>{xirr.toFixed(1)}% a year</small></td>
  );
  return (
    <div className="apt-block" aria-label="What if things go wrong">
      <h3>What if things go wrong?</h3>
      <div className="ws-scroll">
        <table className="ws-table" aria-label="Stress cases">
          <thead>
            <tr><th scope="col">Case</th><th scope="col">Pre-leased apartment</th></tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id}>
                <th scope="row">{c.label}</th>
                {cell(c.gain, c.xirr, "apt")}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="apt-note">Gain before tax after the whole horizon, for each case. Cases where the flat loses money are shown in red.</p>
    </div>
  );
}
