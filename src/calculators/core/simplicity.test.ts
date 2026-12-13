import { describe, expect, it } from "vitest";
import { listCalculators } from "./registry";
import { defaultsFor } from "./schema-validation";
import type { CalculatorModule } from "./types";

/** docs/plug-and-play/SIMPLICITY.md rule 10: at most this many visible fields at defaults. */
const MAX_VISIBLE_FIELDS = 12;

/** Calculators not yet audited against SIMPLICITY.md, with the count they may not exceed. Each leaves this list when its audit PR lands; the list may only shrink. */
const PENDING_AUDIT: Record<string, number> = { car: 20 };

function visibleFieldCount(calc: CalculatorModule): number {
  const values = defaultsFor(calc.schema);
  return calc.schema.filter(
    (f) => f.type !== "series" && !f.hidden && (!f.showWhen || [f.showWhen.equals].flat().includes(values[f.showWhen.key] as string | boolean)),
  ).length;
}

describe("simplicity rules across the registry", () => {
  it.each(listCalculators().map((c) => [c.manifest.id, c] as const))("%s shows at most %s visible fields at defaults", (id, calc) => {
    const cap = PENDING_AUDIT[id] ?? MAX_VISIBLE_FIELDS;
    expect(visibleFieldCount(calc)).toBeLessThanOrEqual(cap);
  });

  it("a calculator that is already within the limit is not left on the pending list", () => {
    for (const calc of listCalculators()) {
      if (calc.manifest.id in PENDING_AUDIT) expect(visibleFieldCount(calc)).toBeGreaterThan(MAX_VISIBLE_FIELDS);
    }
  });

  it("every stress-only (hidden) field has a default so it is always valid", () => {
    for (const calc of listCalculators()) {
      for (const f of calc.schema) if (f.hidden) expect("default" in f).toBe(true);
    }
  });
});
