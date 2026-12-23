/** How the PPF page writes dates and rupees: lakh grouping, whole rupees, "1 April 2042". */
import { inr } from "../../lib/format";

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTH_ABBREVIATIONS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "1 April 2042" for the payout, which is always the first of April. */
export function payoutDateText(year: number): string {
  return `1 ${MONTH_NAMES[3]} ${year}`;
}

/** "2026-12-23" to "23 Dec 2026", for the Rates as of line. */
export function shortDateText(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  return `${day} ${MONTH_ABBREVIATIONS[month - 1]} ${year}`;
}

export const rupeeText = (value: number): string => inr(value);

/** "7.1%", "7.5%", "7%": the typed rate without trailing zeros. */
export const rateText = (ratePct: number): string => `${Number(ratePct.toFixed(4))}%`;
