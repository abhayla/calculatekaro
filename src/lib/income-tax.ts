/**
 * India income tax for an individual under the NEW regime only (owner decision 2026-12-11:
 * the old regime is not modelled anywhere on the site), Tax Year 2026-27.
 *
 * Slabs 0/5/10/15/20/25/30% at ₹4L steps, standard deduction ₹75,000 for salaried income,
 * rebate up to ₹60,000 when taxable income is at most ₹12L (with marginal relief just above),
 * surcharge 10/15/25% above ₹50L / ₹1Cr / ₹2Cr with marginal relief, 4% cess. Unchanged from
 * 2025-26. Sources: https://cleartax.in/c/section-115bac-for-new-tax-regime and
 * https://www.caclubindia.com/articles/deductions-allowed-to-salaried-individuals-under-new-tax-regime-for-fy-202627-54941.asp
 * Planning-grade, not tax advice.
 */

/** Slab boundaries as [upper bound, rate]. */
const SLABS: ReadonlyArray<readonly [number, number]> = [
  [400_000, 0],
  [800_000, 0.05],
  [1_200_000, 0.1],
  [1_600_000, 0.15],
  [2_000_000, 0.2],
  [2_400_000, 0.25],
  [Infinity, 0.3],
];

/** Standard deduction from salary income (₹ a year). */
export const STANDARD_DEDUCTION = 75_000;
/** Rebate: tax is nil when taxable income is at most the ceiling. */
export const REBATE = { amount: 60_000, ceiling: 1_200_000 } as const;
/** Surcharge bands as [taxable income above, rate]. */
const SURCHARGE_BANDS: ReadonlyArray<readonly [number, number]> = [
  [5_000_000, 0.1],
  [10_000_000, 0.15],
  [20_000_000, 0.25],
];
const CESS_RATE = 0.04;

export interface TaxResult {
  /** Income after the standard deduction (₹). */
  taxable: number;
  /** Slab tax before rebate, surcharge and cess (₹). */
  baseTax: number;
  rebate: number;
  /** Relief just above the rebate ceiling: tax is capped at the income over ₹12L. */
  marginalRelief: number;
  /** Surcharge after its own marginal relief (₹). */
  surcharge: number;
  surchargeMarginalRelief: number;
  cess: number;
  /** Final tax payable including cess (₹). */
  totalTax: number;
}

function slabTax(taxable: number): number {
  let tax = 0;
  let lower = 0;
  for (const [upper, rate] of SLABS) {
    if (taxable <= lower) break;
    tax += (Math.min(taxable, upper) - lower) * rate;
    lower = upper;
  }
  return tax;
}

export interface SlabRow {
  lower: number;
  /** `Infinity` for the open top slab. */
  upper: number;
  rate: number;
  incomeInSlab: number;
  taxForSlab: number;
}

/** The slabs a taxable income reaches; the rows add up to `incomeTax(...).baseTax`. */
export function slabBreakdown(taxable: number): SlabRow[] {
  const rows: SlabRow[] = [];
  let lower = 0;
  for (const [upper, rate] of SLABS) {
    if (taxable <= lower) break;
    const incomeInSlab = Math.min(taxable, upper) - lower;
    rows.push({ lower, upper, rate, incomeInSlab, taxForSlab: incomeInSlab * rate });
    lower = upper;
  }
  return rows;
}

/** The highest surcharge band a taxable income reaches, or none. */
function surchargeBand(taxable: number): { floor: number; rate: number } {
  let band = { floor: 0, rate: 0 };
  for (const [floor, rate] of SURCHARGE_BANDS) {
    if (taxable > floor) band = { floor, rate };
  }
  return band;
}

/**
 * Income tax for a year. Pass income before the standard deduction with `salaried: true`
 * (the ₹75,000 is taken off first), or an already-net taxable income without it.
 */
export function incomeTax(income: number, opts: { salaried?: boolean } = {}): TaxResult {
  const safeIncome = Number.isFinite(income) ? income : 0;
  const taxable = Math.max(0, safeIncome - (opts.salaried ? STANDARD_DEDUCTION : 0));
  const baseTax = slabTax(taxable);
  const rebate = taxable <= REBATE.ceiling ? Math.min(REBATE.amount, baseTax) : 0;
  let afterRebate = baseTax - rebate;

  let marginalRelief = 0;
  if (taxable > REBATE.ceiling) {
    const excess = taxable - REBATE.ceiling;
    if (afterRebate > excess) {
      marginalRelief = afterRebate - excess;
      afterRebate = excess;
    }
  }

  // Surcharge marginal relief: just above a band floor, tax plus surcharge may not exceed
  // the tax at the floor plus the income above the floor.
  const band = surchargeBand(taxable);
  let surcharge = afterRebate * band.rate;
  let surchargeMarginalRelief = 0;
  if (surcharge > 0) {
    // Tax payable on an income of exactly the floor, including the lower band's surcharge.
    const taxAtFloor = slabTax(band.floor) * (1 + surchargeBand(band.floor).rate);
    const cap = taxAtFloor + (taxable - band.floor);
    const relief = afterRebate + surcharge - cap;
    if (relief > 0) {
      surchargeMarginalRelief = Math.min(relief, surcharge);
      surcharge -= surchargeMarginalRelief;
    }
  }

  const cess = (afterRebate + surcharge) * CESS_RATE;
  return { taxable, baseTax, rebate, marginalRelief, surcharge, surchargeMarginalRelief, cess, totalTax: afterRebate + surcharge + cess };
}
