import { useState } from "react";
import type { CalculatorViewProps } from "../core/views";
import { inr, inrShort } from "../../lib/format";
import type { ScenarioResult } from "../../lib/car-finance";
import { ALL_SCENARIO_KEYS, DEFAULT_ON, scenarioKey, selectedScenarios, type SelectedScenario } from "../../lib/scenario-model";
import { RankList } from "../../components/RankList";
import { CumulativeChart } from "../../components/CumulativeChart";
import { BreakdownTable } from "../../components/BreakdownTable";
import { DepreciationSchedule } from "../../components/DepreciationSchedule";
import { carEngineInputs, carTaxBands, holdYearsOf, resolveActor, resolveMode } from "./index";

const MONTHS_PER_YEAR = 12;
/** The year-by-year chart always shows at least this many years, so a short hold still shows where costs go next. */
const MIN_CHART_YEARS = 6;

/** The cost lines behind one scenario's net figure; they add up to `net` exactly. */
export function costLines(r: ScenarioResult, isEmployerCar: boolean): { label: string; value: number }[] {
  if (isEmployerCar) return [{ label: "Tax on the employer-car perquisite", value: r.net }];
  const taxSaved = r.depSaved + r.intSaved + r.opexSaved + r.itc + r.itcOpex + r.tcsCredit - r.clawback;
  return [
    { label: "Paid for the car, incl. road tax and TCS", value: r.acq + r.tcs + r.commercial },
    { label: "Lease rentals", value: r.rental },
    { label: "Loan interest", value: r.interest },
    { label: "Running costs", value: r.opex },
    { label: "Return given up on money locked in the car", value: r.opp },
    { label: "Resale value", value: -r.resale },
    { label: "Tax saved or credited back", value: -taxSaved },
  ].filter((line) => Math.abs(line.value) >= 0.5);
}

/** Car Buy result: the chosen buyer's net cost and its parts, then the same car for other buyer types (ranking, chart, breakdown, depreciation). */
export default function CarView({ inputs, globals }: CalculatorViewProps) {
  const [ticked, setTicked] = useState<ReadonlySet<string>>(() => new Set(DEFAULT_ON));
  const years = holdYearsOf(globals);
  const engineInputs = carEngineInputs(inputs, globals);
  const actor = resolveActor(inputs.actor);
  const chosenKey = scenarioKey(actor.id, resolveMode(actor, inputs.mode as string).mode);

  const all = selectedScenarios(engineInputs, new Set(ALL_SCENARIO_KEYS)).sort((a, b) => a.result.net - b.result.net);
  const chosen = all.find((s) => s.key === chosenKey)!;
  const compared = all.filter((s) => s.key === chosenKey || ticked.has(s.key));
  const cheapest = compared[0];
  const span = `${years} year${years === 1 ? "" : "s"}`;
  const { gstPct } = carTaxBands(inputs);

  const toggle = (key: string, on: boolean) =>
    setTicked((prev) => {
      const next = new Set(prev);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });

  const row = (s: SelectedScenario) => (
    <li key={s.key} className={s.key === chosenKey ? "car-other chosen" : "car-other"}>
      <span className="sw" style={{ background: s.color }} aria-hidden="true"></span>
      <span className="car-other-name">
        {s.label}
        {s.key === chosenKey ? <small> (this card)</small> : null}
      </span>
      <b>{inrShort(s.result.net)}{s.key === cheapest.key ? " ★" : ""}</b>
    </li>
  );

  return (
    <div className="rv-view car-view">
      <p className="rv-headline" data-testid="car-headline">
        Net cost over {span}: {inrShort(chosen.result.net)} ({inr(Math.round(chosen.result.net / (years * MONTHS_PER_YEAR)))} a month)
      </p>
      <p className="rv-caption">
        {chosen.full}. After tax, after resale, including the return given up on money locked in the car. GST inside the price: {gstPct}%, from fuel, engine size and length.
      </p>
      <dl className="car-lines">
        {costLines(chosen.result, actor.special === "ctc").map((line) => (
          <div key={line.label}><dt>{line.label}</dt><dd>{line.value < 0 ? `−${inr(-line.value)}` : inr(line.value)}</dd></div>
        ))}
      </dl>

      <h3>Same car, other buyer types</h3>
      <ul className="car-others" data-testid="car-others">{compared.map(row)}</ul>
      <details className="car-pick">
        <summary>Add or remove buyer types ({compared.length} of {all.length} shown)</summary>
        <div className="car-pick-list">
          {all.map((s) => (
            <label key={s.key}>
              <input
                type="checkbox" aria-label={s.full} checked={s.key === chosenKey || ticked.has(s.key)} disabled={s.key === chosenKey}
                onChange={(e) => toggle(s.key, e.target.checked)}
              />
              <span>{s.full}</span>
              <b>{inrShort(s.result.net)}</b>
            </label>
          ))}
        </div>
      </details>

      <h3>Ranked by net cost</h3>
      <RankList rows={compared} years={years} />

      <h3>Cost by years owned</h3>
      <p className="rv-caption">Net cost if the car is sold after each year. Running costs pile up; resale recovers part at exit.</p>
      <div className="ws-scroll"><CumulativeChart rows={compared} inputs={engineInputs} horizon={Math.max(years, MIN_CHART_YEARS)} /></div>

      <h3>Full cost breakdown</h3>
      <div className="ws-scroll"><BreakdownTable rows={compared} years={years} inputs={engineInputs} /></div>

      <h3>Depreciation schedule (business buyers)</h3>
      <div className="ws-scroll"><DepreciationSchedule rows={compared} inputs={engineInputs} years={years} /></div>

      <p className="rv-caption">
        Planning estimates, not tax advice. GST as per the 56th GST Council reform (22 Sep 2025): 18% small car, 40% otherwise, no cess. Every buyer type pays the same
        sticker price; what differs is the tax rate, loan rate, GST credit, depreciation and, for commercial registration, insurance and registration.
      </p>
    </div>
  );
}
