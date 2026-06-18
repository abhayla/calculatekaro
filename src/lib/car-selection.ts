/**
 * Bridges the car picker to the finance engine: holds what the user picked
 * (or typed manually) and derives the price / GST% / road-tax% the engine needs,
 * so those are never asked of the user directly.
 */

import { DEFAULT_MODEL, findVariant } from "./car-models";
import { deriveGstPct, deriveRoadTaxPct, type CarSpec, type Fuel } from "./derive";
import type { Inputs } from "./car-finance";

export interface CarSelection {
  /** Manual entry (price + fuel + segment typed) instead of the model picker. */
  manual: boolean;
  brand: string;
  model: string;
  variant: string;
  state: string;
  fuel: Fuel;
  cc: number;
  lengthMm: number;
}

export const INITIAL_CAR: CarSelection = {
  manual: false,
  brand: DEFAULT_MODEL.brand,
  model: DEFAULT_MODEL.model,
  variant: DEFAULT_MODEL.variant,
  state: "Maharashtra",
  fuel: DEFAULT_MODEL.fuel,
  cc: DEFAULT_MODEL.cc,
  lengthMm: DEFAULT_MODEL.lengthMm,
};

export function specOf(sel: CarSelection): CarSpec {
  return { fuel: sel.fuel, cc: sel.cc, lengthMm: sel.lengthMm };
}

/**
 * Patch for the engine inputs from a car selection. In picker mode the price is
 * taken from the chosen variant; in manual mode the user's current price stands
 * and only GST/road-tax are (re)derived.
 */
export function deriveInputsFromCar(sel: CarSelection, base: Inputs): Partial<Inputs> {
  const gstPct = deriveGstPct(specOf(sel));
  let price = base.price;
  if (!sel.manual) {
    const v = findVariant(sel.brand, sel.model, sel.variant);
    // Invalid picker selection (no matching variant): no-op rather than pairing
    // one car's price with another's GST band.
    if (!v) return {};
    price = v.exShowroom;
  }
  const roadTaxPct = deriveRoadTaxPct({ state: sel.state, price, fuel: sel.fuel });
  return sel.manual ? { gstPct, roadTaxPct } : { price, gstPct, roadTaxPct };
}

/** Road-tax % re-derived for a (possibly manually edited) ex-showroom price. */
export function roadTaxForPrice(sel: CarSelection, price: number): number {
  return deriveRoadTaxPct({ state: sel.state, price, fuel: sel.fuel });
}
