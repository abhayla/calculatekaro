/** INR formatting helpers — Indian digit grouping + lakh-scale display. */

/** Group an integer with the Indian numbering system, e.g. 1750000 -> "17,50,000". */
export function inrGroup(value: number): string {
  const rounded = Math.round(value);
  const sign = rounded < 0 ? "-" : "";
  return sign + new Intl.NumberFormat("en-IN").format(Math.abs(rounded));
}

/** Full grouped INR with the ₹ symbol, e.g. 1750000 -> "₹17,50,000". */
export function inr(value: number): string {
  return `₹${inrGroup(value)}`;
}

/**
 * Short-scale INR matching the mockup's `inrShort`: ₹..Cr above a crore,
 * ₹..L above a lakh, else grouped rupees. Negatives use a true minus sign (−).
 */
export function inrShort(value: number): string {
  const n = Math.round(value);
  const abs = Math.abs(n);
  const sign = n < 0 ? "−" : "";
  if (abs >= 1e7) return `${sign}₹${(abs / 1e7).toFixed(2)}Cr`;
  if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(2)}L`;
  return `${sign}₹${abs.toLocaleString("en-IN")}`;
}
