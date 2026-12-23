import { describe, expect, it } from "vitest";
import { standardResultViolations } from "./contract-check";
import { listCalculators } from "./registry";
import { buildMatrix } from "./scenario-matrix";
import { InputValidationError } from "./types";
import { toGlobals } from "./workspace";

const GLOBALS = toGlobals({ startDate: "2027-01-01", horizonYears: 10, inflationPct: 6, taxSlabPct: 30 });
const ONLY = process.env.MATRIX_ID;

function nonFinite(value: unknown, path = "result"): string[] {
  if (typeof value === "number") return Number.isFinite(value) ? [] : [`${path} is ${value}`];
  if (Array.isArray(value)) return value.flatMap((v, i) => (i % 12 === 0 || i === value.length - 1 ? nonFinite(v, `${path}[${i}]`) : []));
  if (value && typeof value === "object") return Object.entries(value).flatMap(([k, v]) => nonFinite(v, `${path}.${k}`));
  return [];
}

describe("scenario matrix: every option, minimum, maximum, zero and blank of every calculator", () => {
  for (const calc of listCalculators().filter((c) => !ONLY || c.manifest.id === ONLY)) {
    describe(calc.manifest.id, () => {
      for (const c of buildMatrix(calc.schema)) {
        it(c.label, () => {
          let outcome: "result" | "rejected" = "result";
          try {
            const result = calc.compute(c.inputs, GLOBALS);
            expect(standardResultViolations(result)).toEqual([]);
            expect(nonFinite(result)).toEqual([]);
          } catch (err) {
            if (!(err instanceof InputValidationError)) throw err;
            outcome = "rejected";
            expect(err.errors.length).toBeGreaterThan(0);
            for (const e of err.errors) expect(e.message.length).toBeGreaterThan(3);
            if (c.expect === "rejected") expect(err.errors.map((e) => e.key)).toContain(c.rejectedKey);
          }
          if (c.expect === "rejected") expect(outcome).toBe("rejected");
        });
      }
    });
  }
});
