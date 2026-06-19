/**
 * Salary & Tax Optimizer engine (India, FY2025-26).
 *
 * Pure calculation core for the CTC calculator: decomposes a CTC into its
 * take-home vs phantom (employer-borne) parts, computes income tax under BOTH
 * the new and old regimes, models the statutory caps of every restructuring
 * lever, and solves for the tax-optimal allocation + winning regime.
 *
 * Tax facts are validated FY2025-26 figures from docs/calc-2-ctc/
 * VALUE-AND-USE-CASES.md. Planning-grade, not tax advice. No React, no I/O —
 * mirrors the pure-function + typed-interface convention of car-finance.ts.
 */

export type Regime = "new" | "old";

export interface Inputs {
  /** Basic salary as a % of CTC (drives EPF, gratuity, HRA, NPS 80CCD(2)). */
  basicPct: number;
  /** HRA component as a % of Basic. */
  hraPct: number;
  /** Annual rent paid (₹) — feeds the HRA min-of-three exemption. */
  annualRent: number;
  /** Metro city → 50% of Basic HRA limb; non-metro → 40%. */
  metro: boolean;
  /** Annual professional tax (₹) — state levy, capped ₹2,500/yr (₹2,400 common). */
  professionalTax: number;
  /** Whether the taxpayer is salaried (eligible for the standard deduction). */
  salaried: boolean;
  /** 80D medical-premium cap to assume in old-regime optimisation (self+parents). */
  medicalPremiumCap: number;
  /** Whether the employer offers an NPS 80CCD(2) contribution — if false, the NPS
   *  lever is zeroed in both regimes (the user can't route Basic there). */
  employerNps: boolean;
}

/** Allocation of every lever (₹/yr) chosen by optimize(). */
export interface Allocation {
  nps80CCD2: number;
  hraExempt?: number;
  meal?: number;
  sec80C?: number;
  sec80CCD1B?: number;
  sec80D?: number;
  sec24b?: number;
}

export interface OptimizeResult {
  winningRegime: Regime;
  /** Optimised tax under the new regime (levers filled to cap). */
  taxNew: number;
  /** Optimised tax under the old regime (levers filled to cap). */
  taxOld: number;
  /** New-regime tax with NO levers (baseline, for delta reporting). */
  taxNewBaseline: number;
  /** Old-regime tax with NO levers (baseline). */
  taxOldBaseline: number;
  /** Tax saved by the winning optimised structure vs the cheaper unstructured regime baseline. */
  taxSaved: number;
  allocation: Allocation;
}

export interface TaxResult {
  /** Taxable income after deductions (₹). */
  taxable: number;
  /** Slab tax before rebate, surcharge and cess (₹). */
  baseTax: number;
  /** Section 87A rebate applied (₹). */
  rebate: number;
  /** Section 87A marginal relief applied (new regime only, ₹) — caps tax at income over ₹12L. */
  marginalRelief: number;
  /** Surcharge on high incomes (₹). */
  surcharge: number;
  /** 4% health & education cess on (tax + surcharge) (₹). */
  cess: number;
  /** Final tax payable (₹). */
  totalTax: number;
}

export interface CTCDecomposition {
  ctc: number;
  basic: number;
  hra: number;
  /** Employer EPF contribution (12% of Basic) — part of CTC, not take-home. */
  employerEPF: number;
  /** Gratuity provision (4.81% of Basic) — part of CTC, not take-home. */
  gratuity: number;
  /** Employee EPF contribution (12% of Basic) — reduces take-home. */
  employeeEPF: number;
  professionalTax: number;
  /** Gross salary in hand before statutory deductions = CTC − employer EPF − gratuity. */
  grossSalary: number;
  /** Phantom CTC: employer components that never reach the employee (EPF + gratuity). */
  phantom: number;
  /** Net annual cash after employee EPF + professional tax (pre-income-tax). */
  takeHome: number;
}

// ---- FY2025-26 statutory constants -----------------------------------------

/** New-regime slab boundaries (upper bound, rate) — 0/5/10/15/20/25/30%. */
const NEW_SLABS: Array<[number, number]> = [
  [400_000, 0],
  [800_000, 0.05],
  [1_200_000, 0.1],
  [1_600_000, 0.15],
  [2_000_000, 0.2],
  [2_400_000, 0.25],
  [Infinity, 0.3],
];

/** Old-regime slab boundaries — 0/5/20/30%. */
const OLD_SLABS: Array<[number, number]> = [
  [250_000, 0],
  [500_000, 0.05],
  [1_000_000, 0.2],
  [Infinity, 0.3],
];

