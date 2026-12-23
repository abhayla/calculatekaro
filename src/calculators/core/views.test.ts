import { describe, expect, it } from "vitest";
import { listCalculators } from "./registry";
import { getCalculatorView } from "./views";

describe("calculator views", () => {
  it("auto-discovers view.tsx files by folder id and returns undefined for an unknown calculator", () => {
    expect(getCalculatorView("apartment")).toBeTypeOf("function");
    expect(getCalculatorView("fd")).toBeTypeOf("function");
    expect(getCalculatorView("does-not-exist")).toBeUndefined();
  });

  it("only registered calculators can have a view", () => {
    const ids = new Set(listCalculators().map((c) => c.manifest.id));
    expect(ids.has("apartment")).toBe(true);
  });
});
