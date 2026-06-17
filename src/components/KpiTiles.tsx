import type { SelectedScenario } from "../lib/scenario-model";
import { inrShort } from "../lib/format";

interface KpiTilesProps {
  /** Selected scenarios sorted ascending by net cost (winner first). Possibly empty. */
  rows: SelectedScenario[];
  years: number;
  nominalRatePct: number;
}

/**
 * The four headline tiles. With no selection every value falls back to "—",
 * mirroring the mockup's empty state.
 */
export function KpiTiles({ rows, years, nominalRatePct }: KpiTilesProps) {
  const has = rows.length > 0;
  const min = has ? rows[0].result.net : 0;
  const max = has ? rows[rows.length - 1].result.net : 0;
  const winner = has ? rows[0] : undefined;
  const costliest = has ? rows[rows.length - 1] : undefined;

  // Lowest effective interest among loan scenarios that actually got a set-off.
  const effRows = rows.filter(
    (s) => s.result.hasLoan && s.result.effRatePct < nominalRatePct,
  );
  const bestEff =
    effRows.length > 0
      ? effRows.reduce((a, b) => (a.result.effRatePct < b.result.effRatePct ? a : b))
      : undefined;

  return (
    <div className="kpis">
      <div className="kpi k-win">
        <div className="klabel">Cheapest to own</div>
        <div className="kval num" data-testid="kpi-win">
          {has ? inrShort(min) : "—"}
        </div>
        <div className="ksub">{winner ? winner.label : ""}</div>
      </div>

      <div className="kpi k-save">
        <div className="klabel">You save vs costliest</div>
        <div className="kval num" data-testid="kpi-save">
          {has ? inrShort(max - min) : "—"}
        </div>
        <div className="ksub">{costliest ? `vs ${costliest.label}` : ""}</div>
      </div>

      <div className="kpi k-cmp">
        <div className="klabel">Comparing</div>
        <div className="kval num" data-testid="kpi-cmp">
          {rows.length}
        </div>
        <div className="ksub">over {years} yrs</div>
      </div>

      <div className="kpi k-slab">
        <div className="klabel">Effective interest</div>
        <div className="kval num" data-testid="kpi-eff">
          {!has
            ? "—"
            : bestEff
              ? `${bestEff.result.effRatePct.toFixed(1)}%`
              : `${nominalRatePct.toFixed(1)}%`}
        </div>
        <div className="ksub">
          {!has
            ? "after tax set-off"
            : bestEff
              ? `vs ${nominalRatePct}% nominal (${bestEff.label.split("·")[0].trim()})`
              : "no set-off (personal)"}
        </div>
      </div>
    </div>
  );
}
