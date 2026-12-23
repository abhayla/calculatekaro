import { describe, expect, it } from "vitest";
import { defineCalculator, defaultsFor, validateInputs } from "./schema-validation";
import { buildMatrix } from "./scenario-matrix";
import { goldenVariants } from "./golden-snapshot";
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

describe("rows fields", () => {
  const rowsSchema: InputSchema = [
    {
      key: "plan", label: "Plan", type: "rows", maxRows: 3, addLabel: "+ Add",
      columns: [
        { key: "name", label: "Name", type: "text", default: "" },
        { key: "due", label: "Due", type: "date" },
        { key: "pct", label: "Share", type: "percent", default: 0, min: 0, max: 100 },
      ],
      default: [{ name: "First", due: "", pct: 50 }],
    },
  ];
  it("defaults to the declared rows and accepts valid rows, including a date that is not picked yet", () => {
    expect(defaultsFor(rowsSchema)).toEqual({ plan: [{ name: "First", due: "", pct: 50 }] });
    expect(validateInputs(rowsSchema, { plan: [{ name: "A", due: "2027-01-05", pct: 10 }, { name: "B", due: "", pct: 90 }] }).errors).toEqual([]);
  });
  it("reports a non-list, too many rows, a bad cell and out-of-range numbers, naming the row", () => {
    const run = (plan: unknown) => validateInputs(rowsSchema, { plan: plan as never }).errors[0]?.message;
    expect(run("x")).toMatch(/list of rows/);
    expect(run([{}, {}, {}, {}])).toMatch(/at most 3 rows/);
    expect(run([{ name: 5, due: "", pct: 1 }])).toMatch(/row 1: Name must be text/);
    expect(run([{ name: "a", due: "soon", pct: 1 }])).toMatch(/row 1: Due must be a date/);
    expect(run([{ name: "a", due: "", pct: 1 }, { name: "b", due: "", pct: 101 }])).toMatch(/row 2: Share must be at most 100/);
    expect(run([{ name: "a", due: "", pct: Number.NaN }])).toMatch(/Share must be a number/);
  });
});

describe("rows with amount, quantity and choice columns", () => {
  const schema: InputSchema = [
    {
      key: "buys", label: "Purchases", type: "rows", maxRows: 5, addLabel: "+ Add", inline: true,
      columns: [
        { key: "qty", label: "Quantity", type: "quantity", unit: "shares", default: null, optional: true, min: 0 },
        { key: "price", label: "Price", type: "amount", default: null, optional: true, min: 0 },
        { key: "side", label: "Side", type: "choice", options: [{ value: "in", label: "Money in" }, { value: "out", label: "Money out" }], default: "out" },
      ],
      default: [{ qty: 100, price: 250.5, side: "out" }],
    },
    { key: "strict", label: "Strict", type: "rows", maxRows: 2, addLabel: "+", columns: [{ key: "amt", label: "Amount", type: "amount", default: 1 }], default: [] },
  ];
  const run = (buys: unknown) => validateInputs(schema, { buys: buys as never }).errors[0]?.message;
  it("accepts blank (null) cells only on optional columns and keeps paise", () => {
    expect(validateInputs(schema, { buys: [{ qty: null, price: 99.95, side: "in" }] }).errors).toEqual([]);
    expect(validateInputs(schema, { strict: [{ amt: null }] }).errors[0]?.message).toMatch(/Amount must be a number/);
  });
  it("rejects bad numbers and choices, naming the row", () => {
    expect(run([{ qty: -1, price: 1, side: "in" }])).toMatch(/row 1: Quantity must be at least 0/);
    expect(run([{ qty: 1, price: Number.NaN, side: "in" }])).toMatch(/Price must be a number/);
    expect(run([{ qty: 1, price: 1, side: "sideways" }])).toMatch(/row 1: Side must be one of Money in or Money out/);
  });
});

describe("fields hidden by showWhen", () => {
  const gated: InputSchema = [
    { key: "on", label: "On", type: "toggle", default: false },
    { key: "n", label: "N", type: "amount", unit: "INR", default: 5, min: 1, showWhen: { key: "on", equals: true } },
  ];
  it("does not report a bad value the form is not showing, but still reports it once shown", () => {
    expect(validateInputs(gated, { on: false, n: Number.NaN }).errors).toEqual([]);
    expect(validateInputs(gated, { n: Number.NaN }).errors).toEqual([]);
    expect(validateInputs(gated, { on: true, n: Number.NaN }).errors.map((e) => e.key)).toEqual(["n"]);
  });
  it("keeps a valid hidden value as typed", () => {
    expect(validateInputs(gated, { on: false, n: 9 }).values.n).toBe(9);
  });
});

describe("optional numbers (blank is null, never 0)", () => {
  const schema: InputSchema = [
    { key: "growth", label: "Growth", type: "percent", unit: "%", default: null, optional: true, min: -20, max: 30 },
    { key: "must", label: "Must", type: "amount", unit: "INR", default: 5 },
  ];
  it("defaults to null and accepts null and a typed 0 as different things", () => {
    expect(defaultsFor(schema)).toEqual({ growth: null, must: 5 });
    expect(validateInputs(schema, { growth: null }).values.growth).toBeNull();
    expect(validateInputs(schema, { growth: 0 }).values.growth).toBe(0);
  });
  it("still range-checks a typed value and refuses null on a field that is not optional", () => {
    expect(validateInputs(schema, { growth: 99 }).errors[0].key).toBe("growth");
    expect(validateInputs(schema, { must: null }).errors[0].key).toBe("must");
  });
});

describe("quantity fields and fractional amounts", () => {
  const schema: InputSchema = [
    { key: "units", label: "Units", type: "quantity", unit: "shares", default: null, optional: true, min: 0, max: 100 },
    { key: "price", label: "Price", type: "amount", unit: "INR", default: 10, min: 0, fractional: true },
  ];
  it("accepts decimals and a blank, rejects text and out-of-range values with the shared messages", () => {
    expect(validateInputs(schema, { units: 2.5, price: 98.76 }).errors).toEqual([]);
    expect(validateInputs(schema, { units: null }).values.units).toBeNull();
    expect(validateInputs(schema, { units: -1 }).errors[0].message).toMatch(/at least 0/);
    expect(validateInputs(schema, { units: 101 }).errors[0].message).toMatch(/at most 100/);
    expect(validateInputs(schema, { units: "x" as never }).errors[0].message).toMatch(/finite number/);
  });
  it("is covered by the generated matrix and the saved-reference variants", () => {
    expect(buildMatrix(schema).filter((c) => c.label.startsWith("units:")).length).toBeGreaterThan(4);
    expect(goldenVariants(schema)["numbers x1.5"]).toEqual({ price: 15 });
  });
});
