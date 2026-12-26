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
  if (abs >= 1e7 || Math.round(abs / 1e3) / 100 >= 100) return `${sign}₹${(abs / 1e7).toFixed(2)}Cr`;
  if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(2)}L`;
  return `${sign}₹${abs.toLocaleString("en-IN")}`;
}

/** Lakh/crore written out for a share image, e.g. 5600897 -> "₹56 lakh", 12345678 -> "₹1.23 crore"; under a lakh stays in grouped rupees. */
export function inrWords(value: number): string {
  if (!Number.isFinite(value)) throw new Error(`[format.inrWords] cannot write ${value} as rupees`);
  const n = Math.round(value);
  const abs = Math.abs(n);
  const sign = n < 0 ? "−" : "";
  const trim = (x: number, digits: number) => String(Number(x.toFixed(digits)));
  if (abs >= 1e7 || Number(trim(abs / 1e5, 1)) >= 100) return `${sign}₹${trim(abs / 1e7, 2)} crore`;
  if (abs >= 1e5) return `${sign}₹${trim(abs / 1e5, 1)} lakh`;
  return `${sign}₹${abs.toLocaleString("en-IN")}`;
}

const MONTH_ABBREVIATIONS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2027-01-15" -> "Jan 2027"; "" when the date is missing or malformed. */
export function monthYear(iso: string): string {
  const match = /^(\d{4})-(\d{2})/.exec(iso);
  return match ? `${MONTH_ABBREVIATIONS[Number(match[2]) - 1] ?? ""} ${match[1]}`.trim() : "";
}
