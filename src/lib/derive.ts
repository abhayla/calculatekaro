/**
 * Derivation of the car's GST band from generic specs — so the user picks no
 * brand/model/state, just enters (or accepts) engine cc + length + fuel, and can
 * still override the GST % directly. Source (India, FY2025-26):
 *
 * GST: 56th GST Council reform effective 22 Sep 2025 — compensation cess
 * ABOLISHED. Small car (petrol/CNG/LPG ≤1200cc & ≤4000mm, or diesel ≤1500cc &
 * ≤4000mm) = 18%; mid/large/SUV = 40%; hybrid follows the size limits.
 * (MoF press release, 56th GST Council; ClearTax "GST on cars" 2026.)
 *
 * EVs are intentionally OUT of this calculator (they get a dedicated EV calculator).
 *
 * Road tax is a plain editable % of ex-showroom. State is NOT a required input, but
 * `roadTaxRefPct` gives a per-state reference the UI can use to PRE-FILL that % —
 * road tax is the largest non-GST acquisition delta (~4–20%), so a sane default matters.
 */

export type Fuel = "petrol" | "diesel" | "cng" | "hybrid";

export const FUELS: Fuel[] = ["petrol", "diesel", "cng", "hybrid"];

export interface CarSpec {
  fuel: Fuel;
  /** Engine displacement in cc. */
  cc: number;
  /** Overall length in mm. */
  lengthMm: number;
}

/** GST % under the post-22-Sep-2025 regime (cess folded in / abolished). */
export function deriveGstPct(spec: CarSpec): number {
  const ccLimit = spec.fuel === "diesel" ? 1500 : 1200;
  const isSmall = spec.cc <= ccLimit && spec.lengthMm <= 4000;
  return isSmall ? 18 : 40;
}

/** Optional state reference for pre-filling the editable road-tax %. Typical first-registration
 *  rates for a mid-priced private car; the field stays editable (not a required picker). */
export const ROAD_TAX_STATES = [
  "Maharashtra",
  "Karnataka",
  "Delhi",
  "Tamil Nadu",
  "Other",
] as const;
export type RoadTaxState = (typeof ROAD_TAX_STATES)[number];

const ROAD_TAX_REF: Record<RoadTaxState, number> = {
  Maharashtra: 12,
  Karnataka: 17,
  Delhi: 6,
  "Tamil Nadu": 15,
  Other: 10,
};

/** Reference road-tax % to pre-fill the editable field for a chosen state. */
export function roadTaxRefPct(state: string): number {
  return ROAD_TAX_REF[(state as RoadTaxState)] ?? ROAD_TAX_REF.Other;
}

/**
 * On-road price = GST-inclusive ex-showroom + road tax + a flat
 * registration/insurance/handling buffer. Planning estimate.
 */
export function onRoadPrice(args: {
  exShowroom: number;
  roadTaxPct: number;
  feesBuffer?: number;
}): number {
  const fees = args.feesBuffer ?? 25_000;
  return args.exShowroom + args.exShowroom * (args.roadTaxPct / 100) + fees;
}
