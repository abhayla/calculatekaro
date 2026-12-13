import { describe, expect, it } from "vitest";
import { listCalculators } from "./registry";

describe("schema contract for hidden fields", () => {
  it("every stress-only (hidden) field has a default so it is always valid", () => {
    for (const calc of listCalculators()) {
      for (const f of calc.schema) if (f.hidden) expect("default" in f).toBe(true);
    }
  });
});
