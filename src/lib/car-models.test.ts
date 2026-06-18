import { describe, it, expect } from "vitest";
import {
  CAR_MODELS,
  DEFAULT_MODEL,
  brands,
  modelsFor,
  variantsFor,
  findVariant,
} from "./car-models";
import { deriveGstPct } from "./derive";

describe("car-models dataset integrity", () => {
  it("has a healthy curated set with no duplicate brand/model/variant", () => {
    expect(CAR_MODELS.length).toBeGreaterThanOrEqual(40);
    const keys = CAR_MODELS.map((m) => `${m.brand}|${m.model}|${m.variant}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
  it("every row has sane specs and a derivable GST band", () => {
    for (const m of CAR_MODELS) {
      expect(m.exShowroom).toBeGreaterThan(100_000);
      expect(m.lengthMm).toBeGreaterThan(2000);
      expect(m.fuel === "ev" ? m.cc === 0 : m.cc > 0).toBe(true);
      expect([5, 18, 40]).toContain(deriveGstPct(m));
    }
  });
  it("EVs derive to 5% GST", () => {
    for (const m of CAR_MODELS.filter((x) => x.fuel === "ev")) {
      expect(deriveGstPct(m)).toBe(5);
    }
  });
  it("navigation helpers resolve a real variant", () => {
    const b = brands()[0];
    const mdl = modelsFor(b)[0];
    const vs = variantsFor(b, mdl);
    expect(vs.length).toBeGreaterThan(0);
    expect(findVariant(b, mdl, vs[0].variant)).toEqual(vs[0]);
  });
  it("DEFAULT_MODEL is present and resolvable", () => {
    expect(DEFAULT_MODEL).toBeTruthy();
    expect(findVariant(DEFAULT_MODEL.brand, DEFAULT_MODEL.model, DEFAULT_MODEL.variant)).toEqual(
      DEFAULT_MODEL,
    );
  });
});
