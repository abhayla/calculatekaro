import type { ScenarioResult } from "../lib/car-finance";
import type { SelectedScenario } from "../lib/scenario-model";
import { inrShort } from "../lib/format";

interface BreakdownTableProps {
  /** Scenarios sorted ascending by net cost. Non-empty. */
  rows: SelectedScenario[];
  years: number;
}

/** A breakdown line: label + a getter for the per-scenario value. `neg` rows are savings. */
interface LineSpec {
  name: string;
  get: (r: ScenarioResult) => number;
  neg?: boolean;
}

/** Full TCO breakdown: columns = selected scenarios, rows grouped exactly as the mockup. */
export function BreakdownTable({ rows, years }: BreakdownTableProps) {
  const min = rows[0].result.net;

  const outflows: LineSpec[] = [
    { name: "Acquisition (ex-showroom incl. GST + road tax)", get: (r) => r.acq },
    { name: `Lease rental (${years} yrs)`, get: (r) => r.rental },
    { name: "TCS 1% (>₹10L, Sec 206C)", get: (r) => r.tcs },
    { name: "Loan interest paid", get: (r) => r.interest },
    { name: `Running costs (${years} yrs)`, get: (r) => r.opex },
    { name: "Resale tax — Sec 50 (sale > WDV)", get: (r) => r.clawback },
    { name: "Opportunity cost of capital", get: (r) => r.opp },
  ];
  const shields: LineSpec[] = [
    { name: "− Depreciation tax saved", get: (r) => r.depSaved, neg: true },
    { name: "− Interest tax saved", get: (r) => r.intSaved, neg: true },
    { name: "− Running-cost / lease tax saved", get: (r) => r.opexSaved, neg: true },
    { name: "− GST input credit", get: (r) => r.itc, neg: true },
    { name: "− TCS credited on return", get: (r) => r.tcsCredit, neg: true },
    { name: "− Resale recovered", get: (r) => r.resale, neg: true },
  ];

  const cell = (value: number, neg?: boolean) => {
    if (!value) return <span className="dash">—</span>;
    if (neg) return <span className="save-c">−{inrShort(value)}</span>;
    return inrShort(value);
  };

  const renderLine = (spec: LineSpec) => (
    <tr key={spec.name}>
      <td>{spec.name}</td>
      {rows.map((s) => (
        <td key={s.key}>{cell(spec.get(s.result), spec.neg)}</td>
      ))}
    </tr>
  );

  return (
    <table className="bd">
      <thead id="thead">
        <tr>
          <th>Component</th>
          {rows.map((s) => (
            <th key={s.key}>
              <span className="sw" style={{ background: s.color }}></span>
              {s.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody id="tbody">
        <tr className="group">
          <td colSpan={rows.length + 1}>Outflows</td>
        </tr>
        {outflows.map(renderLine)}
        <tr className="group">
          <td colSpan={rows.length + 1}>Tax shields &amp; recovery</td>
        </tr>
        {shields.map(renderLine)}
        <tr className="net">
          <td>Net cost of ownership</td>
          {rows.map((s) => (
            <td key={s.key} style={{ color: s.result.net === min ? "#047857" : "inherit" }}>
              {inrShort(s.result.net)}
            </td>
          ))}
        </tr>
      </tbody>
    </table>
  );
}
