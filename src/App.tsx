import { useCallback, useMemo, useState } from "react";
import { DEFAULT_INPUTS, type Inputs } from "./lib/car-finance";
import { DEFAULT_ON, selectedScenarios } from "./lib/scenario-model";
import { INITIAL_CAR, deriveInputsFromCar, type CarSelection } from "./lib/car-selection";
import { useDebouncedValue } from "./hooks/useDebouncedValue";
import { Nav } from "./components/Nav";
import { HomeGrid } from "./components/HomeGrid";
import { InputPanel } from "./components/InputPanel";
import { ScenarioSelector } from "./components/ScenarioSelector";
import { KpiTiles } from "./components/KpiTiles";
import { RankList } from "./components/RankList";
import { ScenarioCards } from "./components/ScenarioCards";
import { CumulativeChart } from "./components/CumulativeChart";
import { BreakdownTable } from "./components/BreakdownTable";
import { DepreciationSchedule } from "./components/DepreciationSchedule";

/** Defaults: GST derived from the initial car specs. Per-actor override maps start EMPTY —
 *  each per-actor field DISPLAYS the resolved default (basis tax / base+premium rate / common
 *  price) and only stores an override when the user edits it, so the global price/rate fields
 *  still drive every non-overridden actor. */
const INITIAL_INPUTS: Inputs = {
  ...DEFAULT_INPUTS,
  ...deriveInputsFromCar(INITIAL_CAR),
};

