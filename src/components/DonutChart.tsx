import type { DonutData } from "../lib/chart-geometry";
import { inrLakh } from "../lib/format";

interface DonutChartProps {
  donut: DonutData;
  winnerLabel: string;
}

export function DonutChart({ donut, winnerLabel }: DonutChartProps) {
  return (
    <div className="chart-card">
      <h3>Winner cost composition</h3>
      <div className="csub">
        {winnerLabel} — how the net {inrLakh(donut.netCost, 2)} is built
      </div>
      <div className="donut-wrap">
        <svg width="176" height="176" viewBox="0 0 42 42" role="img" aria-label="Cost composition donut">
          <circle cx="21" cy="21" r="15.915" fill="transparent" stroke="#f1eefb" strokeWidth="6" />
          {donut.segments.map((seg) => (
            <circle
              key={seg.label}
              cx="21"
              cy="21"
              r="15.915"
              fill="transparent"
              stroke={seg.color}
              strokeWidth="6"
              strokeDasharray={seg.dashArray}
              strokeDashoffset={seg.dashOffset}
            />
          ))}
          <g className="donut-center">
            <text x="21" y="20" textAnchor="middle" fontSize="6.4" fontWeight="800">
              {inrLakh(donut.netCost, 2)}
            </text>
            <text x="21" y="26" textAnchor="middle" fontSize="2.7" fill="#9c98bd">
              NET COST
            </text>
          </g>
        </svg>
        <div className="legend-v">
          {donut.segments.map((seg) => (
            <div className="li" key={seg.label}>
              <span className="sw" style={{ background: seg.color }}></span>
              <span className="ln">{seg.label}</span>
              <b className="num">{inrLakh(seg.value, 2)}</b>
            </div>
          ))}
          {donut.taxShield > 0 && (
            <div className="li" style={{ borderTop: "1px dashed var(--line)", paddingTop: "9px" }}>
              <span className="sw" style={{ background: "#10b981" }}></span>
              <span className="ln">Less: tax shields</span>
              <b className="num neg">−{inrLakh(donut.taxShield, 2)}</b>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
