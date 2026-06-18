/**
 * Derivation of car taxes from the car + state — so the user never types a GST
 * band or road-tax %. Sources & rates (India, FY2025-26):
 *
 * - GST: 56th GST Council reform effective 22 Sep 2025 — compensation cess
 *   ABOLISHED. Small car (petrol/CNG/LPG ≤1200cc & ≤4000mm, or diesel ≤1500cc &
 *   ≤4000mm) = 18%; mid/large/SUV = 40%; EV = 5%; hybrid follows the size limits.
 *   (MoF press release, 56th GST Council; ClearTax "GST on cars" 2026.)
 * - Road tax: state motor-vehicle tax, a % of ex-showroom that varies by price
 *   band and fuel. Planning-grade rates for the four most-common states + a
 *   default; EV exempt in KA/DL/TN. (Cars24 / BankBazaar state road-tax tables.)
 */

export type Fuel = "petrol" | "diesel" | "ev" | "cng" | "hybrid";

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

export const ROAD_TAX_STATES = [
  "Maharashtra",
  "Karnataka",
  "Delhi",
  "Tamil Nadu",
  "Other",
] as const;
export type RoadTaxState = (typeof ROAD_TAX_STATES)[number];

interface RoadTaxBand {
  /** Inclusive upper bound of ex-showroom price for this band (Infinity = top). */
  upTo: number;
  petrol: number;
  /** Diesel uplift over petrol, in percentage points. */
  dieselExtra: number;
  cng: number;
}

interface StateRoadTax {
  bands: RoadTaxBand[];
  /** EV road-tax %, often a full exemption. */
  ev: number;
}

// Planning-grade tables. Petrol is the base; diesel = petrol + dieselExtra;
// CNG/LPG use the cng column; EV uses the state `ev` rate.
const ROAD_TAX: Record<RoadTaxState, StateRoadTax> = {
  Maharashtra: {
    bands: [
      { upTo: 1_000_000, petrol: 11, dieselExtra: 2, cng: 7 },
      { upTo: 2_000_000, petrol: 12, dieselExtra: 2, cng: 7 },
      { upTo: Infinity, petrol: 13, dieselExtra: 2, cng: 7 },
    ],
    ev: 4,
  },
  Karnataka: {
    bands: [
      { upTo: 500_000, petrol: 13, dieselExtra: 1, cng: 13 },
      { upTo: 1_000_000, petrol: 14, dieselExtra: 1, cng: 14 },
      { upTo: 2_000_000, petrol: 17, dieselExtra: 1, cng: 17 },
      { upTo: Infinity, petrol: 18, dieselExtra: 1, cng: 18 },
    ],
    ev: 0,
  },
  Delhi: {
    bands: [
      { upTo: 600_000, petrol: 4, dieselExtra: 1.25, cng: 4 },
      { upTo: 1_000_000, petrol: 7, dieselExtra: 1.75, cng: 7 },
      { upTo: Infinity, petrol: 10, dieselExtra: 2.5, cng: 10 },
    ],
    ev: 0,
  },
  "Tamil Nadu": {
    bands: [
      { upTo: 500_000, petrol: 12, dieselExtra: 0, cng: 12 },
      { upTo: 1_000_000, petrol: 13, dieselExtra: 0, cng: 13 },
      { upTo: 2_000_000, petrol: 18, dieselExtra: 0, cng: 18 },
      { upTo: Infinity, petrol: 20, dieselExtra: 0, cng: 20 },
    ],
    ev: 0,
  },
  Other: {
    bands: [{ upTo: Infinity, petrol: 10, dieselExtra: 1, cng: 8 }],
    ev: 5,
  },
};

export function deriveRoadTaxPct(args: { state: string; price: number; fuel: Fuel }): number {
  const table = ROAD_TAX[(args.state as RoadTaxState)] ?? ROAD_TAX.Other;
  if (args.fuel === "ev") return table.ev;
  const band = table.bands.find((b) => args.price <= b.upTo) ?? table.bands[table.bands.length - 1];
  if (args.fuel === "cng") return band.cng;
  if (args.fuel === "diesel") return band.petrol + band.dieselExtra;
  return band.petrol; // petrol / hybrid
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
