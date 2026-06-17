import { useMemo, useState } from "react";
import {
  computeScenarios,
  type Assumptions,
  type CarInputs,
} from "./lib/car-finance";
import {
  deriveDonut,
  deriveGroupedBars,
  deriveStacks,
  winnerKey,
  SCENARIO_META,
  type ScenarioKey,
} from "./lib/chart-geometry";
import { useDebouncedValue } from "./hooks/useDebouncedValue";
import { Header } from "./components/Header";
import { InputPanel } from "./components/InputPanel";
import { KpiTiles } from "./components/KpiTiles";
import { ScenarioCards } from "./components/ScenarioCards";
import { DonutChart } from "./components/DonutChart";
import { GroupedBarChart } from "./components/GroupedBarChart";
import { StackedBarChart } from "./components/StackedBarChart";
import { BreakdownTable } from "./components/BreakdownTable";
import { DepreciationChart } from "./components/DepreciationChart";

const DEFAULT_INPUTS: CarInputs = {
  carPrice: 1_750_000,
  loanAmount: 1_400_000,
  annualRatePct: 9.25,
  tenureMonths: 60,
};

const DEFAULT_ASSUMPTIONS: Assumptions = {
  corpTaxRatePct: 25.17,
  depreciationRatePct: 15,
  oppCostRatePct: 8,
  halfYearDepreciation: false,
};

export function App() {
  const [inputs, setInputs] = useState<CarInputs>(DEFAULT_INPUTS);
  const [assumptions, setAssumptions] = useState<Assumptions>(DEFAULT_ASSUMPTIONS);

  // Debounce the recompute inputs ~200ms so typing doesn't thrash the engine.
  const debInputs = useDebouncedValue(inputs, 200);
  const debAssumptions = useDebouncedValue(assumptions, 200);

  const { set, winner, donut, grouped, stacks } = useMemo(() => {
    const set = computeScenarios(debInputs, debAssumptions);
    const winner = winnerKey(set);

    // Loan principal per scenario (cash scenarios finance nothing).
    const principals: Record<ScenarioKey, number> = {
      personCash: 0,
      personLoan: debInputs.loanAmount,
      companyCash: 0,
      companyLoan: debInputs.loanAmount,
    };

    return {
      set,
      winner,
      donut: deriveDonut(set, winner, principals[winner]),
      grouped: deriveGroupedBars(set),
      stacks: deriveStacks(set, principals),
    };
  }, [debInputs, debAssumptions]);

  const winnerMeta = SCENARIO_META[winner];
  const winnerLabel = `${winnerMeta.group === "PERSON" ? "Person" : "Company"} · ${
    winnerMeta.financing === "cash" ? "Cash" : "Loan"
  }`;

  return (
    <div className="shell">
      <Header tenureMonths={inputs.tenureMonths} />
      <div className="grid">
        <InputPanel
          inputs={inputs}
          assumptions={assumptions}
          onInputChange={(patch) => setInputs((prev) => ({ ...prev, ...patch }))}
          onAssumptionChange={(patch) => setAssumptions((prev) => ({ ...prev, ...patch }))}
        />
        <main className="main">
          <KpiTiles
            set={set}
            winner={winner}
            loanAmount={debInputs.loanAmount}
            annualRatePct={debInputs.annualRatePct}
            tenureMonths={debInputs.tenureMonths}
          />
          <ScenarioCards set={set} winner={winner} />

          <div className="sec-title">
            <h3>Visual analysis</h3>
            <small>Composition of the winner · net cost across scenarios</small>
            <span className="line"></span>
          </div>
          <section className="charts">
            <DonutChart donut={donut} winnerLabel={winnerLabel} />
            <GroupedBarChart chart={grouped} />
          </section>

          <StackedBarChart chart={stacks} />

          <BreakdownTable
            set={set}
            winner={winner}
            tenureMonths={debInputs.tenureMonths}
            corpTaxRatePct={debAssumptions.corpTaxRatePct}
            depreciationRatePct={debAssumptions.depreciationRatePct}
            oppCostRatePct={debAssumptions.oppCostRatePct}
          />

          <div className="sec-title">
            <h3>Car value over time</h3>
            <small>Depreciation curve · company tax benefit by year</small>
            <span className="line"></span>
          </div>
          <DepreciationChart
            carPrice={debInputs.carPrice}
            depreciationRatePct={debAssumptions.depreciationRatePct}
            halfYearDepreciation={debAssumptions.halfYearDepreciation}
            corpTaxRatePct={debAssumptions.corpTaxRatePct}
          />

          <p className="caption">
            <b>Live engine</b> — all figures computed from your inputs.
          </p>
        </main>
      </div>
    </div>
  );
}
