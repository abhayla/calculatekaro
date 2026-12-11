import { inr } from "../../lib/format";
import type { GlobalAssumptions, InputValues } from "../core/types";
import { stressCases } from "./stress";

export function ResultStress({ inputs, globals }: { inputs: InputValues; globals: GlobalAssumptions }) {
  const cases = stressCases(inputs, globals);
  return (
    <div className="apt-block" aria-label="What if things go wrong">
      <h3>What if things go wrong?</h3>
      <div className="ws-scroll">
        <table className="ws-table" aria-label="Stress cases">
          <thead>
            <tr><th scope="col">Case</th><th scope="col">Gain before tax</th><th scope="col">Yearly return</th></tr>
          </thead>
          <tbody>
            {cases.map((c) => (
              <tr key={c.id}>
                <th scope="row">{c.label}</th>
                <td className={c.totalGain < 0 ? "apt-neg" : ""}>{inr(c.totalGain)}</td>
                <td className={c.totalGain < 0 ? "apt-neg" : ""}>{c.xirrPct.toFixed(1)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="apt-note">Each case changes only what it says and re-runs the whole flat. Cases where the flat loses money are shown in red.</p>
    </div>
  );
}
