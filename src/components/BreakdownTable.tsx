import type { SyntheticEvent } from "react";
import type { Inputs, ScenarioResult } from "../lib/car-finance";
import type { SelectedScenario } from "../lib/scenario-model";
import { inrShort } from "../lib/format";
import { actorTaxDna, lineExplain, type LineKey } from "../lib/breakdown-explain";

interface BreakdownTableProps {
  /** Scenarios sorted ascending by net cost. Non-empty. */
  rows: SelectedScenario[];
  years: number;
  /** The inputs the rows were computed from — drives the per-cell "why" tooltips. */
  inputs: Inputs;
}

/** A breakdown line: id + label + a getter for the per-scenario value. `neg` rows are savings. */
interface LineSpec {
  key: LineKey;
  name: string;
  get: (r: ScenarioResult) => number;
  neg?: boolean;
}

/** Full TCO breakdown. Columns = selected scenarios EXCEPT perquisite-only CTC (its line-items
 *  are all blank — the employer bears everything), so it adds no value here. Each column carries a
 *  "Tax-DNA" strip (why the whole column differs) and each cell an optional "why" tooltip. Lines are
 *  flat (no group-header rows) and reconcile to the net: outflows − shields + recovery. */
export function BreakdownTable({ rows, years, inputs }: BreakdownTableProps) {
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

  // The breakdown sits in a horizontally-scrollable wrapper, which would clip an
  // absolutely-positioned tooltip. So the tip is position:fixed and we point it at
  // the hovered dot on enter/focus (centred just above it).
  const positionTip = (e: SyntheticEvent<HTMLElement>) => {
    const host = e.currentTarget;
    const anchor = host.querySelector(".dot") ?? host;
    const r = anchor.getBoundingClientRect();
    host.style.setProperty("--tx", `${r.left + r.width / 2}px`);
    host.style.setProperty("--ty", `${r.top - 8}px`);
  };

  const lines: LineSpec[] = [
    { key: "acq", name: "Acquisition (ex-showroom incl. GST + road tax)", get: (r) => r.acq },
    { key: "rental", name: `Lease rental (${years} yrs)`, get: (r) => r.rental },
    { key: "tcs", name: "TCS 1% (>₹10L, Sec 206C)", get: (r) => r.tcs },
    { key: "interest", name: "Loan interest paid", get: (r) => r.interest },
    { key: "opex", name: `Running costs (${years} yrs)`, get: (r) => r.opex },
    { key: "commercial", name: "Commercial insurance + registration", get: (r) => r.commercial },
    { key: "clawback", name: "Resale tax — Sec 50 (sale > WDV)", get: (r) => r.clawback },
    { key: "opp", name: "Opportunity cost of capital", get: (r) => r.opp },
    { key: "depSaved", name: "− Depreciation tax saved", get: (r) => r.depSaved, neg: true },
    { key: "intSaved", name: "− Interest tax saved", get: (r) => r.intSaved, neg: true },
    { key: "opexSaved", name: "− Running-cost / lease tax saved", get: (r) => r.opexSaved, neg: true },
    { key: "itc", name: "− GST input credit (vehicle)", get: (r) => r.itc, neg: true },
    { key: "itcOpex", name: "− GST credit on running costs", get: (r) => r.itcOpex, neg: true },
    { key: "tcsCredit", name: "− TCS credited on return", get: (r) => r.tcsCredit, neg: true },
    { key: "resale", name: "− Resale recovered", get: (r) => r.resale, neg: true },
  ];

  /** A breakdown cell: the formatted value, wrapped in a "why" tooltip when one applies. */
  const cell = (spec: LineSpec, s: SelectedScenario) => {
    const value = spec.get(s.result);
    const why = lineExplain(spec.key, s.actor, s.mode, inputs, s.result, years);
    const inner = !value ? (
      <span className="dash">—</span>
    ) : spec.neg ? (
      <span className="save-c">−{inrShort(value)}</span>
    ) : (
      <>{inrShort(value)}</>
    );
    if (!why) return inner;
    return (
      <span className="why" tabIndex={0} onMouseEnter={positionTip} onFocus={positionTip}>
        {inner}
        <span className="dot" aria-hidden="true">
          i
        </span>
        <span className="tip" role="tooltip">
          {why}
        </span>
      </span>
    );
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
              <span className="dna">
                {actorTaxDna(s.actor, inputs, s.mode).map((chip, i) => (
                  <span key={i} className={chip.on ? "d" : "d no"}>
                    {chip.label}
                  </span>
                ))}
              </span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody id="tbody">
        {lines.map((spec) => (
          <tr key={spec.key}>
            <td>{spec.name}</td>
            {cols.map((s) => (
              <td key={s.key}>{cell(spec, s)}</td>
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
