import { describe, it, expect } from "vitest";
import { INITIAL_CAR, deriveInputsFromCar, specOf, type CarSelection } from "./car-selection";

describe("deriveInputsFromCar (generic specs → GST band)", () => {
  it("default specs (mid SUV) derive 40% GST", () => {
    expect(deriveInputsFromCar(INITIAL_CAR).gstPct).toBe(40);
  });
  it("small petrol derives 18%", () => {
    const small: CarSelection = { fuel: "petrol", cc: 1197, lengthMm: 3990 };
    expect(deriveInputsFromCar(small).gstPct).toBe(18);
  });
  it("a large diesel derives 40%", () => {
    const big: CarSelection = { fuel: "diesel", cc: 1956, lengthMm: 4600 };
    expect(deriveInputsFromCar(big).gstPct).toBe(40);
  });
  it("specOf projects the CarSpec shape", () => {
    expect(specOf(INITIAL_CAR)).toEqual({ fuel: "petrol", cc: 1462, lengthMm: 4345 });
  });
});