const STANDARD_DEDUCTION: Record<Regime, number> = { new: 75_000, old: 50_000 };

/** Section 87A: rebate amount and the taxable-income ceiling it applies up to. */
const REBATE: Record<Regime, { amount: number; ceiling: number }> = {
  new: { amount: 60_000, ceiling: 1_200_000 },
  old: { amount: 12_500, ceiling: 500_000 },
};

const CESS_RATE = 0.04;

/** Surcharge bands: [taxable-income lower bound, rate]. Old regime tops out at 37%;
 *  the new regime caps surcharge at 25% (the ₹5Cr+ 37% band was removed). */
const SURCHARGE_BANDS: Record<Regime, Array<[number, number]>> = {
  new: [
    [5_000_000, 0.1],
    [10_000_000, 0.15],
    [20_000_000, 0.25],
  ],
  old: [
    [5_000_000, 0.1],
    [10_000_000, 0.15],
    [20_000_000, 0.25],
    [50_000_000, 0.37],
  ],
};

/** Slab tax on a taxable income for the given slab table. */
function slabTax(taxable: number, slabs: Array<[number, number]>): number {
  let tax = 0;
  let lower = 0;
  for (const [upper, rate] of slabs) {
    if (taxable <= lower) break;
    const band = Math.min(taxable, upper) - lower;
    tax += band * rate;
    lower = upper;
  }
  return tax;
}

/** Surcharge rate for a taxable income in the given regime (highest band reached). */
function surchargeRate(taxable: number, regime: Regime): number {
  let rate = 0;
  for (const [floor, r] of SURCHARGE_BANDS[regime]) {
    if (taxable > floor) rate = r;
  }
  return rate;
}

/**
 * Income tax on a TAXABLE income (already net of deductions) under one regime.
 * When `opts.salaried` is set, the regime's standard deduction is subtracted
 * first, so callers may pass GROSS income for the salaried zero-tax thresholds
 * (₹12.75L new / ₹5.5L old).
 *
 * 87A rebate zeroes the tax up to the regime ceiling. In the NEW regime, 87A
 * also grants MARGINAL RELIEF just past the ₹12L ceiling: the tax (before cess)
 * is capped at the income in excess of ₹12L, so ₹1 over the line costs ~₹1 of
 * tax (not the full slab amount). The old regime's 87A has no marginal relief.
 * Surcharge and the 4% cess apply only to income past the rebate ceiling.
 */
export function computeTax(
  income: number,
  regime: Regime,
  opts: { salaried?: boolean } = {},
): TaxResult {
  const sd = opts.salaried ? STANDARD_DEDUCTION[regime] : 0;
  const taxable = Math.max(0, income - sd);
  const slabs = regime === "new" ? NEW_SLABS : OLD_SLABS;
  const baseTax = slabTax(taxable, slabs);

  const { amount, ceiling } = REBATE[regime];
  const rebate = taxable <= ceiling ? Math.min(amount, baseTax) : 0;
  let afterRebate = baseTax - rebate;

  let marginalRelief = 0;
  if (regime === "new" && taxable > ceiling) {
    const excess = taxable - ceiling;
    if (afterRebate > excess) {
      marginalRelief = afterRebate - excess;
      afterRebate = excess;
    }
  }

  const surcharge = afterRebate * surchargeRate(taxable, regime);
  const cess = (afterRebate + surcharge) * CESS_RATE;
  const totalTax = afterRebate + surcharge + cess;

  return { taxable, baseTax, rebate, marginalRelief, surcharge, cess, totalTax };
}

/** True only inside the narrow band just past the new-regime ₹12L rebate ceiling,
 *  where restructuring ₹taxable back under ₹12L recovers the whole ₹60k rebate. */
export function detectRebateCliff(taxable: number, regime: Regime): boolean {
  if (regime !== "new") return false;
  const ceiling = REBATE.new.ceiling;
  // The marginal-relief cushion runs to ~₹12.7L; past it the cliff no longer bites.
  return taxable > ceiling && taxable <= 1_270_000;
}

/**
 * Decompose a CTC into Basic/HRA, the phantom employer components (employer EPF
 * + gratuity provision, which are in CTC but never reach the employee), and the
 * pre-income-tax take-home (gross less employee EPF and professional tax).
 */
