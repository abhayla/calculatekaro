/** How the Retirement and FIRE page writes rupees. */

const CRORE = 10_000_000;
const LAKH = 100_000;

const plain = (n: number): string => n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
const roundTo2 = (n: number): number => Math.round(n * 100 + 1e-9) / 100;

/** "₹7.68 crore", "₹45.5 lakh", "₹62,000": two decimals in the unit, zeros dropped; a figure that rounds up to 100 lakh prints as 1 crore. */
export function moneyText(amount: number): string {
  const n = Math.round(amount * 100) / 100;
  if (n >= CRORE) return `₹${plain(roundTo2(n / CRORE))} crore`;
  if (n >= LAKH) {
    const lakh = roundTo2(n / LAKH);
    return lakh >= 100 ? `₹${plain(roundTo2(n / CRORE))} crore` : `₹${plain(lakh)} lakh`;
  }
  return `₹${Math.round(n).toLocaleString("en-IN")}`;
}

/** "₹2,87,175": whole rupees, Indian grouping, never lakh or crore. */
export const rupeesText = (amount: number): string => `₹${Math.round(amount).toLocaleString("en-IN")}`;

/** A monthly saving rounded up to the next rupee, so saving that much is on track. */
export const roundedUpRupees = (amount: number): string => rupeesText(Math.ceil(amount - 1e-9));
