import { defaultsFor } from "../core/schema-validation";
import type { GlobalAssumptions, InputValues } from "../core/types";
import apartment from "./index";
import { apartmentSchema } from "./params";

export type StressId = "base" | "late" | "noGrowth" | "slowGrowth" | "empty" | "stop12" | "stop36" | "worst";

export interface StressCase {
  id: StressId;
  label: string;
  totalGain: number;
  xirrPct: number;
}

const MAX_DELAY_MONTHS = 120;

interface CaseDef {
  id: StressId;
  label: string;
  when?: (guaranteed: boolean) => boolean;
  change: (v: InputValues) => InputValues;
}

const later = (v: InputValues): InputValues => ({
  ...v,
  delayMonths: Math.min(MAX_DELAY_MONTHS, (v.delayMonths as number) + 12),
  rentPayout: v.rentPayout === "cash" ? "after" : v.rentPayout,
});

const CASES: CaseDef[] = [
  { id: "base", label: "Your inputs", change: (v) => v },
  { id: "late", label: "Possession 12 months late (guaranteed rent starts only at possession)", change: later },
  { id: "noGrowth", label: "Flat price does not grow at all", change: (v) => ({ ...v, priceGrowthPct: 0 }) },
  { id: "slowGrowth", label: "Flat price grows only 3% a year", change: (v) => ({ ...v, priceGrowthPct: 3 }) },
  { id: "empty", label: "Flat is empty 3 months every year", when: (g) => !g, change: (v) => ({ ...v, emptyMonths: 3 }) },
  { id: "stop12", label: "Builder stops paying in month 12", when: (g) => g, change: (v) => ({ ...v, builderStopMonth: 12 }) },
  { id: "stop36", label: "Builder stops paying in month 36", when: (g) => g, change: (v) => ({ ...v, builderStopMonth: 36 }) },
  {
    id: "worst",
    label: "Worst mix: 12 months late, 3% growth, empty months, builder stops in month 36",
    change: (v) => ({ ...later(v), priceGrowthPct: 3, emptyMonths: 3, builderStopMonth: v.rentGuaranteed ? 36 : v.builderStopMonth }),
  },
];

export interface StressInputs {
  id: StressId;
  label: string;
  inputs: InputValues;
}

/** The input sets of the stress cases that apply to these inputs (guarantee-only cases are left out when it is off). */
export function stressInputs(rawInputs: InputValues): StressInputs[] {
  const inputs = { ...defaultsFor(apartmentSchema), ...rawInputs };
  const guaranteed = inputs.rentGuaranteed === true;
  return CASES.filter((c) => !c.when || c.when(guaranteed)).map((c) => ({ id: c.id, label: c.label, inputs: c.change(inputs) }));
}

/** Re-runs the apartment under a fixed set of bad outcomes. Pure; used by the result view, not by the comparison engine. */
export function stressCases(rawInputs: InputValues, globals: GlobalAssumptions): StressCase[] {
  return stressInputs(rawInputs).map((c) => {
    const r = apartment.compute(c.inputs, globals);
    return { id: c.id, label: c.label, totalGain: r.summary.totalGain, xirrPct: r.summary.xirrPct };
  });
}
