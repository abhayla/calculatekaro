import type { MetricFormat } from "../../calculators/core/comparison";
import type { DisplayTable } from "../../lib/comparison-display";
import type { RiskLevel } from "../../calculators/core/types";
import { inr } from "../../lib/format";

interface ComparisonTableProps {
  table: DisplayTable;
  /** Instance ids in column order. */
  ids: string[];
  names: Record<string, string>;
}

function formatMetric(format: MetricFormat, value: number | RiskLevel): string {
  if (typeof value === "string") return value.toUpperCase();
  switch (format) {
    case "inr":
      return inr(value);
    case "percent":
      return `${value.toFixed(2)}%`;
    case "days":
      return value === 0 ? "Instant" : `${value} d`;
    case "risk":
      return String(value);
  }
}

/** Side-by-side summary metrics with a "winner by metric" highlight. */
export function ComparisonTable({ table, ids, names }: ComparisonTableProps) {
  return (
    <>
    {table.lead ? <p className="ws-lead">{table.lead}</p> : null}
    <div className="ws-scroll">
      <table className="ws-table" aria-label="Summary metrics comparison">
        <thead>
          <tr>
            <th scope="col">Metric</th>
            {ids.map((id) => (
              <th scope="col" key={id}>
                {names[id]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row) => (
            <tr key={row.metric.key}>
              <th scope="row">{row.label}</th>
              {row.values.map((v) => {
                const win = row.winnerIds.includes(v.instanceId);
                return (
                  <td key={v.instanceId} className={win ? "win" : ""} data-metric={row.metric.key}>
                    {v.notApplicable ? "n/a" : formatMetric(row.metric.format, v.value)}
                    {win ? <span className="ws-star"> ★ best</span> : null}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    <p className="ws-sub">{table.taxNote}</p>
    </>
  );
}
