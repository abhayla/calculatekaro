/** How the stock average page writes rupees, shares and percents: Indian grouping, a true minus sign, never "−₹0" or "−0.00%". */

const MINUS = "−";
const PAISE = 100;

const grouped = (value: number, decimals: number): string => value.toLocaleString("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
const roundedPaise = (x: number): number => Math.round(Math.abs(x) * PAISE) / PAISE;
const signOf = (x: number, magnitude: number): string => (x < 0 && magnitude > 0 ? MINUS : "");

/** Any rupee amount: whole rupees when it is whole to the paisa, otherwise 2 decimals ("₹80,000", "₹2,500.25"). */
export function moneyText(x: number): string {
  const magnitude = roundedPaise(x);
  const text = Number.isInteger(magnitude) ? grouped(magnitude, 0) : grouped(magnitude, 2);
  return `${signOf(x, magnitude)}₹${text}`;
}

/** A price or average, always with 2 decimals ("₹250.00"). */
export function priceText(x: number): string {
  const magnitude = roundedPaise(x);
  return `${signOf(x, magnitude)}₹${grouped(magnitude, 2)}`;
}

/** Shares as typed: up to 4 decimals, trailing zeros dropped, lakh grouping. */
export function sharesText(x: number): string {
  const rounded = Math.round(x * 10_000) / 10_000;
  return rounded.toLocaleString("en-IN", { maximumFractionDigits: 4 });
}

/** "+₹10,000 (+12.50%)", "−₹2,000 (−2.50%)", "₹0"; no percent when nothing was spent. */
export function profitText(profit: number, spent: number): string {
  const magnitude = roundedPaise(profit);
  if (magnitude === 0) return "₹0";
  const sign = profit < 0 ? MINUS : "+";
  const money = `${sign}${moneyText(magnitude)}`;
  if (!(spent > 0)) return money;
  const pct = roundedPaise((profit / spent) * 100);
  return pct === 0 ? money : `${money} (${sign}${grouped(pct, 2)}%)`;
}
