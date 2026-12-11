import { describe, expect, it } from "vitest";
import { standardResultViolations } from "./contract-check";
import { defineCalculatorsFromModules } from "./registry-build";
import { getCalculator, listCalculators } from "./registry";
import { defaultsFor } from "./schema-validation";
import { addInstance, createWorkspace, runWorkspace, toGlobals } from "./workspace";
import { compareResults } from "./comparison";

const globals = toGlobals(createWorkspace(new Date("2026-04-01")).assumptions);

describe("registry", () => {
  it("auto-discovers the FD and SIP folders", () => {
    const ids = listCalculators().map((c) => c.manifest.id);
    expect(ids).toEqual(expect.arrayContaining(["fd", "sip"]));
  });

  it("rejects duplicate and non-kebab ids", () => {
    const fd = getCalculator("fd")!;
    expect(() => defineCalculatorsFromModules([fd, fd])).toThrow(/duplicate/);
    expect(() => defineCalculatorsFromModules([{ ...fd, manifest: { ...fd.manifest, id: "Bad_Id" } }])).toThrow(/kebab/);
  });
});

describe.each(listCalculators().map((c) => [c.manifest.id, c] as const))("contract: %s", (_id, calc) => {
  it("declares only unique keys with in-range defaults and runs with zero edits", () => {
    const defaults = defaultsFor(calc.schema);
    expect(Object.keys(defaults)).toHaveLength(calc.schema.filter((f) => f.type !== "series").length);
    const result = calc.compute(defaults, globals);
    expect(standardResultViolations(result)).toEqual([]);
    expect(result.calculatorId).toBe(calc.manifest.id);
  });

  it("returns the core result pre-tax plus an afterTax layer that never beats it, so tax impact is never mixed", () => {
    const r = calc.compute({}, { ...globals, taxSlabPct: 30 });
    expect(r.afterTax.cashflows.length).toBeGreaterThan(0);
    // Tax only trims an investment gain; costs/liabilities (pre-tax gain <= 0) may earn tax benefits.
    if (r.summary.totalGain > 0) expect(r.afterTax.summary.totalGain).toBeLessThanOrEqual(r.summary.totalGain + 1);
    const noTax = calc.compute({}, { ...globals, taxSlabPct: 0 });
    expect(noTax.summary).toEqual(calc.compute({}, { ...globals, taxSlabPct: 30 }).summary);
  });

  it("returns a valid result when every series input is funded with a monthly series", () => {
    const seriesFields = calc.schema.filter((f) => f.type === "series");
    for (const field of seriesFields) {
      const series = Array.from({ length: globals.horizonMonths + 1 }, (_, m) => (m % 12 === 0 ? -50_000 : 4_000));
      const result = calc.compute({ [field.key]: series }, globals);
      expect(standardResultViolations(result)).toEqual([]);
    }
  });

  it("is deterministic and side-effect free", () => {
    const a = calc.compute({}, globals);
    const b = calc.compute({}, globals);
    expect(a).toEqual(b);
  });

  it("stays aligned to a 1-year and a 25-year horizon", () => {
    for (const horizonMonths of [12, 300]) {
      const r = calc.compute({}, { ...globals, horizonMonths });
      expect(standardResultViolations(r)).toEqual([]);
      expect(r.timeline).toHaveLength(horizonMonths + 1);
    }
  });

  it("can be added to a Workspace and compared with FD", () => {
    let ws = createWorkspace(new Date("2026-04-01"));
    ws = addInstance(addInstance(ws, "fd"), calc.manifest.id);
    const runs = runWorkspace(ws);
    expect(runs.every((r) => r.errors.length === 0)).toBe(true);
    const cmp = compareResults(runs.map((r) => ({ instanceId: r.instance.instanceId, name: r.instance.name, result: r.result! })));
    expect(cmp.metrics.length).toBeGreaterThan(5);
    expect(cmp.timelines).toHaveLength(2);
  });
});
