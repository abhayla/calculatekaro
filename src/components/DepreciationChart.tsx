import { depreciationSchedule } from "../lib/car-finance";
import { deriveDepreciationChart } from "../lib/chart-geometry";
import { inr, inrGroup } from "../lib/format";
import { TrendDownIcon } from "./icons";

interface DepreciationChartProps {
  carPrice: number;
  depreciationRatePct: number;
  halfYearDepreciation: boolean;
  corpTaxRatePct: number;
}

const VALUE_COLOR = "#9d9bef";
const BENEFIT_COLOR = "#54c79f";
const YEARS = 6;

export function DepreciationChart({
  carPrice,
  depreciationRatePct,
  halfYearDepreciation,
  corpTaxRatePct,
}: DepreciationChartProps) {
  const rows = depreciationSchedule(carPrice, depreciationRatePct, YEARS, halfYearDepreciation, corpTaxRatePct);
  const chart = deriveDepreciationChart(rows);

  return (
    <section className="card depr-card">
      <div className="table-head">
        <span className="chip depr-chip" aria-hidden="true">
          <TrendDownIcon />
        </span>
        <h3>Car value over time (depreciation)</h3>
        <small>{YEARS}-year written-down value · live from engine</small>
      </div>

      <div className="legend-h">
        <div className="lg">
          <span className="sw" style={{ background: VALUE_COLOR }}></span>Car book value (closing WDV)
        </div>
        <div className="lg">
          <span className="sw" style={{ background: BENEFIT_COLOR }}></span>Company cumulative tax benefit
        </div>
      </div>

      <svg
        className="depr-svg"
        viewBox="0 0 760 250"
        width="100%"
        role="img"
        aria-label="Car closing book value declining over six years, with the company's cumulative depreciation tax benefit rising"
      >
        <defs>
          <linearGradient id="deprValueFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={VALUE_COLOR} stopOpacity="0.30" />
            <stop offset="100%" stopColor={VALUE_COLOR} stopOpacity="0.02" />
          </linearGradient>
        </defs>

        <g stroke="#ece9fb" strokeWidth="1">
          {chart.valueGridLines.map((gl, i) => (
            <line key={`g-${i}`} x1={chart.plotLeft} y1={gl.y} x2={chart.plotRight} y2={gl.y} />
          ))}
        </g>
        <g textAnchor="end" fontSize="11" fill="#9c98bd" fontWeight="600">
          {chart.valueGridLines.map((gl, i) => (
            <text key={`gl-${i}`} x={chart.plotLeft - 8} y={gl.y + 4}>
              {gl.label}
            </text>
          ))}
        </g>

        {/* Company cumulative benefit — yearly bars (right axis, contextual). */}
        {chart.points.map((p) => (
          <rect
            key={`bar-${p.row.year}`}
            x={p.bar.x}
            y={p.bar.y}
            width={p.bar.width}
            height={p.bar.height}
            fill={BENEFIT_COLOR}
            opacity="0.22"
            rx="2"
          />
        ))}

        {/* Car closing value — area + line (the asset depreciating). */}
        {chart.valueAreaPath && <path d={chart.valueAreaPath} fill="url(#deprValueFill)" />}
        <path d={chart.valueLinePath} fill="none" stroke={VALUE_COLOR} strokeWidth="2.6" strokeLinejoin="round" />

        {/* Company cumulative benefit — rising line. */}
        <path
          d={chart.cumulativeLinePath}
          fill="none"
          stroke={BENEFIT_COLOR}
          strokeWidth="2.4"
          strokeDasharray="5 3"
          strokeLinejoin="round"
        />

        {chart.points.map((p) => (
          <g key={`pt-${p.row.year}`}>
            <circle cx={p.x} cy={p.valueY} r="3.4" fill={VALUE_COLOR} />
            <circle cx={p.x} cy={p.cumulativeY} r="3" fill={BENEFIT_COLOR} />
            <text x={p.x} y={chart.plotBottom + 22} textAnchor="middle" fontSize="11" fontWeight="700" fill="#9c98bd">
              Y{p.row.year}
            </text>
          </g>
        ))}
      </svg>

      <div className="chart-note">
        An <b>individual monetizes none</b> of this depreciation — for them it is pure value loss as the car ages. The{" "}
        <b>company</b> claims it as a business expense, so its cumulative tax benefit grows to{" "}
        {inr(rows[rows.length - 1]?.cumulativeCompanyTaxSaved ?? 0)} over {YEARS} years.
      </div>

      <div className="table-scroll">
        <table className="bd depr-table">
          <thead>
            <tr>
              <th>Year</th>
              <th>Car value (closing WDV)</th>
              <th>Company tax saved (year)</th>
              <th>Cumulative company benefit</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.year}>
                <td className="depr-year">Y{row.year}</td>
                <td className="num">{inrGroup(row.closingValue)}</td>
                <td className="num save-c">−{inrGroup(row.companyTaxSaved)}</td>
                <td className="num save-c">−{inrGroup(row.cumulativeCompanyTaxSaved)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
