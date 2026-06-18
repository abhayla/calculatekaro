import { describe, it, expect } from "vitest";
import { deriveGstPct, onRoadPrice, type CarSpec } from "./derive";

const small: CarSpec = { fuel: "petrol", cc: 1197, lengthMm: 3990 }; // small petrol
const smallDiesel: CarSpec = { fuel: "diesel", cc: 1498, lengthMm: 3995 };
const suv: CarSpec = { fuel: "petrol", cc: 1462, lengthMm: 4345 }; // mid SUV
const ev: CarSpec = { fuel: "ev", cc: 0, lengthMm: 4300 };

describe("deriveGstPct — 56th GST Council regime (22 Sep 2025, cess abolished)", () => {
  it("EV is 5% regardless of size", () => {
    expect(deriveGstPct(ev)).toBe(5);
    expect(deriveGstPct({ fuel: "ev", cc: 0, lengthMm: 5000 })).toBe(5);
  });
  it("small petrol (≤1200cc & ≤4000mm) is 18%", () => {
    expect(deriveGstPct(small)).toBe(18);
  });
  it("small diesel (≤1500cc & ≤4000mm) is 18%", () => {
    expect(deriveGstPct(smallDiesel)).toBe(18);
  });
  it("petrol over 1200cc is 40% even if short", () => {
    expect(deriveGstPct({ fuel: "petrol", cc: 1300, lengthMm: 3990 })).toBe(40);
  });
  it("any car over 4000mm is 40% (SUV/large)", () => {
    expect(deriveGstPct(suv)).toBe(40);
    expect(deriveGstPct({ fuel: "diesel", cc: 1400, lengthMm: 4200 })).toBe(40);
  });
  it("diesel over 1500cc is 40%", () => {
    expect(deriveGstPct({ fuel: "diesel", cc: 1600, lengthMm: 3990 })).toBe(40);
  });
  it("CNG/LPG follow the small-petrol limits", () => {
    expect(deriveGstPct({ fuel: "cng", cc: 1197, lengthMm: 3990 })).toBe(18);
    expect(deriveGstPct({ fuel: "cng", cc: 1400, lengthMm: 3990 })).toBe(40);
  });
  it("hybrid follows petrol size limits", () => {
    expect(deriveGstPct({ fuel: "hybrid", cc: 1490, lengthMm: 4300 })).toBe(40);
    expect(deriveGstPct({ fuel: "hybrid", cc: 1190, lengthMm: 3990 })).toBe(18);
  });
  it("is inclusive at the exact boundaries (≤1200/≤1500 & ≤4000)", () => {
    expect(deriveGstPct({ fuel: "petrol", cc: 1200, lengthMm: 4000 })).toBe(18);
    expect(deriveGstPct({ fuel: "petrol", cc: 1200, lengthMm: 4001 })).toBe(40);
    expect(deriveGstPct({ fuel: "petrol", cc: 1201, lengthMm: 4000 })).toBe(40);
    expect(deriveGstPct({ fuel: "diesel", cc: 1500, lengthMm: 4000 })).toBe(18);
    expect(deriveGstPct({ fuel: "diesel", cc: 1501, lengthMm: 4000 })).toBe(40);
  });
});

describe("onRoadPrice", () => {
  it("adds GST-inclusive ex-showroom + road tax (+ fees buffer)", () => {
    const r = onRoadPrice({ exShowroom: 2_000_000, roadTaxPct: 11 });
    expect(r).toBeCloseTo(2_000_000 + 2_000_000 * 0.11 + 25_000, 0);
  });
});
