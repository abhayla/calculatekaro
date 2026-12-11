import { defineCalculatorsFromModules } from "./registry-build";
import type { CalculatorModule } from "./types";

/**
 * Central registry. Calculators self-register by existing as
 * `src/calculators/<id>/index.ts` with a default export — nothing else imports
 * them. Adding a folder adds a calculator; deleting one removes it.
 */
const discovered = import.meta.glob<{ default: CalculatorModule }>("../*/index.ts", { eager: true });

const REGISTRY: ReadonlyMap<string, CalculatorModule> = defineCalculatorsFromModules(
  Object.values(discovered).map((m) => m.default),
);

export function listCalculators(): CalculatorModule[] {
  return [...REGISTRY.values()].sort((a, b) => a.manifest.name.localeCompare(b.manifest.name));
}

export function getCalculator(id: string): CalculatorModule | undefined {
  return REGISTRY.get(id);
}
