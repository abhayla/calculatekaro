import type { CalculatorModule } from "./types";

const KEBAB_ID = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

/** Builds the id→module map, failing fast on a malformed or duplicate manifest. */
export function defineCalculatorsFromModules(modules: CalculatorModule[]): Map<string, CalculatorModule> {
  const map = new Map<string, CalculatorModule>();
  for (const mod of modules) {
    const { id } = mod.manifest;
    if (!KEBAB_ID.test(id)) {
      throw new Error(`[registry.register] calculator id "${id}" must be kebab-case`);
    }
    if (map.has(id)) {
      throw new Error(`[registry.register] duplicate calculator id "${id}"`);
    }
    const keys = mod.schema.map((f) => f.key);
    if (new Set(keys).size !== keys.length) {
      throw new Error(`[registry.register] calculator "${id}" has duplicate input keys`);
    }
    map.set(id, mod);
  }
  return map;
}