export function App() {
  const [view, setView] = useState<string>("car");
  const [inputs, setInputs] = useState<Inputs>(INITIAL_INPUTS);
  const [car, setCar] = useState<CarSelection>(INITIAL_CAR);
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set(DEFAULT_ON));

  const debInputs = useDebouncedValue(inputs, 200);

  const onInputChange = useCallback((patch: Partial<Inputs>) => {
    setInputs((prev) => ({ ...prev, ...patch }));
  }, []);

  // A car-spec change (fuel / cc / length) re-derives the GST band. The user can
  // still override GST% directly (that is a plain onInputChange on gstPct).
  const onCarChange = useCallback((next: CarSelection) => {
    setCar(next);
    setInputs((prev) => ({ ...prev, ...deriveInputsFromCar(next) }));
  }, []);

  const onActorTaxChange = useCallback((actorId: string, pct: number) => {
    setInputs((prev) => ({ ...prev, actorTaxPct: { ...prev.actorTaxPct, [actorId]: pct } }));
  }, []);

  const onActorRateChange = useCallback((actorId: string, pct: number) => {
    setInputs((prev) => ({ ...prev, actorRatePct: { ...prev.actorRatePct, [actorId]: pct } }));
  }, []);

  const onActorPriceChange = useCallback((actorId: string, priceVal: number) => {
    setInputs((prev) => ({ ...prev, actorPrice: { ...prev.actorPrice, [actorId]: priceVal } }));
  }, []);

  const onActorLoanChange = useCallback((actorId: string, amt: number) => {
    setInputs((prev) => ({ ...prev, actorLoan: { ...prev.actorLoan, [actorId]: amt } }));
  }, []);

  const onActorBizChange = useCallback((actorId: string, pct: number) => {
    setInputs((prev) => ({ ...prev, actorBizPct: { ...prev.actorBizPct, [actorId]: pct } }));
  }, []);

  const onToggle = useCallback((key: string, checked: boolean) => {
    setSelected((prev) => {
      const nextSet = new Set(prev);
      if (checked) nextSet.add(key);
      else nextSet.delete(key);
      return nextSet;
    });
  }, []);

  const onClearAll = useCallback(() => setSelected(new Set()), []);

  const rows = useMemo(() => {
    const list = selectedScenarios(debInputs, selected);
    list.sort((a, b) => a.result.net - b.result.net);
    return list;
  }, [debInputs, selected]);

  const has = rows.length > 0;
  const effYears = Math.max(1, debInputs.years);
  const horizon = Math.max(effYears, 6);
  const countLabel = `${rows.length} scenario${rows.length === 1 ? "" : "s"}`;

  if (view === "home") {
    return (
      <div className="shell">
        <Nav current="home" onNavigate={setView} />
        <HomeGrid onOpen={setView} />
      </div>
    );
  }

  return (
    <div className="shell">
      <Nav current="car" onNavigate={setView} />

      <div className="crumb">
        <button onClick={() => setView("home")}>Calculators</button> › Car Buy
      </div>

      <header className="topbar">
        <div className="brand">
          <div className="logo" aria-hidden="true">
            🚗
          </div>
          <div>
            <h1>Car Cost Calculator (India)</h1>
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

      <details className="sec" open>
        <summary className="sec-sum">
          1 · Your car &amp; loan
          <span className="sectag">GST &amp; road-tax auto-derived</span>
          <span className="caret">▾</span>
        </summary>
        <div className="sec-body">
          <InputPanel
            inputs={inputs}
            car={car}
            onInputChange={onInputChange}
            onCarChange={onCarChange}
          />
        </div>
      </details>

      <details className="sec" open style={{ marginTop: 18 }}>
        <summary className="sec-sum">
          2 · Compare buyer types
          <span className="sectag" style={{ background: "#f1eefb", color: "var(--ink-soft)" }}>
            {countLabel} selected
          </span>
          <span className="caret">▾</span>
        </summary>
        <div className="sec-body">
          <ScenarioSelector
            inputs={inputs}
            selected={selected}
            onToggle={onToggle}
            onClearAll={onClearAll}
            onActorTaxChange={onActorTaxChange}
            onActorRateChange={onActorRateChange}
            onActorPriceChange={onActorPriceChange}
            onActorLoanChange={onActorLoanChange}
            onActorBizChange={onActorBizChange}
            onInputChange={onInputChange}
          />
        </div>
      </details>

      <main className="main">
        <KpiTiles rows={rows} years={effYears} nominalRatePct={debInputs.ratePct} />

        <details className="sec" open>
          <summary className="sec-sum">
            3 · Ranked by net cost of ownership
            <small>acquisition + running − tax shields − resale</small>
            <span className="caret">▾</span>
          </summary>
          <div className="sec-body">
            {has ? (
              <RankList rows={rows} years={effYears} />
            ) : (
              <div className="callout" data-testid="insight">
                Tick scenarios above to compare.
              </div>
            )}
          </div>
        </details>

        <details className="sec" open>
          <summary className="sec-sum">
            4 · Scenario detail
            <span className="sectag" style={{ background: "#f1eefb", color: "var(--ink-soft)" }}>
              per-actor tax &amp; interest
            </span>
            <span className="caret">▾</span>
          </summary>
          <div className="sec-body">
            {has ? (
              <ScenarioCards rows={rows} years={effYears} inputs={debInputs} />
            ) : (
              <div className="empty">Select scenarios to compare.</div>
            )}
          </div>
        </details>

        <details className="sec" open>
          <summary className="sec-sum">
            5 · Cumulative cost vs years owned
            <small>running costs pile up; resale recovers at exit</small>
            <span className="caret">▾</span>
          </summary>
          <div className="sec-body">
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
                <text x="380" y="125" textAnchor="middle" fill="#9c98bd" fontSize="14" fontWeight="700">
                  Select scenarios to compare
                </text>
              </svg>
            )}
          </div>
        </details>

        <details className="sec">
          <summary className="sec-sum">
            6 · Full TCO breakdown
            <small>columns = selected scenarios · over the hold period</small>
            <span className="caret">▾</span>
          </summary>
          <div className="sec-body table-scroll">
            {has ? (
              <BreakdownTable rows={rows} years={effYears} inputs={debInputs} />
            ) : (
              <div className="empty">Select scenarios to compare.</div>
            )}
            <div className="flag">
              ⚠ Planning-grade estimates, India FY 2025-26. GST per the 56th GST Council reform
              (22 Sep 2025) — compensation cess abolished; 18% small / 40% large. Ex-showroom price
              <b> defaults the same for every buyer type</b> (the honest finding) — editable per actor
              if you have a real delta; what genuinely differs is the tax rate, loan rate, GST
              input-credit, depreciation and (for commercial/yellow-board actors) insurance &amp;
              registration — all editable per actor above. Rates are editable estimates. Not tax advice.
            </div>
          </div>
        </details>

        <details className="sec">
          <summary className="sec-sum">
            7 · Depreciation schedule (15%/yr WDV)
            <small>per-year, not once — total is large; tax saved = total × rate</small>
            <span className="caret">▾</span>
          </summary>
          <div className="sec-body table-scroll">
            <label className="rate-fld" style={{ marginBottom: 12 }}>
              <input
                type="checkbox"
                aria-label="Car used 180 days or more in year 1"
                checked={inputs.firstYearFullDep}
                onChange={(e) => onInputChange({ firstYearFullDep: e.target.checked })}
              />
              Car used ≥180 days in year 1 (full year-1 depreciation; else half-rate)
            </label>
            {has ? (
              <DepreciationSchedule rows={rows} inputs={debInputs} years={effYears} />
            ) : (
              <div className="empty">Select scenarios to compare.</div>
            )}
          </div>
        </details>
      </main>
    </div>
  );
}
