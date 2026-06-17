import type { ScenarioSet } from "../lib/car-finance";
import { SCENARIO_ORDER, SCENARIO_META, type ScenarioKey } from "../lib/chart-geometry";
import { inrGroup } from "../lib/format";
import { TableIcon } from "./icons";

interface BreakdownTableProps {
  set: ScenarioSet;
  winner: ScenarioKey;
  tenureMonths: number;
  corpTaxRatePct: number;
  depreciationRatePct: number;
  oppCostRatePct: number;
}

type CellKind = "num" | "save" | "dash";

function cell(value: number, kind: CellKind): { text: string; cls: string } {
  if (kind === "dash" && value === 0) return { text: "—", cls: "dash" };
  if (kind === "save") return { text: `−${inrGroup(value)}`, cls: "save-c" };
  return { text: inrGroup(value), cls: "" };
}

export function BreakdownTable({
  set,
  winner,
  tenureMonths,
  corpTaxRatePct,
  depreciationRatePct,
  oppCostRatePct,
}: BreakdownTableProps) {
  const rows: { label: string; sub?: string; pick: (k: ScenarioKey) => { text: string; cls: string } }[] = [
    {
      label: "Down payment",
      sub: "cash outflow at purchase",
      pick: (k) => cell(set[k].downPayment, "num"),
    },
    {
      label: "Monthly EMI",
      sub: `× ${tenureMonths} months`,
      pick: (k) => cell(set[k].emi, "dash"),
    },
    {
      label: "Total interest",
      pick: (k) => cell(set[k].totalInterest, "num"),
    },
    {
      label: "Depreciation tax saved",
      sub: `${depreciationRatePct}% WDV @ ${corpTaxRatePct}%`,
      pick: (k) =>
        set[k].depreciationTaxSaved > 0 ? cell(set[k].depreciationTaxSaved, "save") : cell(0, "num"),
    },
    {
      label: "Interest tax saved",
      pick: (k) => (set[k].interestTaxSaved > 0 ? cell(set[k].interestTaxSaved, "save") : cell(0, "num")),
    },
    {
      label: "Opportunity cost",
      sub: `${oppCostRatePct}% on locked capital`,
      pick: (k) => cell(set[k].opportunityCost, "num"),
    },
  ];

  return (
    <section className="card table-card">
      <div className="table-head">
        <span className="chip" aria-hidden="true">
          <TableIcon />
        </span>
        <h3>Side-by-side cost breakdown</h3>
        <small>All values in ₹ · tax shields shown as negatives</small>
      </div>
      <div className="table-scroll">
        <table className="bd">
          <thead>
            <tr>
              <th>Line item</th>
              {SCENARIO_ORDER.map((k, i) => {
                const meta = SCENARIO_META[k];
                return (
                  <th key={k} className={`h${i + 1}`}>
                    <span className="sc-pill">
                      <span className="sw" style={{ background: meta.color }}></span>
                      {meta.group === "PERSON" ? "Person" : "Company"} · {meta.financing}
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label}>
                <td>
                  {row.label}
                  {row.sub && <small>{row.sub}</small>}
                </td>
                {SCENARIO_ORDER.map((k) => {
                  const c = row.pick(k);
                  const winnerCls = k === winner ? " winner-col" : "";
                  return (
                    <td key={k} className={`${c.cls === "dash" ? "dash" : "num"} ${c.cls === "save-c" ? "save-c" : ""}${winnerCls}`.trim()}>
                      {c.text}
                    </td>
                  );
                })}
              </tr>
            ))}
            <tr className="net">
              <td>Net effective cost</td>
              {SCENARIO_ORDER.map((k) => {
                const isWin = k === winner;
                return (
                  <td key={k} className={`num${isWin ? " winner-col" : ""}`}>
                    {inrGroup(set[k].netEffectiveCost)}
                    {isWin && <span className="winbadge">★ BEST</span>}
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
