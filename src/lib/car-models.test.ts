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
  it("golden GST for named real cars (guards the band rule from silent drift)", () => {
    const gst = (brand: string, model: string, variant: string) => {
      const m = findVariant(brand, model, variant)!;
      return deriveGstPct(m);
    };
    expect(gst("Maruti Suzuki", "Swift", "LXi")).toBe(18); // 1197cc / 3860mm small
    expect(gst("Maruti Suzuki", "Grand Vitara", "Alpha 1.5 AT")).toBe(40); // SUV >4m
    expect(gst("Hyundai", "Creta", "SX diesel AT")).toBe(40); // 1493cc but >4m
    expect(gst("Tata", "Nexon EV", "Empowered+ LR")).toBe(5); // EV
    expect(gst("Toyota", "Fortuner", "4x2 AT diesel")).toBe(40); // large diesel SUV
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
