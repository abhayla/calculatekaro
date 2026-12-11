import { inr } from "../../lib/format";
import type { GlobalAssumptions, InputValues } from "../core/types";
import type { CalculatorViewProps } from "../core/views";
import apartment from "./index";
import { stressInputs } from "./stress";

/** Each bad case re-runs the flat and, through whatIf, every FD or fund funded by it, so both sides keep the same cash. */
export function ResultStress({ inputs, globals, whatIf }: { inputs: InputValues; globals: GlobalAssumptions; whatIf: CalculatorViewProps["whatIf"] }) {
  const rows = stressInputs(inputs).map((c) => {
    const r = apartment.compute(c.inputs, globals);
    return { ...c, gain: r.summary.totalGain, xirr: r.summary.xirrPct, peers: whatIf(c.inputs) };
  });
  const peerNames = rows[0]?.peers.map((p) => p.name) ?? [];
  const cell = (gain: number, xirr: number, key: string) => (
    <td key={key} className={gain < 0 ? "apt-neg" : ""}>{inr(gain)} <small>{xirr.toFixed(1)}% a year</small></td>
  );
  return (
    <div className="apt-block" aria-label="What if things go wrong">
      <h3>What if things go wrong?</h3>
      <div className="ws-scroll">
        <table className="ws-table" aria-label="Stress cases">
          <thead>
            <tr><th scope="col">Case</th><th scope="col">Pre-leased apartment</th>{peerNames.map((n) => <th scope="col" key={n}>{n}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id}>
                <th scope="row">{c.label}</th>
                {cell(c.gain, c.xirr, "apt")}
                {c.peers.map((p) => cell(p.result.summary.totalGain, p.result.summary.xirrPct, p.name))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="apt-note">Gain before tax after the whole horizon, for each case. An FD or fund funded by the flat copies the flat&apos;s changed monthly cash flow, so it receives more money in the bad cases; compare the yearly return, not the rupees. Cases where the flat loses money are shown in red.</p>
    </div>
  );
}
