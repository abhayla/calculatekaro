import { computeScenario, type Inputs } from "../lib/car-finance";
import type { SelectedScenario } from "../lib/scenario-model";
import { inrShort } from "../lib/format";

interface CumulativeChartProps {
  /** Scenarios sorted ascending by net cost. Non-empty. */
  rows: SelectedScenario[];
  inputs: Inputs;
  /** Horizon to plot: max(years, 6). */
  horizon: number;
}

const W = 760;
const H = 250;
const PAD_L = 58;
const PAD_R = 14;
const PAD_T = 14;
const PAD_B = 28;

/**
 * "Cumulative cost vs years owned" — one polyline per scenario, plotting the net
 * cost if sold at year y (1..horizon). Geometry ported verbatim from the mockup.
 */
export function CumulativeChart({ rows, inputs, horizon }: CumulativeChartProps) {
  const xs = Math.max(1, horizon - 1);

  // Net cost for one scenario sold at year y.
  const netAt = (s: SelectedScenario, y: number): number =>
    computeScenario(s.actor, s.mode, inputs, y).net;

  const all: number[] = [];
  for (let y = 1; y <= horizon; y++) {
    for (const s of rows) all.push(netAt(s, y));
  }
  all.push(0);
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const span = Math.max(1, hi - lo);

  const X = (y: number): number => PAD_L + ((y - 1) / xs) * (W - PAD_L - PAD_R);
  const Y = (v: number): number => PAD_T + (1 - (v - lo) / span) * (H - PAD_T - PAD_B);

  const gridlines = [0, 1, 2, 3, 4].map((i) => {
    const v = lo + (span * i) / 4;
    const yy = Y(v);
    return (
      <g key={`g${i}`}>
        <line x1={PAD_L} y1={yy} x2={W - PAD_R} y2={yy} stroke="#ece9fb" />
        <text x={PAD_L - 8} y={yy + 4} textAnchor="end" fontSize="10" fill="#9c98bd">
          {inrShort(v)}
        </text>
      </g>
    );
  });

  const xlabels = [];
  for (let y = 1; y <= horizon; y++) {
    xlabels.push(
      <text key={`x${y}`} x={X(y)} y={H - 8} textAnchor="middle" fontSize="10" fill="#9c98bd">
        {y}y
      </text>,
    );
  }

  const lines = rows.map((s) => {
    const pts: string[] = [];
    for (let y = 1; y <= horizon; y++) pts.push(`${X(y)},${Y(netAt(s, y))}`);
    const last = pts[pts.length - 1].split(",");
    return (
      <g key={s.key}>
        <polyline
          points={pts.join(" ")}
          fill="none"
          stroke={s.color}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <circle cx={last[0]} cy={last[1]} r="3.5" fill={s.color} />
      </g>
    );
  });

  return (
    <svg
      id="line"
      className="line-svg"
      width="100%"
      height="250"
      viewBox="0 0 760 250"
      preserveAspectRatio="xMidYMid meet"
    >
      {gridlines}
      {xlabels}
      {lines}
    </svg>
  );
}
