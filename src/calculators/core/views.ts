import type { ComponentType, ReactNode } from "react";
import type { GlobalAssumptions, InputValues, StandardResult } from "./types";

/** What the Workspace hands an optional per-calculator result view. The view never sees other calculators' code. */
export interface CalculatorViewProps {
  instanceName: string;
  inputs: InputValues;
  globals: GlobalAssumptions;
  result: StandardResult;
  /** Other instances in the same Workspace (already computed), for "ahead of / behind" statements. */
  peers: { name: string; result: StandardResult }[];
  /** The user's "Show tax impact" switch. */
  showTax: boolean;
  /** Re-runs the whole Workspace with this instance's inputs replaced and returns the OTHER instances' results (funded peers follow the change). */
  /** Overlay chart of every calculator in the Workspace; a view that sets manifest.chartInResults places it where it wants. */
  chart?: ReactNode;
  whatIf: (inputs: InputValues) => { name: string; result: StandardResult }[];
}

/**
 * Optional result views self-register like calculators: a `view.tsx` with a default
 * component export next to `index.ts`. The Workspace looks them up by calculator id and
 * never imports one by name.
 */
const discovered = import.meta.glob<{ default: ComponentType<CalculatorViewProps> }>("../*/view.tsx", { eager: true });

const VIEWS: ReadonlyMap<string, ComponentType<CalculatorViewProps>> = new Map(
  Object.entries(discovered).flatMap(([path, mod]) => {
    const id = /\.\.\/([^/]+)\/view\.tsx$/.exec(path)?.[1];
    return id ? [[id, mod.default] as const] : [];
  }),
);

export function getCalculatorView(calculatorId: string): ComponentType<CalculatorViewProps> | undefined {
  return VIEWS.get(calculatorId);
}
