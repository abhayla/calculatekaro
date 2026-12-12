/**
 * Derivation of the car's GST band from generic specs — so the user picks no
 * brand/model/state, just enters (or accepts) fuel, engine size and length; GST is never typed.
 * Source (India):
 *
 * GST: 56th GST Council reform effective 22 Sep 2025 — compensation cess
 * ABOLISHED. Small car (petrol/CNG/LPG ≤1200cc & ≤4000mm, or diesel ≤1500cc &
 * ≤4000mm) = 18%; mid/large/SUV = 40%; hybrid follows the size limits.
 * (MoF press release, 56th GST Council; ClearTax "GST on cars" 2026.)
 *
 * EVs are intentionally OUT of this calculator (they get a dedicated EV calculator).
 *
 * Road tax is a plain editable % of ex-showroom (an Advanced input of the car module).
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

/**
 * Taxable perquisite (₹/month) for an employer-owned car whose running costs the employer pays.
 * Income-tax Rules 2026, effective 1-Apr-2026: ₹5,000 up to 1.6 litres, ₹7,000 above (driver extra, not modelled).
 * https://upstox.com/news/personal-finance/tax/final-income-tax-rules-2026-notified-hra-to-new-vs-old-regime-what-salaried-employees-must-know/article-191015
 */
export const CAR_PERQUISITE_CC_LIMIT = 1600;
export const CAR_PERQUISITE_MONTHLY = { small: 5_000, large: 7_000 } as const;
export function carPerquisiteMonthly(cc: number): number {
  return cc > CAR_PERQUISITE_CC_LIMIT ? CAR_PERQUISITE_MONTHLY.large : CAR_PERQUISITE_MONTHLY.small;
}
