/** How the Sukanya Samriddhi page writes dates and rupees: lakh grouping, whole rupees, "1 April 2047". */
import { inr } from "../../lib/format";

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTH_ABBREVIATIONS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2047-04-01" to "1 April 2047", for the payout date. */
export function longDateText(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  return `${day} ${MONTH_NAMES[month - 1]} ${year}`;
}

/** "2026-12-23" to "23 Dec 2026", for the Rates as of line. */
export function shortDateText(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  return `${day} ${MONTH_ABBREVIATIONS[month - 1]} ${year}`;
}

export const rupeeText = (value: number): string => inr(value);

/** "8.2%", "8.5%", "8%": the typed rate without trailing zeros. */
export const rateText = (ratePct: number): string => `${Number(ratePct.toFixed(4))}%`;
