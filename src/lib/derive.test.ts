import { describe, it, expect } from "vitest";
import {
  deriveGstPct,
  deriveRoadTaxPct,
  onRoadPrice,
  ROAD_TAX_STATES,
  type CarSpec,
} from "./derive";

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
  it("is inclusive at the exact boundaries (≤1200/≤1500 & ≤4000)", () => {
    expect(deriveGstPct({ fuel: "petrol", cc: 1200, lengthMm: 4000 })).toBe(18); // both at limit
    expect(deriveGstPct({ fuel: "petrol", cc: 1200, lengthMm: 4001 })).toBe(40); // 1mm over
    expect(deriveGstPct({ fuel: "petrol", cc: 1201, lengthMm: 4000 })).toBe(40); // 1cc over
    expect(deriveGstPct({ fuel: "diesel", cc: 1500, lengthMm: 4000 })).toBe(18); // diesel at limit
    expect(deriveGstPct({ fuel: "diesel", cc: 1501, lengthMm: 4000 })).toBe(40); // 1cc over
  });
  it("CNG/LPG follow the small-petrol limits", () => {
    expect(deriveGstPct({ fuel: "cng", cc: 1197, lengthMm: 3990 })).toBe(18);
    expect(deriveGstPct({ fuel: "cng", cc: 1400, lengthMm: 3990 })).toBe(40);
  });
  it("hybrid follows petrol size limits", () => {
    expect(deriveGstPct({ fuel: "hybrid", cc: 1490, lengthMm: 4300 })).toBe(40);
    expect(deriveGstPct({ fuel: "hybrid", cc: 1190, lengthMm: 3990 })).toBe(18);
  });
});

describe("deriveRoadTaxPct — state tables, % of ex-showroom", () => {
  it("exposes the supported states", () => {
    expect(ROAD_TAX_STATES).toContain("Maharashtra");
    expect(ROAD_TAX_STATES).toContain("Karnataka");
    expect(ROAD_TAX_STATES).toContain("Delhi");
    expect(ROAD_TAX_STATES).toContain("Tamil Nadu");
    expect(ROAD_TAX_STATES).toContain("Other");
  });
  it("Maharashtra petrol rises with price band", () => {
    const lo = deriveRoadTaxPct({ state: "Maharashtra", price: 800_000, fuel: "petrol" });
    const hi = deriveRoadTaxPct({ state: "Maharashtra", price: 2_500_000, fuel: "petrol" });
    expect(hi).toBeGreaterThan(lo);
  });
  it("diesel is taxed at least as high as petrol in the same state/band", () => {
    const p = deriveRoadTaxPct({ state: "Maharashtra", price: 1_500_000, fuel: "petrol" });
    const d = deriveRoadTaxPct({ state: "Maharashtra", price: 1_500_000, fuel: "diesel" });
    expect(d).toBeGreaterThanOrEqual(p);
  });
  it("EV is exempt (0%) in Karnataka, Delhi and Tamil Nadu", () => {
    expect(deriveRoadTaxPct({ state: "Karnataka", price: 2_000_000, fuel: "ev" })).toBe(0);
    expect(deriveRoadTaxPct({ state: "Delhi", price: 2_000_000, fuel: "ev" })).toBe(0);
    expect(deriveRoadTaxPct({ state: "Tamil Nadu", price: 2_000_000, fuel: "ev" })).toBe(0);
  });
  it("Karnataka has the highest top-band rate of the listed states", () => {
    const ka = deriveRoadTaxPct({ state: "Karnataka", price: 2_500_000, fuel: "petrol" });
    const dl = deriveRoadTaxPct({ state: "Delhi", price: 2_500_000, fuel: "petrol" });
    expect(ka).toBeGreaterThan(dl);
  });
  it("price band lookup is inclusive at the exact boundary", () => {
    // Maharashtra bands: ≤10L=11%, ≤20L=12%, else 13% (petrol)
    expect(deriveRoadTaxPct({ state: "Maharashtra", price: 1_000_000, fuel: "petrol" })).toBe(11);
    expect(deriveRoadTaxPct({ state: "Maharashtra", price: 1_000_001, fuel: "petrol" })).toBe(12);
    expect(deriveRoadTaxPct({ state: "Maharashtra", price: 2_000_000, fuel: "petrol" })).toBe(12);
    expect(deriveRoadTaxPct({ state: "Maharashtra", price: 2_000_001, fuel: "petrol" })).toBe(13);
  });
  it("unknown state falls back to 'Other' default", () => {
    const other = deriveRoadTaxPct({ state: "Other", price: 1_500_000, fuel: "petrol" });
    const unknown = deriveRoadTaxPct({ state: "Goa", price: 1_500_000, fuel: "petrol" });
    expect(unknown).toBe(other);
  });
});

describe("onRoadPrice", () => {
  it("adds GST-inclusive ex-showroom + road tax (+ optional fees)", () => {
    // ex-showroom already includes GST in India; on-road adds road tax + reg/insurance buffer
    const r = onRoadPrice({ exShowroom: 2_000_000, roadTaxPct: 11 });
    expect(r).toBeGreaterThan(2_000_000);
    expect(r).toBeCloseTo(2_000_000 + 2_000_000 * 0.11 + 25_000, 0);
  });
});
