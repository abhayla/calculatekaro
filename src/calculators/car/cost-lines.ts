import type { ScenarioResult } from "../../lib/car-finance";

const MONTHS_PER_YEAR = 12;

/** Income tax and GST the buyer gets back over the hold, net of the tax due when the car sells above its written-down value. TCS is left out: it is paid and credited back in full. */
export function carTaxSaved(r: ScenarioResult): number {
  return r.depSaved + r.intSaved + r.opexSaved + r.itc + r.itcOpex - r.clawback;
}

export interface CostLine {
  label: string;
  value: number;
}

/** The cost lines behind one scenario's net figure; they add up to `net` exactly. Zero lines are dropped. */
export function costLines(r: ScenarioResult, isEmployerCar: boolean): CostLine[] {
  if (isEmployerCar) return [{ label: "Tax on the employer-car perquisite", value: r.net }];
  return [
    { label: "Paid for the car (price, road tax, registration)", value: r.acq + r.commercial + (r.tcs - r.tcsCredit) },
    { label: "Lease rentals", value: r.rental },
    { label: "Loan interest", value: r.interest },
    { label: "Running costs", value: r.opex },
    { label: "Return given up on money locked in the car", value: r.opp },
    { label: "Resale value", value: -r.resale },
    { label: "Tax saved", value: -carTaxSaved(r) },
  ].filter((line) => Math.abs(line.value) >= 0.5);
}

/** Net cost spread evenly over the months the car is kept. */
export function netCostPerMonth(net: number, years: number): number {
  return Math.round(net / (Math.max(1, years) * MONTHS_PER_YEAR));
}
