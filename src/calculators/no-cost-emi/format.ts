/** How the No-cost EMI page writes rupees, rates and dates. */

const RATE_SPELLED_OUT_LIMIT = 1_000_000;
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "₹1,616": whole rupees (half up) with lakh grouping. */
export function rupeesText(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

/** "11.29%": two decimals with lakh grouping; "0.00%" for exactly 0; "less than 0.01%" for a tiny rate; "more than 10,00,000%" above that. */
export function rateText(pct: number): string {
  if (pct === 0) return "0.00%";
  if (pct > RATE_SPELLED_OUT_LIMIT) return "more than 10,00,000%";
  const written = pct.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return written === "0.00" ? "less than 0.01%" : `${written}%`;
}

/** "23 Dec 2026" from "2026-12-23". */
export function dayText(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  return `${day} ${MONTH_NAMES[month - 1]} ${year}`;
}