export function decomposeCTC(ctc: number, inp: Inputs): CTCDecomposition {
  const basic = ctc * (inp.basicPct / 100);
  const hra = basic * (inp.hraPct / 100);
  const employerEPF = basic * 0.12;
  const gratuity = basic * 0.0481;
  const employeeEPF = basic * 0.12;
  const phantom = employerEPF + gratuity;
  const grossSalary = ctc - phantom;
  const takeHome = grossSalary - employeeEPF - inp.professionalTax;
  return {
    ctc,
    basic,
    hra,
    employerEPF,
    gratuity,
    employeeEPF,
    professionalTax: inp.professionalTax,
    grossSalary,
    phantom,
    takeHome,
  };
}

export interface LeverCaps {
  /** NPS employer 80CCD(2) = 14% of Basic — the only structural new-regime lever. */
  nps80CCD2: number;
  /** Car-lease perquisite small-car monthly taxable value (₹). Both regimes. */
  carLeasePerqMonthly: number;
  /** Car-lease perquisite large-car (>1.6L cc) monthly taxable value (₹). */
  carLeasePerqMonthlyLarge: number;
  /** Meal-coupon cap ₹26,400/yr — OLD only (0 in new). */
  meal: number;
  /** HRA exemption (min-of-three) — OLD only (0 in new). */
  hraExempt: number;
  /** 80C ₹1.5L — OLD only. */
  sec80C: number;
  /** 80CCD(1B) ₹50k — OLD only. */
  sec80CCD1B: number;
  /** 80D medical — OLD only. */
  sec80D: number;
  /** §24b home-loan interest ₹2L — OLD only. */
  sec24b: number;
}

/**
 * Statutory caps for every restructuring lever, in the given regime. New-regime-
 * ineligible levers return 0 so callers never allocate them. NPS 80CCD(2) and the
 * car-lease perquisite survive into the new regime; everything else is old-only.
 */
export function leverCaps(
  basic: number,
  regime: Regime,
  opts: { hraComponent?: number; annualRent?: number; metro?: boolean } = {},
): LeverCaps {
  const old = regime === "old";
  const nps80CCD2 = basic * 0.14;

  let hraExempt = 0;
  if (old && opts.hraComponent !== undefined && opts.annualRent !== undefined) {
    const limbHra = opts.hraComponent;
    const limbRent = Math.max(0, opts.annualRent - 0.1 * basic);
    const limbBasic = basic * (opts.metro ? 0.5 : 0.4);
    hraExempt = Math.max(0, Math.min(limbHra, limbRent, limbBasic));
  }

  return {
    nps80CCD2,
    carLeasePerqMonthly: 1_800,
    carLeasePerqMonthlyLarge: 2_400,
    meal: old ? 26_400 : 0,
    hraExempt,
    sec80C: old ? 150_000 : 0,
    sec80CCD1B: old ? 50_000 : 0,
    sec80D: old ? 50_000 : 0,
    sec24b: old ? 200_000 : 0,
  };
}

/** Total old-only deduction value from a fully-filled lever set (HRA + 80C + … ). */
function oldRegimeDeductions(caps: LeverCaps): number {
  return (
    caps.hraExempt +
    caps.meal +
    caps.sec80C +
    caps.sec80CCD1B +
    caps.sec80D +
    caps.sec24b
  );
}

/**
 * Solve for the maximum-legal tax saving and the winning regime.
 *
 * Each lever only ever reduces taxable income up to its cap, so filling every
 * eligible lever to its cap is provably the tax-minimising structure for a given
 * regime (max-everything == optimum). We do this for BOTH regimes and pick the
 * lower final tax. NPS 80CCD(2) is allocated in both; old-only levers are only
 * ever allocated when the old regime wins (so the allocation is never illegal).
 */
