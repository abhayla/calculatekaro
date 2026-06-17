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
 * Lakh-scale display matching the mockup, e.g. 1717000 -> "₹17.17L".
 * `decimals` lets KPIs show one place (₹4.48L) while cards/donut show two.
 */
export function inrLakh(value: number, decimals = 2): string {
  const sign = value < 0 ? "-" : "";
  const lakhs = Math.abs(value) / 100_000;
  return `${sign}₹${lakhs.toFixed(decimals)}L`;
}

/** Lakh value WITHOUT the ₹/L wrappers — for chart axis labels like "21.65". */
export function toLakhNumber(value: number, decimals = 2): string {
  return (value / 100_000).toFixed(decimals);
}
