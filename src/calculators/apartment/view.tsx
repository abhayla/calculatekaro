import { defaultsFor } from "../core/schema-validation";
import type { CalculatorViewProps } from "../core/views";
import { runApartment } from "./engine";
import { apartmentSchema, toParams } from "./params";
import { ResultChecklist } from "./ResultChecklist";
import { ResultGlance } from "./ResultGlance";
import { ResultHero } from "./ResultHero";
import { ResultMonthly } from "./ResultMonthly";
import { ResultStress } from "./ResultStress";

/** Result page for the apartment: verdict first, then the story, the bad cases, the checklist and the month-by-month table. */
export default function ApartmentView({ instanceName, inputs, globals, result, peers, showTax, whatIf }: CalculatorViewProps) {
  const full = { ...defaultsFor(apartmentSchema), ...inputs };
  const run = runApartment(toParams(full), globals);
  return (
    <div className="apt-view">
      <ResultHero run={run} instanceName={instanceName} result={result} peers={peers} showTax={showTax} />
      <ResultGlance run={run} horizonYears={globals.horizonMonths / 12} />
      <ResultStress inputs={full} globals={globals} whatIf={whatIf} />
      <ResultChecklist />
      <ResultMonthly run={run} startDate={globals.startDate} peers={peers} />
    </div>
  );
}
