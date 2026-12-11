import { describe, expect, it } from "vitest";
import { defineCalculator, defaultsFor, validateInputs } from "./schema-validation";
import { InputValidationError, type InputSchema } from "./types";

const schema: InputSchema = [
  { key: "amt", label: "Amount", type: "amount", unit: "INR", default: 1000, min: 100, max: 5000 },
  { key: "rate", label: "Rate", type: "percent", unit: "% p.a.", default: 7 },
  { key: "mode", label: "Mode", type: "select", default: "a", options: [{ value: "a", label: "A" }, { value: "b", label: "B" }] },
  { key: "on", label: "On", type: "toggle", default: false },
  { key: "when", label: "When", type: "date", default: "2026-01-01" },
];

describe("validateInputs", () => {
  it("fills missing keys with defaults", () => {
    expect(validateInputs(schema, {}).values).toEqual(defaultsFor(schema));
  });
  it("reports out-of-range, wrong-type, bad option, bad date and unknown keys", () => {
    const { errors } = validateInputs(schema, { amt: 50, rate: "x" as unknown as number, mode: "z", when: "yesterday", extra: 1 });
    expect(errors.map((e) => e.key).sort()).toEqual(["amt", "extra", "mode", "rate", "when"]);
  });
  it("accepts valid values untouched", () => {
    const { values, errors } = validateInputs(schema, { amt: 200, mode: "b", on: true });
    expect(errors).toEqual([]);
    expect(values).toMatchObject({ amt: 200, mode: "b", on: true });
  });
});

describe("defineCalculator", () => {
  it("compute() throws InputValidationError before running the formula", () => {
    let ran = false;
    const mod = defineCalculator({
      manifest: { id: "t", name: "T", category: "Investing", version: "1.0.0", icon: "t", blurb: "" },
      schema,
      compute: () => {
        ran = true;
        throw new Error("should not run");
      },
    });
    expect(() => mod.compute({ amt: 1 }, { startDate: "2026-01-01", horizonMonths: 12, inflationPct: 6, taxSlabPct: 30 })).toThrow(InputValidationError);
    expect(ran).toBe(false);
  });
});
