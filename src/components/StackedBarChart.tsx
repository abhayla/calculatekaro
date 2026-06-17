import type { StackedBarChart as StackedBarData } from "../lib/chart-geometry";
import { inrLakh } from "../lib/format";

const SEG_FILL: Record<string, { fill: string; opacity?: number }> = {
  downPrincipal: { fill: "#9d9bef" },
  interest: { fill: "#ef9bc8" },
  opportunity: { fill: "#8fd4f5" },
};

const LABEL_COLOR: Record<string, string> = {
  "s-pc": "#be185d",
  "s-pl": "#b45309",
  "s-cc": "#0369a1",
  "s-cl": "#047857",
};

export function StackedBarChart({ chart }: { chart: StackedBarData }) {
  return (
    <section className="chart-card">
      <h3>What drives each scenario's net cost</h3>
      <div className="csub">Component build-up per scenario · tax savings carved off the top</div>
      <div className="legend-h">
        <div className="lg">
          <span className="sw dp"></span>Down payment / principal
        </div>
        <div className="lg">
          <span className="sw int"></span>Total interest
        </div>
        <div className="lg">
          <span className="sw opp"></span>Opportunity cost
        </div>
        <div className="lg">
          <span className="sw tax"></span>Tax savings (notched, reduces cost)
        </div>
      </div>
      <svg
        className="stack-svg"
        viewBox="0 0 760 380"
        width="100%"
        role="img"
        aria-label="Stacked bar chart of net effective cost components per scenario"
      >
        <defs>
          <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill="#ffffff" />
            <rect width="3" height="6" fill="#54c79f" />
          </pattern>
        </defs>

        <g stroke="#ece9fb" strokeWidth="1">
          {chart.gridLines.map((gl, i) => (
            <line
              key={`g-${i}`}
              x1="70"
              y1={gl.y}
              x2="730"
              y2={gl.y}
              stroke={i === chart.gridLines.length - 1 ? "#ddd8f5" : undefined}
            />
          ))}
        </g>
        <g textAnchor="end" fontSize="11" fill="#9c98bd" fontWeight="600">
          {chart.gridLines.map((gl, i) => (
            <text key={`gl-${i}`} x="60" y={gl.y + 4}>
              {gl.label}
            </text>
          ))}
        </g>

        {chart.bars.map((bar) => {
          const cx = bar.x + bar.width / 2;
          const labelColor = LABEL_COLOR[bar.meta.cssClass];
          return (
            <g key={bar.meta.key}>
              {bar.segments.map((seg) => {
                const style = SEG_FILL[seg.label];
                return (
                  <rect
                    key={seg.label}
                    x={bar.x}
                    y={seg.y}
                    width={bar.width}
                    height={seg.height}
                    fill={style.fill}
                    opacity={style.opacity}
                  />
                );
              })}
              {bar.taxNotch && (
                <>
                  <rect
                    x={bar.x}
                    y={bar.taxNotch.y}
                    width={bar.width}
                    height={bar.taxNotch.height}
                    fill="url(#hatch)"
                    stroke="#54c79f"
                    strokeWidth="1.2"
                  />
                  <line
                    x1={bar.x - 6}
                    y1={bar.netLineY}
                    x2={bar.x + bar.width + 6}
                    y2={bar.netLineY}
                    stroke="#54c79f"
                    strokeWidth="2"
                    strokeDasharray="4 3"
                  />
                </>
              )}
              {bar.isWinner && (
                <rect
                  x={bar.x - 2}
                  y={chart.plotTop}
                  width={bar.width + 4}
                  height={chart.plotBottom - chart.plotTop}
                  fill="none"
                  stroke="#54c79f"
                  strokeWidth="1.5"
                  opacity="0.55"
                  rx="3"
                />
              )}
              <text x={cx} y={bar.grossTop - 9} textAnchor="middle" fontSize="13" fontWeight="800" fill={labelColor}>
                {bar.isWinner ? "★ " : ""}
                {inrLakh(bar.netCost, 2)}
              </text>
              <text x={cx} y="352" textAnchor="middle" fontSize="12" fontWeight="800" fill={labelColor}>
                {bar.meta.group === "PERSON" ? "Person" : "Company"}
              </text>
              <text x={cx} y="368" textAnchor="middle" fontSize="11" fontWeight="600" fill="#9c98bd">
                {bar.meta.financing === "cash" ? "Cash" : "Loan"}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="chart-note">
        Each bar stacks down payment + principal + interest + opportunity cost. The <b>hatched green notch</b> is tax
        savings carved off the top — the dashed line marks the resulting net effective cost. Lower bar = cheaper.{" "}
        <b>Company · Loan</b> wins.
      </div>
    </section>
  );
}