export function optimize(ctc: number, inp: Inputs): OptimizeResult {
  const d = decomposeCTC(ctc, inp);

  // Income base for tax = gross salary (employee EPF is itself an 80C component
  // in the old regime; for the new regime it is simply not deductible).
  const grossTaxableBase = d.grossSalary;

  // ---- New regime: only NPS 80CCD(2) reduces taxable income. ----
  const capsNew = leverCaps(d.basic, "new");
  const npsNew = inp.employerNps ? capsNew.nps80CCD2 : 0;
  const taxableNewOptimised = Math.max(0, grossTaxableBase - npsNew);
  const taxNew = computeTax(taxableNewOptimised, "new", { salaried: inp.salaried }).totalTax;
  const taxNewBaseline = computeTax(grossTaxableBase, "new", { salaried: inp.salaried }).totalTax;

  // ---- Old regime: NPS 80CCD(2) + every old-only lever to cap. ----
  const capsOld = leverCaps(d.basic, "old", {
    hraComponent: d.hra,
    annualRent: inp.annualRent,
    metro: inp.metro,
  });
  // The 80D allocation is bounded by the actual medical premium the user expects
  // to pay (inp.medicalPremiumCap), never above the statutory self+parents ceiling.
  capsOld.sec80D = Math.min(capsOld.sec80D, inp.medicalPremiumCap);
  if (!inp.employerNps) capsOld.nps80CCD2 = 0;
  const oldDeductions = capsOld.nps80CCD2 + oldRegimeDeductions(capsOld);
  const taxableOldOptimised = Math.max(0, grossTaxableBase - oldDeductions);
  const taxOld = computeTax(taxableOldOptimised, "old", { salaried: inp.salaried }).totalTax;
  const taxOldBaseline = computeTax(grossTaxableBase, "old", { salaried: inp.salaried }).totalTax;

  const winningRegime: Regime = taxNew <= taxOld ? "new" : "old";

  const allocation: Allocation = { nps80CCD2: winningRegime === "new" ? npsNew : capsOld.nps80CCD2 };
  if (winningRegime === "old") {
    allocation.hraExempt = capsOld.hraExempt;
    allocation.meal = capsOld.meal;
    allocation.sec80C = capsOld.sec80C;
    allocation.sec80CCD1B = capsOld.sec80CCD1B;
    allocation.sec80D = capsOld.sec80D;
    allocation.sec24b = capsOld.sec24b;
  }

  const winTax = winningRegime === "new" ? taxNew : taxOld;
  // A rational user without restructuring picks the cheaper regime, so the honest
  // baseline is the min-of-baselines, not the worst.
  const baseline = Math.min(taxNewBaseline, taxOldBaseline);
  const taxSaved = Math.max(0, baseline - winTax);

  return {
    winningRegime,
    taxNew,
    taxOld,
    taxNewBaseline,
    taxOldBaseline,
    taxSaved,
    allocation,
  };
}

/** Human-readable, HR-ready restructuring memo referencing the chosen levers. */
export function generateHRMemo(r: OptimizeResult): string {
  const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
  const lines: string[] = [];
  lines.push(`Recommended tax regime: ${r.winningRegime} regime.`);
  lines.push(
    `Estimated annual tax saving from this structure: ${inr(r.taxSaved)} ` +
      `(new-regime tax ${inr(r.taxNew)} vs old-regime tax ${inr(r.taxOld)}).`,
  );
  if (r.allocation.nps80CCD2 > 0) {
    lines.push(
      `Please structure my NPS employer contribution under Section 80CCD(2) at ` +
        `${inr(r.allocation.nps80CCD2)}/yr (14% of Basic) — this lever applies in BOTH regimes.`,
    );
  } else {
    lines.push(
      `Ask HR whether they offer an NPS 80CCD(2) employer contribution — if yes, route 14% of Basic there to save more.`,
    );
  }
  if (r.winningRegime === "old") {
    if ((r.allocation.hraExempt ?? 0) > 0)
      lines.push(`Claim HRA exemption of ${inr(r.allocation.hraExempt!)}/yr against rent paid.`);
    if ((r.allocation.meal ?? 0) > 0)
      lines.push(`Add meal coupons up to ${inr(r.allocation.meal!)}/yr.`);
    if ((r.allocation.sec80C ?? 0) > 0)
      lines.push(`Fill Section 80C to ${inr(r.allocation.sec80C!)} and 80CCD(1B) to ${inr(r.allocation.sec80CCD1B ?? 0)}.`);
    if ((r.allocation.sec24b ?? 0) > 0)
      lines.push(`Declare home-loan interest under §24b up to ${inr(r.allocation.sec24b!)}.`);
  } else {
    lines.push(
      `Old-regime-only levers (HRA, 80C, 80CCD(1B), 80D, §24b, meal coupons) are NOT ` +
        `applied — the new regime is cheaper for you at this income.`,
    );
  }
  return lines.join("\n");
}

/** Default inputs: ₹40% Basic, ₹50% HRA-of-Basic, metro renter, salaried. */
export const DEFAULT_INPUTS: Inputs = {
  basicPct: 40,
  hraPct: 50,
  annualRent: 300_000,
  metro: true,
  professionalTax: 2_400,
  salaried: true,
  medicalPremiumCap: 50_000,
  employerNps: true,
};
