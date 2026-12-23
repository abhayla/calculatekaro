/** How the CAGR page writes percents and rupees: Indian grouping, 2 decimals, a true minus sign, never "−0.00%". */

const MINUS = "−";
const MAX_SHOWN_RATE_PCT = 1_000_000;

const grouped = (value: number): string => value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** |x| rounded half up to 2 decimals. A fall short of a total loss never rounds up to 100.00 (only an end value of 0 reads as a total loss). */
function roundedMagnitude(x: number): number {
  const rounded = Math.round(Math.abs(x) * 100) / 100;
  return x < 0 && Math.abs(x) < 100 && rounded >= 100 ? 99.99 : rounded;
}

/** "14.87%", "−7.17%", "0.00%" (a value that rounds to zero carries no sign). */
export function percentText(x: number): string {
  const magnitude = roundedMagnitude(x);
  return `${x < 0 && magnitude > 0 ? MINUS : ""}${grouped(magnitude)}%`;
}

/** The yearly rate as the headline and the breakdown write it; a rate above 10,00,000% is not spelled out. */
export function cagrText(ratePct: number): string {
  return ratePct > MAX_SHOWN_RATE_PCT ? "more than 10,00,000%" : percentText(ratePct);
}

/** The Total growth tile: percent with a sign on a non-zero value. */
export function growthTileText(growthPct: number): string {
  const magnitude = roundedMagnitude(growthPct);
  if (magnitude === 0) return "0.00%";
  return `${growthPct < 0 ? MINUS : "+"}${grouped(magnitude)}%`;
}

/** The Gain tile: whole rupees with lakh grouping and a sign on a non-zero value. */
export function gainTileText(gain: number): string {
  const rupees = Math.round(Math.abs(gain));
  if (rupees === 0) return "₹0";
  return `${gain < 0 ? MINUS : "+"}₹${rupees.toLocaleString("en-IN")}`;
}

export const MAX_SHOWN_RATE = MAX_SHOWN_RATE_PCT;
