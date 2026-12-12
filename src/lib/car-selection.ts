/**
 * Generic car specs the user enters (or accepts): fuel + engine cc + length.
 * These derive the GST band (see derive.ts); price and road-tax % are plain
 * editable inputs. No brand/model/state — state-agnostic and generic.
 */

import { carPerquisiteMonthly, deriveGstPct, type CarSpec, type Fuel } from "./derive";
import type { Inputs } from "./car-finance";

export interface CarSelection {
  fuel: Fuel;
  cc: number;
  lengthMm: number;
}

/** Default specs: a ~₹20L mid SUV (petrol, >1.2L, >4m → 40% GST). */
export const INITIAL_CAR: CarSelection = { fuel: "petrol", cc: 1462, lengthMm: 4345 };

export function specOf(sel: CarSelection): CarSpec {
  return { fuel: sel.fuel, cc: sel.cc, lengthMm: sel.lengthMm };
}

/** Engine-input patch derived from the car specs: the GST band and the employer-car perquisite (by engine size). */
export function deriveInputsFromCar(sel: CarSelection): Partial<Inputs> {
  return { gstPct: deriveGstPct(specOf(sel)), perqMonthly: carPerquisiteMonthly(sel.cc) };
}
