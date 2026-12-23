import type { InputField, InputSchema, InputValues } from "./types";

/**
 * Generates, from a calculator's input schema alone, the cases the all-scenarios step tries (docs/roadmap/LOOP.md step 7):
 * every option of every select, both states of every toggle, and for each number the minimum, maximum, zero, blank,
 * and one step outside the limits (which must be rejected with a message). Interactions and run-out cases are not
 * guessable from a schema; they are the numbered scenarios in the reviewed spec.
 */
export interface MatrixCase {
  label: string;
  inputs: InputValues;
  /** "accepted": compute returns a valid result, or rejects with a clear InputValidationError (a rule across fields). "rejected": must throw an InputValidationError naming this key. */
  expect: "accepted" | "rejected";
  rejectedKey?: string;
}

function showing(schema: InputSchema, field: InputField): InputValues {
  if (!field.showWhen) return {};
  const controller = schema.find((f) => f.key === field.showWhen?.key);
  if (!controller || !("default" in controller)) return {};
  const wanted = [field.showWhen.equals].flat()[0];
  return { [controller.key]: wanted as string | boolean };
}

function numberCases(schema: InputSchema, field: Extract<InputField, { type: "amount" | "quantity" | "percent" | "duration" }>): MatrixCase[] {
  const base = showing(schema, field);
  const accepted = (name: string, value: number | null): MatrixCase => ({ label: `${field.key}: ${name}`, inputs: { ...base, [field.key]: value }, expect: "accepted" });
  const rejected = (name: string, value: number | string): MatrixCase => ({ label: `${field.key}: ${name}`, inputs: { ...base, [field.key]: value as number }, expect: "rejected", rejectedKey: field.key });
  const cases: MatrixCase[] = [];
  if (field.min !== undefined) cases.push(accepted("minimum", field.min));
  if (field.max !== undefined) cases.push(accepted("maximum", field.max));
  if ((field.min === undefined || field.min <= 0) && (field.max === undefined || field.max >= 0)) cases.push(accepted("zero", 0));
  if (field.optional) cases.push(accepted("blank", null));
  if (field.min !== undefined) cases.push(rejected("below minimum", field.min - 1));
  if (field.max !== undefined) cases.push(rejected("above maximum", field.max + 1));
  cases.push(rejected("not a number", "abc"));
  return cases;
}

export function buildMatrix(schema: InputSchema): MatrixCase[] {
  const cases: MatrixCase[] = [{ label: "defaults", inputs: {}, expect: "accepted" }];
  for (const field of schema) {
    if (field.hidden || field.type === "series" || field.type === "rows") continue;
    const base = showing(schema, field);
    if (field.type === "select") {
      for (const option of field.options) cases.push({ label: `${field.key}: ${option.value}`, inputs: { ...base, [field.key]: option.value }, expect: "accepted" });
      cases.push({ label: `${field.key}: not an option`, inputs: { ...base, [field.key]: "__nope__" }, expect: "rejected", rejectedKey: field.key });
    } else if (field.type === "toggle") {
      for (const value of [true, false]) cases.push({ label: `${field.key}: ${value}`, inputs: { ...base, [field.key]: value }, expect: "accepted" });
    } else if (field.type === "date") {
      cases.push({ label: `${field.key}: not a date`, inputs: { ...base, [field.key]: "31/12/2026" }, expect: "rejected", rejectedKey: field.key });
    } else {
      cases.push(...numberCases(schema, field));
    }
  }
  return cases;
}
