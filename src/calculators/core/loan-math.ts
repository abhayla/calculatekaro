/** Loan arithmetic shared by calculators. Pure, framework-free. */

const MONTHS_PER_YEAR = 12;

/** EMI = P·r·(1+r)^n / ((1+r)^n − 1), r = yearly rate / 12; P/n when the rate is zero. */
export function emiFor(principal: number, annualRatePct: number, months: number): number {
  const n = Math.max(1, Math.round(months));
  const r = annualRatePct / 100 / MONTHS_PER_YEAR;
  if (principal <= 0) return 0;
  if (r === 0) return principal / n;
  const growth = Math.pow(1 + r, n);
  return (principal * r * growth) / (growth - 1);
}
