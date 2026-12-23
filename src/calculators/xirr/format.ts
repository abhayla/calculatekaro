/** How the XIRR page writes percents and rupees: Indian grouping, 2 decimals, a true minus sign, never "−0.00%". */

const MINUS = "−";
export const MAX_SHOWN_RATE_PCT = 1_000_000;
const NEAR_TOTAL_LOSS_SHOWN = 99.99;

const grouped = (value: number): string => value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** |x| rounded half away from zero to 2 decimals; a fall short of a total loss is held at 99.99 so it never reads as one. */
export function roundedMagnitude(x: number): number {
  const rounded = Math.round(Math.abs(x) * 100) / 100;
  return x < 0 && x !== -100 && rounded >= 100 ? NEAR_TOTAL_LOSS_SHOWN : rounded;
}

/** True when the rate, rounded to 2 decimals, is above the largest rate the page spells out. */
export const isAboveCap = (ratePct: number): boolean => roundedMagnitude(ratePct) > MAX_SHOWN_RATE_PCT && ratePct > 0;

/** "15.51%", "−7.17%", "0.00%" (no sign on a value that rounds to zero), or "more than 10,00,000%". */
export function percentText(ratePct: number): string {
  if (isAboveCap(ratePct)) return "more than 10,00,000%";
  const magnitude = roundedMagnitude(ratePct);
  return `${ratePct < 0 && magnitude > 0 ? MINUS : ""}${grouped(magnitude)}%`;
}

const wholeRupees = (n: number): string => Math.round(Math.abs(n)).toLocaleString("en-IN");

/** The Put in tile: whole rupees, no sign. */
export const putInTileText = (amount: number): string => `₹${wholeRupees(amount)}`;

/** The Gain tile: whole rupees with a sign on a non-zero value. */
export function gainTileText(gain: number): string {
  if (Math.round(Math.abs(gain)) === 0) return "₹0";
  return `${gain < 0 ? MINUS : "+"}₹${wholeRupees(gain)}`;
}
