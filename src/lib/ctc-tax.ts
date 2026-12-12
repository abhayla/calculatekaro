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

import { CAR_PERQUISITE_MONTHLY } from "./derive";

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
  /** Surcharge on high incomes (₹), AFTER surcharge marginal relief. */
  surcharge: number;
  /** Surcharge marginal relief applied (₹) — caps the surcharge jump at each
   *  threshold (₹50L/1Cr/2Cr/5Cr) so income just over a band floor is not taxed
   *  more than the income above the floor. Applies to BOTH regimes. */
  surchargeMarginalRelief: number;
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

/** Standard deduction by regime (₹). Exported so UI surfaces derive the figure
 *  from the engine instead of re-declaring the literal. */
export const STANDARD_DEDUCTION: Record<Regime, number> = { new: 75_000, old: 50_000 };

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

/** One row of the "How your tax is calculated" slab breakdown. */
export interface SlabRow {
  /** Lower bound of the slab (₹) — the floor of the band. */
  lower: number;
  /** Upper bound of the slab (₹), or `Infinity` for the open-ended top slab. */
  upper: number;
  /** Marginal rate applied to income in this slab (e.g. 0.05 for 5%). */
  rate: number;
  /** The slice of the user's taxable income that falls in this slab (₹). */
  incomeInSlab: number;
  /** Tax charged on that slice = incomeInSlab × rate (₹). */
  taxForSlab: number;
}

/**
 * Decompose a TAXABLE income into the per-slab rows that make up its slab tax,
 * for the "How your tax is calculated" transparency table (issue #3).
 *
 * Derived from the SAME NEW_SLABS/OLD_SLABS tables `slabTax` (and therefore
 * `computeTax`) uses — there is no second hardcoded slab copy. By construction
 * Σ taxForSlab === slabTax(taxable) === computeTax(taxable, regime).baseTax, so
 * the printed rows always reconcile to the engine's headline tax before the
 * §87A rebate, 4% cess and any surcharge are applied (which sit outside the
 * slab table and are noted separately below the table in the UI).
 *
 * Only slabs the income actually reaches are emitted (no empty trailing rows).
 */
export function slabBreakdown(taxable: number, regime: Regime): SlabRow[] {
  const slabs = regime === "new" ? NEW_SLABS : OLD_SLABS;
  const rows: SlabRow[] = [];
  let lower = 0;
  for (const [upper, rate] of slabs) {
    if (taxable <= lower) break;
    const incomeInSlab = Math.min(taxable, upper) - lower;
    rows.push({ lower, upper, rate, incomeInSlab, taxForSlab: incomeInSlab * rate });
    lower = upper;
  }
  return rows;
}

/** Surcharge rate for a taxable income in the given regime (highest band reached). */
function surchargeRate(taxable: number, regime: Regime): number {
  let rate = 0;
  for (const [floor, r] of SURCHARGE_BANDS[regime]) {
    if (taxable > floor) rate = r;
  }
  return rate;
}

/** Floor of the highest surcharge band reached (the threshold T that marginal
 *  relief is measured from), or 0 when no band applies. */
