import {
  InputValidationError,
  type CalculatorDefinition,
  type CalculatorModule,
  type InputError,
  type InputField,
  type InputSchema,
  type InputValues,
  type RowColumn,
  type RowValue,
} from "./types";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function defaultsFor(schema: InputSchema): InputValues {
  return Object.fromEntries(schema.flatMap((f) => (f.type === "series" ? [] : [[f.key, f.default]])));
}

function checkRowCell(column: RowColumn, raw: unknown): string | undefined {
  if (column.type === "text") return typeof raw === "string" ? undefined : `${column.label} must be text`;
  if (column.type === "date") {
    return raw === "" || (typeof raw === "string" && ISO_DATE.test(raw) && !Number.isNaN(Date.parse(raw))) ? undefined : `${column.label} must be a date`;
  }
  if (column.type === "choice") return column.options.some((o) => o.value === raw) ? undefined : `${column.label} must be one of ${column.options.map((o) => o.label).join(" or ")}`;
  const mayBeBlank = (column.type === "amount" || column.type === "quantity") && column.optional === true;
  if ((raw === null || raw === undefined) && mayBeBlank) return undefined;
  if (typeof raw !== "number" || !Number.isFinite(raw)) return `${column.label} must be a number`;
  if (column.min !== undefined && raw < column.min) return `${column.label} must be at least ${column.min}`;
  if (column.max !== undefined && raw > column.max) return `${column.label} must be at most ${column.max}`;
  return undefined;
}

function checkRows(field: Extract<InputField, { type: "rows" }>, raw: unknown): { value?: RowValue[]; error?: string } {
  if (!Array.isArray(raw)) return { value: field.default, error: "must be a list of rows" };
  if (raw.length > field.maxRows) return { value: field.default, error: `can have at most ${field.maxRows} rows` };
  for (const [i, row] of raw.entries()) {
    if (typeof row !== "object" || row === null || Array.isArray(row)) return { value: field.default, error: `row ${i + 1} is not a row` };
    for (const column of field.columns) {
      const problem = checkRowCell(column, (row as Record<string, unknown>)[column.key]);
      if (problem) return { value: field.default, error: `row ${i + 1}: ${problem}` };
    }
  }
  return { value: raw as RowValue[] };
}

function checkField(field: InputField, raw: unknown): { value?: InputValues[string]; error?: string } {
  switch (field.type) {
    case "rows":
      return checkRows(field, raw);
    case "series": {
      const ok = Array.isArray(raw) && raw.every((n) => typeof n === "number" && Number.isFinite(n));
      return ok ? { value: raw as number[] } : { error: "must be a numeric monthly series (link it to another calculator)" };
    }
    case "amount":
    case "quantity":
    case "percent":
    case "duration": {
      if (raw === null && field.optional) return { value: null };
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
  const shown = (field: InputField): boolean => {
    if (!field.showWhen) return true;
    const { key, equals } = field.showWhen;
    const controller = schema.find((f) => f.key === key);
    const current = key in raw ? raw[key] : controller && "default" in controller ? controller.default : undefined;
    return [equals].flat().includes(current as string | boolean);
  };
  for (const field of schema) {
    if (!(field.key in raw)) {
      if (field.type !== "series") values[field.key] = field.default;
      continue;
    }
    const checked = checkField(field, raw[field.key]);
    if (checked.value !== undefined) values[field.key] = checked.value;
    // A field the form is not showing cannot be fixed by the user, so a bad leftover value never blocks the result.
    if (checked.error && shown(field)) errors.push({ key: field.key, message: checked.error });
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
    shareAnswer: def.shareAnswer,
    compute: (rawInputs, globals) => {
      const { values, errors } = validateInputs(def.schema, rawInputs);
      if (errors.length > 0) throw new InputValidationError(def.manifest.id, errors);
      return def.compute(values, globals);
    },
  };
}
