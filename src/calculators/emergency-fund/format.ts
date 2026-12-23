/** How the emergency fund page writes rupees, months of cover and durations. */

const MONTHS_PER_YEAR = 12;

const unit = (n: number, word: string): string => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "₹2,40,000": whole rupees with lakh grouping. */
export function rupeesText(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

/** "6 months", "1 month", "4.5 months", "1.3 months": one decimal, half up, a trailing ".0" dropped. */
export function coverText(months: number): string {
  const rounded = Math.round(months * 10 + 1e-9) / 10;
  return unit(rounded, "month");
}

/** "1 year 6 months", "27 years", "11 months", "1 month" for a whole number of months. */
export function durationText(months: number): string {
  const years = Math.floor(months / MONTHS_PER_YEAR);
  const rest = months % MONTHS_PER_YEAR;
  return [years > 0 ? unit(years, "year") : "", rest > 0 ? unit(rest, "month") : ""].filter(Boolean).join(" ");
}
