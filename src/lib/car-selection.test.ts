import { describe, it, expect } from "vitest";
import {
  INITIAL_CAR,
  deriveInputsFromCar,
  roadTaxForPrice,
  type CarSelection,
} from "./car-selection";
import { DEFAULT_INPUTS } from "./car-finance";

describe("deriveInputsFromCar", () => {
  it("picker mode fills price from the variant and derives GST + road tax", () => {
    const patch = deriveInputsFromCar(INITIAL_CAR, DEFAULT_INPUTS);
    expect(patch.price).toBeGreaterThan(0);
    expect(patch.gstPct).toBe(40); // Grand Vitara SUV
    expect(patch.roadTaxPct).toBeGreaterThan(0);
  });
  it("manual mode keeps the user's price and derives GST/road tax from typed specs", () => {
    const manual: CarSelection = { ...INITIAL_CAR, manual: true, fuel: "ev", cc: 0, lengthMm: 4300 };
    const patch = deriveInputsFromCar(manual, DEFAULT_INPUTS);
    expect(patch.price).toBeUndefined(); // not overridden in manual mode
    expect(patch.gstPct).toBe(5); // EV
  });
  it("invalid picker selection is a no-op (never pairs one car's price with another's GST)", () => {
    const bad: CarSelection = { ...INITIAL_CAR, variant: "does-not-exist" };
    expect(deriveInputsFromCar(bad, DEFAULT_INPUTS)).toEqual({});
  });
});

describe("roadTaxForPrice — re-derive on manual price edit (review fix)", () => {
  it("road tax changes when the edited price crosses a state band boundary", () => {
    const mh: CarSelection = { ...INITIAL_CAR, state: "Maharashtra", fuel: "petrol" };
    const lo = roadTaxForPrice(mh, 900_000); // ≤10L band → 11%
    const hi = roadTaxForPrice(mh, 2_500_000); // >20L band → 13%
    expect(lo).toBe(11);
    expect(hi).toBe(13);
    expect(hi).toBeGreaterThan(lo);
  });
});
