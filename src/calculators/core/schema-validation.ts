import {
  InputValidationError,
  type CalculatorDefinition,
  type CalculatorModule,
  type InputError,
  type InputField,
  type InputSchema,
  type InputValues,
} from "./types";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function defaultsFor(schema: InputSchema): InputValues {
  return Object.fromEntries(schema.flatMap((f) => (f.type === "series" ? [] : [[f.key, f.default]])));
}

function checkField(field: InputField, raw: unknown): { value?: InputValues[string]; error?: string } {
  switch (field.type) {
    case "series": {
      const ok = Array.isArray(raw) && raw.every((n) => typeof n === "number" && Number.isFinite(n));
      return ok ? { value: raw as number[] } : { error: "must be a numeric monthly series (link it to another calculator)" };
    }
    case "amount":
    case "percent":
    case "duration": {
      if (typeof raw !== "number" || !Number.isFinite(raw)) {
        return { value: field.default, error: "must be a finite number" };
      }
      if (field.min !== undefined && raw < field.min) {
        return { value: field.default, error: `must be at least ${field.min}` };
      }
      if (field.max !== undefined && raw > field.max) {
        return { value: field.default, error: `must be at most ${field.max}` };
      }
      return { value: raw };
    }
    case "date": {
      const ok = typeof raw === "string" && ISO_DATE.test(raw) && !Number.isNaN(Date.parse(raw));
      return ok ? { value: raw as string } : { value: field.default, error: "must be an ISO date (yyyy-mm-dd)" };
    }
    case "select": {
      const ok = field.options.some((o) => o.value === raw);
      return ok
        ? { value: raw as string }
        : { value: field.default, error: `must be one of ${field.options.map((o) => o.value).join(", ")}` };
    }
    case "toggle":
      return typeof raw === "boolean" ? { value: raw } : { value: field.default, error: "must be true or false" };
  }
}

/**
 * Validates raw inputs against the schema. Missing keys fall back to their default;
 * present-but-invalid keys are reported (never silently coerced). Unknown keys are errors.
 */
export function validateInputs(
  schema: InputSchema,
  raw: InputValues,
): { values: InputValues; errors: InputError[] } {
  const values: InputValues = {};
  const errors: InputError[] = [];
  for (const field of schema) {
    if (!(field.key in raw)) {
      if (field.type !== "series") values[field.key] = field.default;
      continue;
    }
    const checked = checkField(field, raw[field.key]);
    if (checked.value !== undefined) values[field.key] = checked.value;
    if (checked.error) errors.push({ key: field.key, message: checked.error });
  }
  const known = new Set(schema.map((f) => f.key));
  for (const key of Object.keys(raw)) {
    if (!known.has(key)) errors.push({ key, message: "unknown input" });
  }
  return { values, errors };
}

/** Wraps a calculator definition so compute() always validates before calculating. */
export function defineCalculator(def: CalculatorDefinition): CalculatorModule {
  return {
    manifest: def.manifest,
    schema: def.schema,
    compute: (rawInputs, globals) => {
      const { values, errors } = validateInputs(def.schema, rawInputs);
      if (errors.length > 0) throw new InputValidationError(def.manifest.id, errors);
      return def.compute(values, globals);
    },
  };
}
