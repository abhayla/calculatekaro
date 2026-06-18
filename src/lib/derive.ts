/**
 * Derivation of the car's GST band from generic specs — so the user picks no
 * brand/model/state, just enters (or accepts) engine cc + length + fuel, and can
 * still override the GST % directly. Source (India, FY2025-26):
 *
 * GST: 56th GST Council reform effective 22 Sep 2025 — compensation cess
 * ABOLISHED. Small car (petrol/CNG/LPG ≤1200cc & ≤4000mm, or diesel ≤1500cc &
 * ≤4000mm) = 18%; mid/large/SUV = 40%; EV = 5%; hybrid follows the size limits.
 * (MoF press release, 56th GST Council; ClearTax "GST on cars" 2026.)
 *
 * Road tax is NOT derived from state any more (the app is state-agnostic) — it is
 * a plain editable % of ex-showroom in the inputs.
 */

export type Fuel = "petrol" | "diesel" | "ev" | "cng" | "hybrid";

export const FUELS: Fuel[] = ["petrol", "diesel", "ev", "cng", "hybrid"];

export interface CarSpec {
  fuel: Fuel;
  /** Engine displacement in cc (0 for EV). */
  cc: number;
  /** Overall length in mm. */
  lengthMm: number;
}

/** GST % under the post-22-Sep-2025 regime (cess folded in / abolished). */
export function deriveGstPct(spec: CarSpec): number {
  if (spec.fuel === "ev") return 5;
  const ccLimit = spec.fuel === "diesel" ? 1500 : 1200;
  const isSmall = spec.cc <= ccLimit && spec.lengthMm <= 4000;
  return isSmall ? 18 : 40;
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
