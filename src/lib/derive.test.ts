import { describe, it, expect } from "vitest";
import { deriveGstPct, onRoadPrice, roadTaxRefPct, ROAD_TAX_STATES, FUELS, type CarSpec } from "./derive";

const small: CarSpec = { fuel: "petrol", cc: 1197, lengthMm: 3990 };
const smallDiesel: CarSpec = { fuel: "diesel", cc: 1498, lengthMm: 3995 };
const suv: CarSpec = { fuel: "petrol", cc: 1462, lengthMm: 4345 };

describe("deriveGstPct — 56th GST Council regime (cess abolished); EVs out of scope", () => {
  it("small petrol (≤1200cc & ≤4000mm) is 18%", () => {
    expect(deriveGstPct(small)).toBe(18);
  });
  it("small diesel (≤1500cc & ≤4000mm) is 18%", () => {
    expect(deriveGstPct(smallDiesel)).toBe(18);
  });
  it("petrol over 1200cc or any car over 4000mm is 40%", () => {
    expect(deriveGstPct({ fuel: "petrol", cc: 1300, lengthMm: 3990 })).toBe(40);
    expect(deriveGstPct(suv)).toBe(40);
  });
  it("diesel over 1500cc is 40%", () => {
    expect(deriveGstPct({ fuel: "diesel", cc: 1600, lengthMm: 3990 })).toBe(40);
  });
  it("CNG/LPG and hybrid follow the small-petrol size limits", () => {
    expect(deriveGstPct({ fuel: "cng", cc: 1197, lengthMm: 3990 })).toBe(18);
    expect(deriveGstPct({ fuel: "hybrid", cc: 1490, lengthMm: 4300 })).toBe(40);
  });
  it("is inclusive at the exact boundaries", () => {
    expect(deriveGstPct({ fuel: "petrol", cc: 1200, lengthMm: 4000 })).toBe(18);
    expect(deriveGstPct({ fuel: "petrol", cc: 1200, lengthMm: 4001 })).toBe(40);
    expect(deriveGstPct({ fuel: "diesel", cc: 1500, lengthMm: 4000 })).toBe(18);
    expect(deriveGstPct({ fuel: "diesel", cc: 1501, lengthMm: 4000 })).toBe(40);
  });
  it("EV is NOT a fuel option (moved to a dedicated EV calculator)", () => {
    expect(FUELS).not.toContain("ev");
    expect(FUELS).toEqual(["petrol", "diesel", "cng", "hybrid"]);
  });
});

describe("roadTaxRefPct — optional state reference (pre-fill, not a required picker)", () => {
  it("exposes the reference states incl. Other", () => {
    expect(ROAD_TAX_STATES).toContain("Maharashtra");
    expect(ROAD_TAX_STATES).toContain("Other");
  });
  it("Karnataka is the highest reference; Delhi the lowest of the listed", () => {
    expect(roadTaxRefPct("Karnataka")).toBeGreaterThan(roadTaxRefPct("Delhi"));
  });
  it("an unlisted state falls back to the 'Other' reference", () => {
    expect(roadTaxRefPct("Goa")).toBe(roadTaxRefPct("Other"));
  });
});

describe("onRoadPrice", () => {
  it("adds GST-inclusive ex-showroom + road tax (+ fees buffer)", () => {
    expect(onRoadPrice({ exShowroom: 2_000_000, roadTaxPct: 11 })).toBeCloseTo(
      2_000_000 + 2_000_000 * 0.11 + 25_000,
      0,
    );
  });
});
