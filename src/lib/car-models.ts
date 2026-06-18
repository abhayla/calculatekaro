/**
 * Curated catalogue of popular India car variants (planning-grade, 2025).
 *
 * Seeds the Brand → Model → Variant picker so the user picks a real car instead
 * of typing an ex-showroom price + cess band. ~50 variants cover the bulk of
 * Indian new-car volume; the UI also offers a manual "Other" entry for the long
 * tail. Prices are approximate ex-showroom (₹) and should be refreshed quarterly;
 * cc / lengthMm drive the GST-band derivation (see derive.ts).
 */

import type { Fuel } from "./derive";

export type Body = "hatchback" | "sedan" | "suv" | "muv";

export interface CarModel {
  brand: string;
  model: string;
  variant: string;
  /** Approximate ex-showroom price, ₹. */
  exShowroom: number;
  fuel: Fuel;
  /** Engine displacement, cc (0 for EV). */
  cc: number;
  lengthMm: number;
  body: Body;
}

export const CAR_MODELS: CarModel[] = [
  // Maruti Suzuki
  { brand: "Maruti Suzuki", model: "Swift", variant: "LXi", exShowroom: 649_000, fuel: "petrol", cc: 1197, lengthMm: 3860, body: "hatchback" },
  { brand: "Maruti Suzuki", model: "Swift", variant: "ZXi+ AGS", exShowroom: 999_000, fuel: "petrol", cc: 1197, lengthMm: 3860, body: "hatchback" },
  { brand: "Maruti Suzuki", model: "Baleno", variant: "Alpha", exShowroom: 999_000, fuel: "petrol", cc: 1197, lengthMm: 3990, body: "hatchback" },
  { brand: "Maruti Suzuki", model: "Brezza", variant: "ZXi", exShowroom: 1_185_000, fuel: "petrol", cc: 1462, lengthMm: 3995, body: "suv" },
  { brand: "Maruti Suzuki", model: "Grand Vitara", variant: "Alpha 1.5 AT", exShowroom: 1_690_000, fuel: "petrol", cc: 1462, lengthMm: 4345, body: "suv" },
  { brand: "Maruti Suzuki", model: "Ertiga", variant: "ZXi+", exShowroom: 1_330_000, fuel: "petrol", cc: 1462, lengthMm: 4395, body: "muv" },
  { brand: "Maruti Suzuki", model: "Fronx", variant: "Turbo", exShowroom: 1_150_000, fuel: "petrol", cc: 998, lengthMm: 3995, body: "suv" },
  { brand: "Maruti Suzuki", model: "Dzire", variant: "ZXi", exShowroom: 870_000, fuel: "petrol", cc: 1197, lengthMm: 3995, body: "sedan" },

  // Hyundai
  { brand: "Hyundai", model: "i20", variant: "Asta", exShowroom: 985_000, fuel: "petrol", cc: 1197, lengthMm: 3995, body: "hatchback" },
  { brand: "Hyundai", model: "Venue", variant: "SX", exShowroom: 1_150_000, fuel: "petrol", cc: 998, lengthMm: 3995, body: "suv" },
  { brand: "Hyundai", model: "Creta", variant: "SX petrol", exShowroom: 1_680_000, fuel: "petrol", cc: 1497, lengthMm: 4330, body: "suv" },
  { brand: "Hyundai", model: "Creta", variant: "SX diesel AT", exShowroom: 1_950_000, fuel: "diesel", cc: 1493, lengthMm: 4330, body: "suv" },
  { brand: "Hyundai", model: "Verna", variant: "SX turbo", exShowroom: 1_540_000, fuel: "petrol", cc: 1482, lengthMm: 4535, body: "sedan" },
  { brand: "Hyundai", model: "Exter", variant: "SX", exShowroom: 920_000, fuel: "petrol", cc: 1197, lengthMm: 3815, body: "suv" },

  // Tata
  { brand: "Tata", model: "Tiago", variant: "XZ+", exShowroom: 745_000, fuel: "petrol", cc: 1199, lengthMm: 3765, body: "hatchback" },
  { brand: "Tata", model: "Punch", variant: "Creative", exShowroom: 880_000, fuel: "petrol", cc: 1199, lengthMm: 3827, body: "suv" },
  { brand: "Tata", model: "Nexon", variant: "Fearless petrol", exShowroom: 1_250_000, fuel: "petrol", cc: 1199, lengthMm: 3995, body: "suv" },
  { brand: "Tata", model: "Nexon EV", variant: "Empowered+ LR", exShowroom: 1_700_000, fuel: "ev", cc: 0, lengthMm: 3995, body: "suv" },
  { brand: "Tata", model: "Harrier", variant: "Fearless diesel", exShowroom: 2_250_000, fuel: "diesel", cc: 1956, lengthMm: 4605, body: "suv" },
  { brand: "Tata", model: "Tiago EV", variant: "XZ+ LR", exShowroom: 1_120_000, fuel: "ev", cc: 0, lengthMm: 3769, body: "hatchback" },

  // Mahindra
  { brand: "Mahindra", model: "XUV 3XO", variant: "AX7L petrol", exShowroom: 1_500_000, fuel: "petrol", cc: 1197, lengthMm: 3990, body: "suv" },
  { brand: "Mahindra", model: "Scorpio-N", variant: "Z8L diesel", exShowroom: 2_400_000, fuel: "diesel", cc: 2184, lengthMm: 4662, body: "suv" },
  { brand: "Mahindra", model: "Thar", variant: "LX 4x4 diesel", exShowroom: 1_650_000, fuel: "diesel", cc: 2184, lengthMm: 3985, body: "suv" },
  { brand: "Mahindra", model: "XUV700", variant: "AX7 diesel", exShowroom: 2_490_000, fuel: "diesel", cc: 2198, lengthMm: 4695, body: "suv" },
  { brand: "Mahindra", model: "BE 6", variant: "Pack 2", exShowroom: 1_890_000, fuel: "ev", cc: 0, lengthMm: 4371, body: "suv" },

  // Toyota
  { brand: "Toyota", model: "Glanza", variant: "V", exShowroom: 990_000, fuel: "petrol", cc: 1197, lengthMm: 3990, body: "hatchback" },
  { brand: "Toyota", model: "Urban Cruiser Hyryder", variant: "V hybrid", exShowroom: 1_720_000, fuel: "hybrid", cc: 1490, lengthMm: 4365, body: "suv" },
  { brand: "Toyota", model: "Innova Crysta", variant: "GX diesel", exShowroom: 2_050_000, fuel: "diesel", cc: 2393, lengthMm: 4735, body: "muv" },
  { brand: "Toyota", model: "Fortuner", variant: "4x2 AT diesel", exShowroom: 3_640_000, fuel: "diesel", cc: 2755, lengthMm: 4795, body: "suv" },

  // Kia
  { brand: "Kia", model: "Sonet", variant: "HTX petrol", exShowroom: 1_250_000, fuel: "petrol", cc: 998, lengthMm: 3995, body: "suv" },
  { brand: "Kia", model: "Seltos", variant: "HTX diesel", exShowroom: 1_790_000, fuel: "diesel", cc: 1493, lengthMm: 4365, body: "suv" },
  { brand: "Kia", model: "Carens", variant: "Luxury petrol", exShowroom: 1_540_000, fuel: "petrol", cc: 1482, lengthMm: 4540, body: "muv" },

  // Honda
  { brand: "Honda", model: "Amaze", variant: "VX", exShowroom: 930_000, fuel: "petrol", cc: 1199, lengthMm: 3995, body: "sedan" },
  { brand: "Honda", model: "City", variant: "VX", exShowroom: 1_460_000, fuel: "petrol", cc: 1498, lengthMm: 4580, body: "sedan" },

  // MG
  { brand: "MG", model: "Astor", variant: "Sharp", exShowroom: 1_480_000, fuel: "petrol", cc: 1349, lengthMm: 4323, body: "suv" },
  { brand: "MG", model: "ZS EV", variant: "Excite", exShowroom: 1_900_000, fuel: "ev", cc: 0, lengthMm: 4323, body: "suv" },
  { brand: "MG", model: "Comet EV", variant: "Pace", exShowroom: 750_000, fuel: "ev", cc: 0, lengthMm: 2974, body: "hatchback" },

  // Volkswagen / Skoda
  { brand: "Volkswagen", model: "Virtus", variant: "GT 1.5 TSI", exShowroom: 1_790_000, fuel: "petrol", cc: 1498, lengthMm: 4561, body: "sedan" },
  { brand: "Volkswagen", model: "Taigun", variant: "Topline 1.0", exShowroom: 1_350_000, fuel: "petrol", cc: 999, lengthMm: 4221, body: "suv" },
  { brand: "Skoda", model: "Slavia", variant: "Style 1.0", exShowroom: 1_400_000, fuel: "petrol", cc: 999, lengthMm: 4541, body: "sedan" },
  { brand: "Skoda", model: "Kushaq", variant: "Style 1.5", exShowroom: 1_700_000, fuel: "petrol", cc: 1498, lengthMm: 4225, body: "suv" },
];

/** Default car shown on first load (matches the engine's ₹20L SUV defaults). */
export const DEFAULT_MODEL: CarModel = CAR_MODELS.find(
  (m) => m.brand === "Maruti Suzuki" && m.model === "Grand Vitara",
)!;

export function brands(): string[] {
  return [...new Set(CAR_MODELS.map((m) => m.brand))];
}

export function modelsFor(brand: string): string[] {
  return [...new Set(CAR_MODELS.filter((m) => m.brand === brand).map((m) => m.model))];
}

export function variantsFor(brand: string, model: string): CarModel[] {
  return CAR_MODELS.filter((m) => m.brand === brand && m.model === model);
}

export function findVariant(brand: string, model: string, variant: string): CarModel | undefined {
  return CAR_MODELS.find((m) => m.brand === brand && m.model === model && m.variant === variant);
}