function surchargeFloor(taxable: number, regime: Regime): number {
  let floorReached = 0;
  for (const [floor] of SURCHARGE_BANDS[regime]) {
    if (taxable > floor) floorReached = floor;
  }
  return floorReached;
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
 *
 * SURCHARGE marginal relief is applied separately at each surcharge band floor
 * (₹50L/1Cr/2Cr/5Cr, both regimes): income just over a floor is never taxed
 * (tax+surcharge, pre-cess) more than the tax at the floor plus the income above
 * it, so the surcharge cannot jump by more than the extra income. It reduces only
 * the surcharge and composes with — does not replace — the §87A relief above.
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

  let surcharge = afterRebate * surchargeRate(taxable, regime);

  // Surcharge marginal relief: at each band floor T (₹50L/1Cr/2Cr/5Cr) the total
  // (tax + surcharge, pre-cess) on income just over T may not exceed the tax at T
  // plus the income above T. taxAtThreshold is the slab tax at T — by which point
  // the §87A rebate is fully gone and there is no §87A marginal relief, so it is
  // exactly the pre-surcharge tax at the floor. Relief reduces ONLY the surcharge,
  // never below 0, and composes with the §87A relief already folded into afterRebate.
  let surchargeMarginalRelief = 0;
  if (surcharge > 0) {
    const threshold = surchargeFloor(taxable, regime);
    const taxAtThreshold = slabTax(threshold, slabs);
    const cap = taxAtThreshold + (taxable - threshold);
    const relief = afterRebate + surcharge - cap;
    if (relief > 0) {
      surchargeMarginalRelief = Math.min(relief, surcharge);
      surcharge -= surchargeMarginalRelief;
    }
  }

  const cess = (afterRebate + surcharge) * CESS_RATE;
  const totalTax = afterRebate + surcharge + cess;

  return {
    taxable,
    baseTax,
    rebate,
    marginalRelief,
    surcharge,
    surchargeMarginalRelief,
    cess,
    totalTax,
  };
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
    carLeasePerqMonthly: CAR_PERQUISITE_MONTHLY.small,
    carLeasePerqMonthlyLarge: CAR_PERQUISITE_MONTHLY.large,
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
 *
 * ANSWER-AWARE MODE: when `answers` is supplied (the R4 intake), the OLD-regime
 * deduction set is restricted to the levers the user actually has — HRA only if
 * they pay rent, 80C/80CCD(1B)/80D only if they invest, §24b only if they have a
 * home loan, and meal coupons are EXCLUDED entirely (the R4 intake has no meal
 * question and the expert tables show no meal row, so excluding it keeps the
 * per-lever rows reconciling to the printed total). NPS 80CCD(2) is still gated
 * solely by `inp.employerNps` (it works in both regimes). When `answers` is
 * omitted the legacy max-everything behaviour is preserved unchanged.
 */
export function optimize(ctc: number, inp: Inputs, answers?: IntakeAnswers): OptimizeResult {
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

  // When answers are supplied, gate each old-only lever to what the user has.
  // HRA is already gated upstream via inp.annualRent (the view zeroes rent when
  // payRent is false), so capsOld.hraExempt is 0 for a non-renter; we additionally
  // honour answers.payRent for defence-in-depth. Meal is excluded outright.
  if (answers) {
    if (!answers.payRent) capsOld.hraExempt = 0;
    if (!answers.invests) {
      capsOld.sec80C = 0;
      capsOld.sec80CCD1B = 0;
      capsOld.sec80D = 0;
    }
    if (!answers.homeLoan) capsOld.sec24b = 0;
    capsOld.meal = 0; // no meal question in the R4 intake → no meal row to reconcile
  }

  const oldDeductions = capsOld.nps80CCD2 + oldRegimeDeductions(capsOld);
  const taxableOldOptimised = Math.max(0, grossTaxableBase - oldDeductions);
  const taxOld = computeTax(taxableOldOptimised, "old", { salaried: inp.salaried }).totalTax;
  const taxOldBaseline = computeTax(grossTaxableBase, "old", { salaried: inp.salaried }).totalTax;

  const winningRegime: Regime = taxNew <= taxOld ? "new" : "old";

  const allocation: Allocation = { nps80CCD2: winningRegime === "new" ? npsNew : capsOld.nps80CCD2 };
  // Surface the old-regime per-lever allocation whenever old wins OR answers were
  // supplied — the answer-aware expert table renders the "if old regime" column
  // even when New is recommended, and those rows must sum to the printed taxOld.
  if (winningRegime === "old" || answers) {
    allocation.nps80CCD2 = capsOld.nps80CCD2;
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

// ---- Novice-first teaching cards (EXPLAIN-DON'T-BLOCK) ---------------------

/** The four yes/no answers the R4 intake asks a fresh-graduate user. They drive
 *  which deduction levers are *relevant* — never which are hidden. */
export interface IntakeAnswers {
  /** Pays monthly rent on a flat/PG → makes the HRA lever relevant (old regime). */
  payRent: boolean;
  /** Pays EMIs on a home loan → makes the §24b interest lever relevant. */
  homeLoan: boolean;
  /** Invests in PPF / insurance / ELSS → makes 80C/80CCD(1B)/80D relevant. */
  invests: boolean;
  /** Employer offers an NPS 80CCD(2) contribution (false = "no"/"not sure"). */
  employerNps: boolean;
}

/** Visual tone of a teaching card. Never "red"/"blocked" — an inactive lever is
 *  a muted "off" teaching card, never an error. `star` is the best available move. */
export type LeverTone = "off" | "active" | "star";

/** One teaching card: WHAT it is, WHY it's on/off for THIS user, WHAT to do. */
export interface LeverCard {
  id: "nps" | "hra" | "sec80C" | "sec80CCD1B" | "sec80D" | "sec24b";
  /** Short plain-words heading, e.g. "Company NPS". */
  label: string;
  /** Statutory section, e.g. "80CCD(2)" — shown small, for the curious. */
  section: string;
  /** Plain-English "what is this?" (no jargon). */
  what: string;
  /** Why it's on/off FOR THIS USER, in plain words. Never empty. */
  plainReason: string;
  /** What (if anything) the user should do. Never empty. */
  whatToDo: string;
  /** Which regime(s) the lever lives in: "both" (NPS), or "old". */
  appliesIn: "both" | "old";
  /** Whether the lever is engaged for this user's answers. */
  active: boolean;
  tone: LeverTone;
}

const inrRound = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");

/**
 * Build the novice-first teaching cards from the intake answers + the engine's
 * decomposition/optimisation. Pure derivation — adds NO tax math; every figure
 * comes from `decomp`/`result` (which themselves come from optimize/computeTax).
 *
 * EXPLAIN-DON'T-BLOCK: every lever produces a card with a plain WHY and a
 * WHAT-TO-DO, whether it's on or off. Off means "doesn't apply to you right now",
 * never "hidden". NPS 80CCD(2) is the one lever that survives into the New regime,
 * so it is the star when the employer offers it.
 */
export function explainLevers(
  answers: IntakeAnswers,
  decomp: CTCDecomposition,
  result: OptimizeResult,
  inp: Inputs,
): LeverCard[] {
  const newWins = result.winningRegime === "new";
  const npsAmt = inp.employerNps ? leverCaps(decomp.basic, "new").nps80CCD2 : 0;
  const npsSave = Math.max(0, result.taxNewBaseline - result.taxNew);
  const cards: LeverCard[] = [];

  // --- NPS 80CCD(2): the only lever that works in BOTH regimes → the star. ---
  cards.push({
    id: "nps",
    label: "Company NPS",
    section: "80CCD(2)",
    what: "A retirement contribution your employer adds on top of salary — it lowers your taxable income.",
    appliesIn: "both",
    active: answers.employerNps,
    tone: answers.employerNps ? "star" : "off",
    plainReason: answers.employerNps
      ? "This is the one break that works in the New regime too — so it's the best move available to you."
      : "Off because your employer doesn't offer it (or you're unsure). It's the only break that would help in the New regime.",
    whatToDo: answers.employerNps
      ? `Ask HR to route 14% of Basic (${inrRound(npsAmt)}/yr) into NPS.` +
        (npsSave > 0 ? ` Saves about ${inrRound(npsSave)}/yr.` : "")
      : "Ask HR whether a company NPS contribution is possible — if yes, it's your single biggest tax move.",
  });

  // --- HRA: rent benefit, OLD regime only. ---
  cards.push({
    id: "hra",
    label: "Rent (HRA)",
    section: "10(13A)",
    what: "A tax break on the rent you pay your landlord.",
    appliesIn: "old",
    active: answers.payRent,
    tone: answers.payRent ? "active" : "off",
    plainReason: answers.payRent
      ? "On because you pay rent — but it only counts in the Old regime. We claim it there when Old is cheaper."
      : `Off because you don't pay rent — and it only counts in the Old regime anyway, while ${newWins ? "New saves you more" : "your other breaks already win"}.`,
    whatToDo: answers.payRent
      ? "Nothing to do — we've already used your rent in the Old-regime comparison."
      : 'Nothing — unless you start renting. Then switch "Do you pay rent?" to Yes above.',
  });

  // --- 80C investments, OLD only. ---
  cards.push({
    id: "sec80C",
    label: "Investments (80C)",
    section: "80C",
    what: "A break for money you put into PPF, insurance or ELSS funds (up to ₹1.5L/yr).",
    appliesIn: "old",
    active: answers.invests,
    tone: answers.invests ? "active" : "off",
    plainReason: answers.invests
      ? "On because you invest — it counts in the Old regime (up to ₹1.5L). We use it when Old is cheaper."
      : "Off because you don't invest in these yet — and it only counts in the Old regime.",
    whatToDo: answers.invests
      ? "Nothing extra — we've filled it to its ₹1.5L cap in the Old-regime comparison."
      : "Nothing needed. Worth revisiting if you ever switch to the Old regime.",
  });

  // --- 80CCD(1B) own NPS top-up, OLD only. ---
  cards.push({
    id: "sec80CCD1B",
    label: "Your own NPS top-up (80CCD-1B)",
    section: "80CCD(1B)",
    what: "An extra ₹50,000 you can add to NPS yourself (separate from the company one).",
    appliesIn: "old",
    active: answers.invests,
    tone: answers.invests ? "active" : "off",
    plainReason: answers.invests
      ? "On — an extra ₹50k of NPS on top of 80C, counted in the Old regime."
      : "Off because it only counts in the Old regime — and the company NPS above is the one that helps you in New.",
    whatToDo: answers.invests
      ? "Optional top-up; we've included it in the Old-regime comparison."
      : "Nothing for now. The company NPS above is the one that helps in New.",
  });

  // --- 80D health insurance, OLD only. ---
  cards.push({
    id: "sec80D",
    label: "Health insurance (80D)",
    section: "80D",
    what: "A break on health-insurance premiums you pay (yourself or for parents).",
    appliesIn: "old",
    active: answers.invests,
    tone: answers.invests ? "active" : "off",
    plainReason: answers.invests
      ? "On — your health-cover premium is counted in the Old regime (up to ₹50k)."
      : "Off because it only counts in the Old regime.",
    whatToDo: "Having health cover is a good idea regardless of tax.",
  });

  // --- §24b home-loan interest, OLD only. ---
  cards.push({
    id: "sec24b",
    label: "Home-loan interest (§24b)",
    section: "24(b)",
    what: "A break on the interest part of your home-loan EMIs (up to ₹2L/yr).",
    appliesIn: "old",
    active: answers.homeLoan,
    tone: answers.homeLoan ? "active" : "off",
    plainReason: answers.homeLoan
      ? "On because you have a home loan — the interest counts in the Old regime (up to ₹2L)."
      : "Off because you don't have a home loan — and it only counts in the Old regime anyway.",
    whatToDo: answers.homeLoan
      ? "Nothing to do — we've used your home-loan interest in the Old-regime comparison."
      : "Nothing unless you take a home loan one day.",
  });

  return cards;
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
