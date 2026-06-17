import { useCallback, useMemo, useState } from "react";
import { DEFAULT_INPUTS, type Inputs } from "./lib/car-finance";
import { DEFAULT_ON, selectedScenarios } from "./lib/scenario-model";
import { useDebouncedValue } from "./hooks/useDebouncedValue";
import { InputPanel } from "./components/InputPanel";
import { KpiTiles } from "./components/KpiTiles";
import { RankList } from "./components/RankList";
import { ScenarioCards } from "./components/ScenarioCards";
import { CumulativeChart } from "./components/CumulativeChart";
import { BreakdownTable } from "./components/BreakdownTable";

export function App() {
  const [inputs, setInputs] = useState<Inputs>(DEFAULT_INPUTS);
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set(DEFAULT_ON));

  // Debounce recompute ~200ms so typing doesn't thrash the engine.
  const debInputs = useDebouncedValue(inputs, 200);

  const onInputChange = useCallback((patch: Partial<Inputs>) => {
    setInputs((prev) => ({ ...prev, ...patch }));
  }, []);

  const onToggle = useCallback((key: string, checked: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(key);
      else next.delete(key);
      return next;
    });
  }, []);

  const onClearAll = useCallback(() => setSelected(new Set()), []);

  // Selected scenarios, sorted ascending by net cost (winner first).
  const rows = useMemo(() => {
    const list = selectedScenarios(debInputs, selected);
    list.sort((a, b) => a.result.net - b.result.net);
    return list;
  }, [debInputs, selected]);

  const has = rows.length > 0;
  // Floor to 1 so displayed horizon == the horizon the engine computes with
  // (computeScenario floors holdYears at 1); otherwise labels could read "0 yrs".
  const effYears = Math.max(1, debInputs.years);
  const horizon = Math.max(effYears, 6);
  const countLabel = `${rows.length} scenario${rows.length === 1 ? "" : "s"}`;

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          <div className="logo" aria-hidden="true">
            🚗
          </div>
          <div>
            <h1>
              Car Buy Calculator <span style={{ fontSize: 14, color: "var(--violet)" }}>v2</span>
            </h1>
            <p>
              Net after-tax <b>cost of owning + running</b> a car — India, FY25-26
            </p>
          </div>
        </div>
        <div className="head-pills">
          <span className="ctx-pill">🇮🇳 INR · after-tax TCO</span>
          <span className="ctx-pill" data-testid="pill-count">
            {countLabel}
          </span>
          <span className="live">
            <span className="dot"></span> Live
          </span>
        </div>
      </header>

      <div className="grid">
        <InputPanel
          inputs={inputs}
          selected={selected}
          onInputChange={onInputChange}
          onToggle={onToggle}
          onClearAll={onClearAll}
        />

        <main className="main">
          <KpiTiles rows={rows} years={effYears} nominalRatePct={debInputs.ratePct} />

          <div className="chart-card">
            <div className="sec-title" style={{ marginBottom: 16 }}>
              <h3>Ranked by net cost of ownership</h3>
              <small>acquisition + running − tax shields − resale</small>
              <span className="line"></span>
            </div>
            {has ? (
              <RankList rows={rows} years={effYears} />
            ) : (
              <div className="callout" data-testid="insight">
                Tick scenarios on the left to compare.
              </div>
            )}
          </div>

          <div>
            <div className="sec-title" style={{ marginBottom: 16 }}>
              <h3>Scenario cards</h3>
              <small>only what you checked</small>
              <span className="line"></span>
            </div>
            {has ? (
              <ScenarioCards rows={rows} years={effYears} />
            ) : (
              <div className="empty">Select scenarios to compare.</div>
            )}
          </div>

          <div className="chart-card">
            <div className="sec-title" style={{ marginBottom: 6 }}>
              <h3>Cumulative cost vs years owned</h3>
              <small>running costs pile up; resale recovers at exit</small>
              <span className="line"></span>
            </div>
            <div className="csub">
              Each line = total net spend if you sell at that year. Where lines cross, the cheaper
              choice flips.
            </div>
            {has ? (
              <CumulativeChart rows={rows} inputs={debInputs} horizon={horizon} />
            ) : (
              <svg
                id="line"
                className="line-svg"
                width="100%"
                height="250"
                viewBox="0 0 760 250"
                preserveAspectRatio="xMidYMid meet"
              >
                <text
                  x="380"
                  y="125"
                  textAnchor="middle"
                  fill="#9c98bd"
                  fontSize="14"
                  fontWeight="700"
                >
                  Select scenarios to compare
                </text>
              </svg>
            )}
          </div>

          <div className="chart-card table-scroll">
            <div className="sec-title" style={{ marginBottom: 16 }}>
              <h3>Full TCO breakdown</h3>
              <small>columns = your selected scenarios · over the hold period</small>
              <span className="line"></span>
            </div>
            {has ? (
              <BreakdownTable rows={rows} years={effYears} />
            ) : (
              <div className="empty">Select scenarios to compare.</div>
            )}
            <div className="flag">
              ⚠ Mockup-level figures for G1 layout sign-off. Running-cost curves, perquisite rules
              (draft 2026), depreciation blocks, GST ITC eligibility and business STCG-on-exit are
              modeled simply here — the TDD build implements each per-actor rule precisely, with
              tests + source citations (see VALUE-AND-USE-CASES.md).
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
