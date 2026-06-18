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

/** Full TCO breakdown. Columns = selected scenarios EXCEPT perquisite-only CTC (its line-items
 *  are all blank — the employer bears everything), so it adds no value here. Lines are flat
 *  (no group-header rows) and reconcile to the net: outflows − shields + recovery. */
export function BreakdownTable({ rows, years }: BreakdownTableProps) {
  // Drop perquisite-only actors (CTC): every component is 0, so the column is blank.
  const cols = rows.filter((s) => s.actor.special !== "ctc");
  if (cols.length === 0) {
    return (
      <div className="empty">
        The full breakdown decomposes ownership costs — pick a buyer that actually buys the car
        (the employer/CTC option has no line items, the employer bears them).
      </div>
    );
  }
  const min = Math.min(...cols.map((s) => s.result.net));

  const lines: LineSpec[] = [
    { name: "Acquisition (ex-showroom incl. GST + road tax)", get: (r) => r.acq },
    { name: `Lease rental (${years} yrs)`, get: (r) => r.rental },
    { name: "TCS 1% (>₹10L, Sec 206C)", get: (r) => r.tcs },
    { name: "Loan interest paid", get: (r) => r.interest },
    { name: `Running costs (${years} yrs)`, get: (r) => r.opex },
    { name: "Commercial insurance + registration", get: (r) => r.commercial },
    { name: "Resale tax — Sec 50 (sale > WDV)", get: (r) => r.clawback },
    { name: "Opportunity cost of capital", get: (r) => r.opp },
    { name: "− Depreciation tax saved", get: (r) => r.depSaved, neg: true },
    { name: "− Interest tax saved", get: (r) => r.intSaved, neg: true },
    { name: "− Running-cost / lease tax saved", get: (r) => r.opexSaved, neg: true },
    { name: "− GST input credit (vehicle)", get: (r) => r.itc, neg: true },
    { name: "− GST credit on running costs", get: (r) => r.itcOpex, neg: true },
    { name: "− TCS credited on return", get: (r) => r.tcsCredit, neg: true },
    { name: "− Resale recovered", get: (r) => r.resale, neg: true },
  ];

  const cell = (value: number, neg?: boolean) => {
    if (!value) return <span className="dash">—</span>;
    if (neg) return <span className="save-c">−{inrShort(value)}</span>;
    return inrShort(value);
  };

  return (
    <table className="bd">
      <thead id="thead">
        <tr>
          <th>Component</th>
          {cols.map((s) => (
            <th key={s.key}>
              <span className="sw" style={{ background: s.color }}></span>
              {s.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody id="tbody">
        {lines.map((spec) => (
          <tr key={spec.name}>
            <td>{spec.name}</td>
            {cols.map((s) => (
              <td key={s.key}>{cell(spec.get(s.result), spec.neg)}</td>
            ))}
          </tr>
        ))}
        <tr className="net">
          <td>Net cost of ownership</td>
          {cols.map((s) => (
            <td key={s.key} style={{ color: s.result.net === min ? "#047857" : "inherit" }}>
              {inrShort(s.result.net)}
            </td>
          ))}
        </tr>
      </tbody>
    </table>
  );
}
