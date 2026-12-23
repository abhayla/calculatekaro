import { InputValidationError, type InputField, type InputSchema, type InputValues, type StandardResult } from "./types";
import { toGlobals } from "./workspace";

/**
 * Saved reference results (docs/roadmap/LOOP.md section 15, item 3). For each registered calculator the same fixed
 * inputs are run and a compact, rounded view of the result is stored in docs/calc-evidence/_golden/<id>.json.
 * A test fails when any number moves; a deliberate change needs a ledger line with the reason.
 */
export const GOLDEN_GLOBALS = toGlobals({ startDate: "2027-01-01", horizonYears: 10, inflationPct: 6, taxSlabPct: 30 });

const round = (n: number): number => Math.round(n * 100) / 100;

function scaled(field: InputField, factor: number): number | undefined {
  if (field.type !== "amount" && field.type !== "quantity" && field.type !== "percent" && field.type !== "duration") return undefined;
  if (field.default === null) return undefined;
  let v = field.default * factor;
  if (field.min !== undefined) v = Math.max(field.min, v);
  if (field.max !== undefined) v = Math.min(field.max, v);
  return field.type === "duration" && field.unit === "years" ? Math.max(1, Math.round(v)) : round(v);
}

export function goldenVariants(schema: InputSchema): Record<string, InputValues> {
  const live = schema.filter((f) => !f.hidden && f.type !== "series" && f.type !== "rows");
  const numbers = (factor: number): InputValues =>
    Object.fromEntries(live.flatMap((f) => { const v = scaled(f, factor); return v === undefined ? [] : [[f.key, v]]; }));
  const lastSelects: InputValues = Object.fromEntries(live.flatMap((f) => (f.type === "select" ? [[f.key, f.options[f.options.length - 1].value]] : [])));
  const flipped: InputValues = Object.fromEntries(live.flatMap((f) => (f.type === "toggle" ? [[f.key, !f.default]] : [])));
  return { defaults: {}, "numbers x1.5": numbers(1.5), "numbers x0.5": numbers(0.5), "last option of every select": lastSelects, "every toggle flipped": flipped };
}

function view(result: StandardResult): unknown {
  const net = result.cashflows.reduce((sum, c) => sum + c.amount, 0);
  return {
    summary: Object.fromEntries(Object.entries(result.summary).map(([k, v]) => [k, typeof v === "number" ? round(v) : v])),
    afterTax: result.afterTax ? Object.fromEntries(Object.entries(result.afterTax.summary).map(([k, v]) => [k, typeof v === "number" ? round(v) : v])) : null,
    cashflowRows: result.cashflows.length,
    cashflowNet: round(net),
    timelineEveryYear: result.timeline.filter((_, i) => i % 12 === 0 || i === result.timeline.length - 1).map((p) => round(p.value)),
    breakdown: result.breakdown.map((b) => [b.label, typeof b.value === "number" ? round(b.value) : b.value]),
    warnings: result.warnings,
  };
}

export function goldenFor(calc: { schema: InputSchema; compute: (i: InputValues, g: typeof GOLDEN_GLOBALS) => StandardResult }): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [name, inputs] of Object.entries(goldenVariants(calc.schema))) {
    try {
      out[name] = view(calc.compute(inputs, GOLDEN_GLOBALS));
    } catch (err) {
      if (!(err instanceof InputValidationError)) throw err;
      out[name] = { rejected: err.errors.map((e) => `${e.key}: ${e.message}`) };
    }
  }
  return out;
}

