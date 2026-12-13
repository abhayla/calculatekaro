import { defaultsFor } from "../core/schema-validation";
import type { GlobalAssumptions, InputValues } from "../core/types";
import apartment from "./index";
import { apartmentSchema } from "./params";

export type StressId = "base" | "late" | "paidPrice" | "lowExit" | "lowRent" | "stop12" | "stop36" | "worst";

export interface StressCase {
  id: StressId;
  label: string;
  totalGain: number;
  xirrPct: number;
}

const MAX_DELAY_MONTHS = 120;
const LATE_MONTHS = 12;
/** Bad-case sizes. They test the user's numbers; they are not predictions of the market. */
const EXIT_SHORTFALL = 0.2;
const RENT_CUT = 0.3;
const RENT_AFTER_BUILDER_STOPS_PCT = 50;

interface CaseDef {
  id: StressId;
  label: string;
  when?: (guaranteed: boolean) => boolean;
  change: (v: InputValues) => InputValues;
}

const num = (v: InputValues, key: string): number => v[key] as number;

const later = (v: InputValues): InputValues => ({
  ...v,
  delayMonths: Math.min(MAX_DELAY_MONTHS, num(v, "delayMonths") + LATE_MONTHS),
  rentStart: "possession",
});

const builderStopsAfter = (v: InputValues, months: number): InputValues => ({
  ...v,
  guaranteeYears: months / 12,
  rentAfterPct: RENT_AFTER_BUILDER_STOPS_PCT,
});

const CASES: CaseDef[] = [
  { id: "base", label: "Your inputs", change: (v) => v },
  { id: "late", label: "Possession 12 months late", change: later },
  { id: "paidPrice", label: "Flat sells for just what you paid", change: (v) => ({ ...v, exitPrice: num(v, "price") }) },
  { id: "lowExit", label: "Flat sells 20% below your exit price", change: (v) => ({ ...v, exitPrice: num(v, "exitPrice") * (1 - EXIT_SHORTFALL) }) },
  { id: "lowRent", label: "Rent is 30% lower than you expect", when: (g) => !g, change: (v) => ({ ...v, rent: num(v, "rent") * (1 - RENT_CUT) }) },
  { id: "stop12", label: "Builder stops paying in month 12, rent then halves", when: (g) => g, change: (v) => builderStopsAfter(v, 12) },
  { id: "stop36", label: "Builder stops paying in month 36, rent then halves", when: (g) => g, change: (v) => builderStopsAfter(v, 36) },
  {
    id: "worst",
    label: "Worst mix: 12 months late, flat sells for what you paid, rent 30% lower or builder stops in month 36",
    change: (v) => {
      const bad = { ...later(v), exitPrice: num(v, "price") };
      return v.rentGuaranteed ? builderStopsAfter(bad, 36) : { ...bad, rent: num(v, "rent") * (1 - RENT_CUT) };
    },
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
