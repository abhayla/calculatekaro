import { useLayoutEffect, useRef, useState } from "react";
import type { Comparison } from "../../calculators/core/comparison";
import { inrShort } from "../../lib/format";

export const SERIES_COLORS = ["#7b78e8", "#54c79f", "#f6a04d", "#ef6f9a", "#3fa7d6"];

const DEFAULT_W = 760;
const MIN_W = 300;
const H = 260;
const PAD_L = 64;
const PAD_R = 14;
const PAD_T = 14;
const PAD_B = 28;
const Y_TICKS = 4;

/** Overlaid month-by-month value timelines of every calculator in the Workspace. */
export function ComparisonChart({ timelines }: { timelines: Comparison["timelines"] }) {
  const figureRef = useRef<HTMLElement>(null);
  const [W, setW] = useState(DEFAULT_W);
  // Draw at the real pixel width so axis text stays 11px on phones instead of shrinking with the viewBox.
  useLayoutEffect(() => {
    const el = figureRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const measure = () => setW(Math.min(DEFAULT_W, Math.max(MIN_W, Math.round(el.clientWidth) || DEFAULT_W)));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const months = timelines[0]?.points.length ? timelines[0].points.length - 1 : 0;
  const all = timelines.flatMap((t) => t.points.map((p) => p.value));
  const lo = Math.min(0, ...all);
  const hi = Math.max(1, ...all);
  const x = (m: number) => PAD_L + (months > 0 ? (m / months) * (W - PAD_L - PAD_R) : 0);
  const y = (v: number) => PAD_T + (1 - (v - lo) / (hi - lo)) * (H - PAD_T - PAD_B);
  const ticks = Array.from({ length: Y_TICKS + 1 }, (_, i) => lo + ((hi - lo) * i) / Y_TICKS);
  const yearStep = Math.max(1, Math.ceil(months / 12 / (W < 500 ? 5 : 8)));

  return (
    <figure className="ws-chart" ref={figureRef}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Value over time for each calculator">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD_L} x2={W - PAD_R} y1={y(t)} y2={y(t)} stroke="#ece9fb" />
            <text x={PAD_L - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#5c5980">
              {inrShort(t)}
            </text>
          </g>
        ))}
        {Array.from({ length: Math.floor(months / 12) + 1 }, (_, yr) => yr)
          .filter((yr) => yr % yearStep === 0)
          .map((yr) => (
            <text key={yr} x={x(yr * 12)} y={H - 8} textAnchor="middle" fontSize="11" fill="#5c5980">
              {yr === 0 ? "Start" : `Y${yr}`}
            </text>
          ))}
        {timelines.map((t, i) => (
          <polyline
            key={t.instanceId}
            fill="none"
            stroke={SERIES_COLORS[i % SERIES_COLORS.length]}
            strokeWidth="2.5"
            points={t.points.map((p) => `${x(p.month).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ")}
          />
        ))}
      </svg>
      <figcaption className="ws-legend">
        {timelines.map((t, i) => (
          <span key={t.instanceId}>
            <i style={{ background: SERIES_COLORS[i % SERIES_COLORS.length] }} />
            {t.name}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
