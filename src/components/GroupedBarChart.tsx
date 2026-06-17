import type { GroupedBarChart as GroupedBarData } from "../lib/chart-geometry";
import { toLakhNumber } from "../lib/format";

export function GroupedBarChart({ chart }: { chart: GroupedBarData }) {
  return (
    <div className="chart-card">
      <h3>Net cost across scenarios</h3>
      <div className="csub">Grouped by ownership · INR lakh — winner highlighted</div>
      <svg
        width="100%"
        height="230"
        viewBox="0 0 520 230"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="Grouped bar chart of net cost"
      >
        <g stroke="#ece9fb" strokeWidth="1" fontSize="9" fill="#9c98bd">
          {chart.gridLines.map((gl, i) => (
            <line
              key={`grid-${i}`}
              x1="54"
              y1={gl.y}
              x2="510"
              y2={gl.y}
              stroke={i === 0 ? "#ddd8f5" : undefined}
              strokeDasharray={i === 0 ? undefined : "3 4"}
            />
          ))}
          {chart.gridLines.map((gl, i) => (
            <text key={`lbl-${i}`} x="48" y={gl.y + 3} textAnchor="end">
              {gl.label}
            </text>
          ))}
        </g>

        <g>
          {chart.bars.map((bar) => (
            <rect
              key={bar.meta.key}
              x={bar.x}
              y={bar.y}
              width={bar.width}
              height={bar.height}
              rx="5"
              fill={bar.meta.color}
            />
          ))}
          {chart.bars
            .filter((b) => b.isWinner)
            .map((bar) => (
              <rect
                key={`${bar.meta.key}-stroke`}
                x={bar.x}
                y={bar.y}
                width={bar.width}
                height={bar.height}
                rx="5"
                fill="none"
                stroke="#047857"
                strokeWidth="1.5"
              />
            ))}
          <g fontSize="11" fontWeight="800" textAnchor="middle" fill="#1a1442">
            {chart.bars.map((bar) => (
              <text
                key={`val-${bar.meta.key}`}
                x={bar.x + bar.width / 2}
                y={bar.y - 6}
                fill={bar.isWinner ? "#047857" : undefined}
              >
                {toLakhNumber(bar.netCost, 2)}
                {bar.isWinner ? " ★" : ""}
              </text>
            ))}
          </g>
        </g>

        <g fontSize="11" fontWeight="700" fill="#5c5980" textAnchor="middle">
          <text x="146" y="220">
            PERSON
          </text>
          <text x="368" y="220">
            COMPANY
          </text>
        </g>
        <g fontSize="9" fill="#5c5980">
          <rect x="96" y="6" width="9" height="9" rx="2" fill="#fb7185" />
          <text x="109" y="14">
            cash
          </text>
          <rect x="150" y="6" width="9" height="9" rx="2" fill="#f59e0b" />
          <text x="163" y="14">
            loan
          </text>
        </g>
      </svg>
    </div>
  );
}
