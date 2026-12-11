/**
 * Cash-vs-Loan engine — v3 FINAL (opportunity-cost, India FY2025-26).
 *
 * The decision: "I need ₹L for a purchase. Pay cash (use my ₹L), or take a ₹L
 * loan and keep my ₹L invested?" Purpose-agnostic — only the LOAN AMOUNT matters,
 * not the asset. Both paths deploy the same total money and end up owning the same
 * asset, so the asset value cancels and the winner is whichever after-tax
 * investment corpus is larger:
 *
 *  - CASH path:  pay ₹L cash (₹0 EMI), invest the EMI-sized amount monthly as a SIP.
 *  - LOAN path:  take the ₹L loan (pay EMI), keep the ₹L invested as a lump; a
 *                deductible actor additionally reinvests its yearly interest tax-shield.
 *
 * Compared for TWO buyers side by side — the same decision has a different answer
 * per buyer because loan-interest deductibility and the applicable tax rate differ.
 * No React, no I/O — pure functions + typed interfaces (mirrors car-finance.ts /
 * ctc-tax.ts). Planning-grade, not tax advice.
 *
 * Tax/return facts are the FY2025-26 figures from docs/calc-3-cash-loan/DESIGN.md
 * (§"v3 — FINAL"), the canonical design SSOT.
 */

import { EQUITY_LTCG_PCT, EQUITY_EXEMPT } from "../calculators/core/tax-constants";

export type AssetClass = "equity" | "debt" | "fd";

export interface Inputs {
  /** The money in question (₹) — the loan taken / the cash kept invested. */
  loanAmount: number;
  /** Loan interest rate (% p.a., reducing balance). */
  loanRatePct: number;
  /** Loan/investment horizon in years (floored to ≥1). */
  tenureYears: number;
  /** Expected investment return (% p.a., editable override of the class default). */
  expectedReturnPct: number;
  /** Asset class the cash is invested in — derives default return + gain-tax treatment. */
  assetClass: AssetClass;
  /** Income-tax slab % — the rate slab-based actors (salaried, self-employed) resolve to. */
  slabPct: number;
}

/** Per-class default expected annual return (%), FY2025-26 planning figures. */
export const RETURN_DEFAULT: Record<AssetClass, number> = { equity: 12, debt: 7, fd: 6.5 };

/** Equity LTCG headline rate (%) and the annual exemption (₹) applied once at exit. */
export { EQUITY_LTCG_PCT, EQUITY_EXEMPT };

export const DEFAULT_INPUTS: Inputs = {
  loanAmount: 2_500_000,
  loanRatePct: 9,
  tenureYears: 5,
  expectedReturnPct: 10,
  assetClass: "equity",
  slabPct: 30,
};

/**
 * A cash-vs-loan actor reduced to the two levers that change THIS decision:
 *  - `interestDeductible` — can the actor set the loan interest off against income?
 *    If so, the loan path earns a yearly interest tax shield (see computeCashVsLoan).
 *  - `incomeRatePct` — the rate that applies to (a) the interest-shield refund and
 *    (b) Debt/FD investment gains. Equity gains are ALWAYS taxed at 12.5% LTCG
 *    regardless of the actor (asset-based, not actor-based).
 */
export interface ActorTax {
  id: string;
  name: string;
  interestDeductible: boolean;
  incomeRatePct: number;
}

/**
 * Static per-actor definition. Slab-based actors carry `rate: "slab"` and resolve
 * to the user's per-buyer slab at compute time; fixed-rate entities carry a number.
 */
export interface ActorTaxDef {
  id: string;
  name: string;
  interestDeductible: boolean;
  rate: number | "slab";
}

/**
 * The 5 income-tax actors that actually differ on this decision (DESIGN v3).
 * Vehicle-specific actors (car dealer, hire/transport, owner-driver) and the CTC
 * N/A row are gone — this calculator is asset-agnostic. Index 0 (salaried) is the
 * engine default (no interest shield).
 */
export const CASH_LOAN_ACTORS: ActorTaxDef[] = [
  { id: "sal", name: "Salaried — personal", interestDeductible: false, rate: "slab" },
  { id: "se", name: "Self-employed / HUF", interestDeductible: true, rate: "slab" },
  { id: "llp", name: "Partnership / LLP", interestDeductible: true, rate: 30 },
  { id: "co", name: "Company (Pvt Ltd)", interestDeductible: true, rate: 25.17 },
  { id: "trust", name: "Trust / NGO (exempt)", interestDeductible: false, rate: 0 },
];

/** Resolve an actor id for a slab %: slab-based → the buyer's slab, fixed → entity rate. */
export function resolveActor(id: string, slabPct: number): ActorTax {
  const def = CASH_LOAN_ACTORS.find((a) => a.id === id) ?? CASH_LOAN_ACTORS[0];
  return {
    id: def.id,
    name: def.name,
    interestDeductible: def.interestDeductible,
    incomeRatePct: def.rate === "slab" ? Math.max(0, slabPct) : def.rate,
  };
}

/** The default actor (salaried) for a given input set. */
export function defaultCashLoanActor(inp: Inputs): ActorTax {
  return resolveActor("sal", inp.slabPct);
}

/** Result of a full cash-vs-loan comparison for one input set + actor. */
export interface CashVsLoanResult {
  /** Actor whose levers produced this result. */
  actorId: string;
  months: number;
  /** Effective tenure in years after flooring to ≥1. */
  tenureYears: number;
  /** The loan amount (₹) = the lump the loan path keeps invested. */
  loanAmount: number;
  /** Monthly EMI (₹). */
  emi: number;
  /** Total interest paid over the tenure (₹). */
  totalInterest: number;
  /** The actor's income-tax rate applied to the shield refund + Debt/FD gains (%). */
  incomeRatePct: number;
  interestDeductible: boolean;

  /** CASH path — invests the EMI-sized amount monthly as a SIP. */
  contributedCash: number;
  corpusCashGross: number;
  taxCash: number;
  corpusCashNet: number;

  /** LOAN path — keeps the ₹L invested as a lump (+ shield for a deductible actor). */
  contributedLoan: number;
  corpusLoanGross: number;
  taxLoan: number;
  corpusLoanNet: number;

  /** Interest tax-shield derivation. */
  shieldRefundTotal: number; // Σ (yearly interest × incomeRatePct), un-grown (₹)
  interestShieldCorpus: number; // the shield refunds grown to the horizon (₹)

  /** The loan path WITHOUT the shield (freed-lump only) — for the waterfall bridge. */
  corpusLoanNoShieldGross: number;
  corpusLoanNoShieldNet: number;

  /** Loan after-tax corpus − cash after-tax corpus (₹). Positive ⇒ loan wins. */
  deltaAfterTax: number;
  /** deltaAfterTax as a % of the loan amount (0 when loanAmount is 0). Signed. */
  deltaPctOfLoan: number;
  /** Whichever after-tax corpus is larger (ties resolve to cash). */
  winner: "cash" | "loan";
}

/** Ensure a derived number is finite; substitute a safe default otherwise. */
function finite(n: number, fallback = 0): number {
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Clamp a percentage rate to a domain-sane [0, 100] p.a. No planning-grade loan
 * rate or expected return exceeds 100%/yr, so this keeps an absurd typed value
 * (e.g. 999%) from rendering a nonsense corpus (output-plausibility guard).
 */
function clampPct(v: number): number {
  return Math.min(100, Math.max(0, finite(v)));
}

/**
 * Reducing-balance EMI. `P·i·(1+i)^n / ((1+i)^n − 1)`, with the zero-rate limit
 * `P / n` (avoids divide-by-zero). Tenure is floored to 1 month.
 */
export function emi(principal: number, ratePct: number, months: number): number {
  const n = Math.max(1, months);
  const p = Math.max(0, principal);
  const i = ratePct / 12 / 100;
  if (i === 0) return finite(p / n);
  const f = Math.pow(1 + i, n);
  return finite((p * i * f) / (f - 1));
}

/** Future value of a single lump sum after `months` of monthly compounding. */
export function fvLump(lump: number, returnPct: number, months: number): number {
  const n = Math.max(0, months);
  return finite(lump * Math.pow(1 + returnPct / 12 / 100, n));
}

/**
 * Future value of a monthly SIP contributed at the START of each month.
 * `A · [((1+r)^n − 1) / r] · (1+r)`, with the zero-return limit `A · n`.
 */
export function fvSip(monthly: number, returnPct: number, months: number): number {
  const n = Math.max(0, months);
  const r = returnPct / 12 / 100;
  if (r === 0) return finite(monthly * n);
  return finite(monthly * ((Math.pow(1 + r, n) - 1) / r) * (1 + r));
}

/** Default expected return (%) for an asset class. */
export function deriveReturnDefault(assetClass: AssetClass): number {
  return RETURN_DEFAULT[assetClass];
}

/** Headline marginal gain-tax rate (%) for an asset class (equity LTCG vs the rate). */
export function gainTaxPct(assetClass: AssetClass, ratePct: number): number {
  return assetClass === "equity" ? EQUITY_LTCG_PCT : ratePct;
}

/**
 * Gain-tax (₹) on a total gain for an asset class.
 *  - Equity: LTCG 12.5% on gains ABOVE the ₹1.25L exemption (applied once at exit —
 *    the documented v1 simplification), for EVERY actor (asset-based, not actor-rate).
 *  - Debt / FD: taxed at the actor's income rate (`ratePct`).
 * A non-positive gain is never taxed.
 */
export function gainTax(gain: number, assetClass: AssetClass, ratePct: number): number {
  if (gain <= 0) return 0;
  if (assetClass === "equity") {
    const taxable = Math.max(0, gain - EQUITY_EXEMPT);
    return finite(taxable * (EQUITY_LTCG_PCT / 100));
  }
  return finite(gain * (ratePct / 100));
}

/** After-tax corpus + charged tax for a gross corpus (helper, keeps compute DRY). */
function netCorpus(gross: number, contributed: number, assetClass: AssetClass, ratePct: number) {
  const tax = gainTax(gross - contributed, assetClass, ratePct);
  return { net: finite(gross - tax), tax };
}

/**
 * Interest paid in each loan year (₹), from the reducing-balance amortization
 * schedule. Length = ceil(months / 12). Used for the actor interest tax shield.
 * A zero-rate or zero-principal loan yields all-zero interest.
 */
export function yearlyInterest(principal: number, ratePct: number, months: number): number[] {
  const n = Math.max(1, Math.round(months));
  const rate = clampPct(ratePct) / 12 / 100;
  const emiAmt = emi(principal, clampPct(ratePct), n);
  let bal = Math.max(0, principal);
  const out = new Array(Math.ceil(n / 12)).fill(0);
  for (let m = 1; m <= n; m++) {
    const interest = bal * rate;
    bal = Math.max(0, bal - (emiAmt - interest));
    out[Math.floor((m - 1) / 12)] += interest;
  }
  return out.map((x) => finite(Math.max(0, x)));
}

/**
 * The interest tax-shield corpus + its own contributed principal, accumulated
 * through year `throughYear`. For each loan year `y`, the refund
 * `interest[y] × incomeRatePct` is credited at that year-end and grown at the
 * expected return for the remaining `(throughYear − y)` years. The refunds are a
 * contribution (Σ refund); their growth is a gain.
 */
export function interestShield(
  yInterest: number[],
  incomeRatePct: number,
  returnPct: number,
  throughYear: number,
): { corpus: number; contributed: number } {
  let corpus = 0;
  let contributed = 0;
  for (let y = 1; y <= throughYear; y++) {
    const refund = (yInterest[y - 1] ?? 0) * (incomeRatePct / 100);
    contributed += refund;
    corpus += fvLump(refund, returnPct, (throughYear - y) * 12);
  }
  return { corpus: finite(corpus), contributed: finite(contributed) };
}

/**
 * Compute the full cash-vs-loan comparison for one input set + actor.
 *
 * Both paths deploy the same total money and own the same asset, so the winner is
 * the larger after-tax investment corpus. All derived numbers are guarded finite
 * (no NaN/Infinity) and every rate is clamped to a sane domain (DESIGN §2).
 */
export function computeCashVsLoan(
  inp: Inputs,
  actor: ActorTax = defaultCashLoanActor(inp),
): CashVsLoanResult {
  const tenureYears = Math.max(1, Math.round(inp.tenureYears));
  const months = tenureYears * 12;
  const loanAmount = Math.max(0, inp.loanAmount);
  const loanRatePct = clampPct(inp.loanRatePct);
  const returnPct = clampPct(inp.expectedReturnPct);
  // The actor's income rate drives the shield refund AND Debt/FD gain-tax; equity
  // gain-tax is always 12.5% regardless of actor (handled in gainTax).
  const incomeRatePct = clampPct(actor.incomeRatePct);

  const emiAmt = emi(loanAmount, loanRatePct, months);
  const totalInterest = Math.max(0, emiAmt * months - loanAmount);

  // CASH path: no EMI, invests the EMI-sized amount monthly (SIP). No loan ⇒ no shield.
  const contributedCash = emiAmt * months;
  const corpusCashGross = fvSip(emiAmt, returnPct, months);
  const cash = netCorpus(corpusCashGross, contributedCash, inp.assetClass, incomeRatePct);

  // LOAN path, freed-lump only (no shield) — also the bridge start for the waterfall.
  const corpusLoanNoShieldGross = fvLump(loanAmount, returnPct, months);
  const noShield = netCorpus(corpusLoanNoShieldGross, loanAmount, inp.assetClass, incomeRatePct);

  // Interest tax shield — only for a deductible actor.
  const shield = actor.interestDeductible
    ? interestShield(yearlyInterest(loanAmount, loanRatePct, months), incomeRatePct, returnPct, tenureYears)
    : { corpus: 0, contributed: 0 };
  const contributedLoan = loanAmount + shield.contributed;
  const corpusLoanGross = corpusLoanNoShieldGross + shield.corpus;
  const loan = netCorpus(corpusLoanGross, contributedLoan, inp.assetClass, incomeRatePct);

  const deltaAfterTax = finite(loan.net - cash.net);
  const deltaPctOfLoan = loanAmount > 0 ? finite((deltaAfterTax / loanAmount) * 100) : 0;
  const winner: "cash" | "loan" = deltaAfterTax > 0 ? "loan" : "cash";

  return {
    actorId: actor.id,
    months,
    tenureYears,
    loanAmount: finite(loanAmount),
    emi: finite(emiAmt),
    totalInterest: finite(totalInterest),
    incomeRatePct,
    interestDeductible: actor.interestDeductible,
    contributedCash: finite(contributedCash),
    corpusCashGross: finite(corpusCashGross),
    taxCash: finite(cash.tax),
    corpusCashNet: finite(cash.net),
    contributedLoan: finite(contributedLoan),
    corpusLoanGross: finite(corpusLoanGross),
    taxLoan: finite(loan.tax),
    corpusLoanNet: finite(loan.net),
    shieldRefundTotal: finite(shield.contributed),
    interestShieldCorpus: finite(shield.corpus),
    corpusLoanNoShieldGross: finite(corpusLoanNoShieldGross),
    corpusLoanNoShieldNet: finite(noShield.net),
    deltaAfterTax,
    deltaPctOfLoan,
    winner,
  };
}

/**
 * Expected-return %, solved numerically, at which the two paths tie (the standout
 * "break-even" insight). At 0% return the SIP of the EMI beats the smaller lump so
 * cash wins (delta < 0); at a high return the lump's head start wins (delta > 0),
 * so a root exists in (0, 100) — found by bisection. For a deductible actor the
 * shield pulls the break-even well below the loan rate; for a non-deductible one it
 * sits just above it — that spread across buyers is the whole value of the tool.
 */
export function breakEvenReturn(
  inp: Inputs,
  actor: ActorTax = defaultCashLoanActor(inp),
): number {
  const f = (r: number): number => computeCashVsLoan({ ...inp, expectedReturnPct: r }, actor).deltaAfterTax;
  let lo = 0;
  let hi = 100;
  const flo = f(lo);
  const fhi = f(hi);
  if (!Number.isFinite(flo) || !Number.isFinite(fhi)) return NaN;
  if (flo === 0 && fhi === 0) return NaN; // degenerate: delta never changes sign
  if (flo === 0) return 0;
  if (fhi === 0) return 100;
  if (flo > 0 === fhi > 0) return NaN; // no sign change → no break-even in range
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    const fm = f(mid);
    if (fm > 0 === flo > 0) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** One buyer's full outcome for the 4-column grid + charts. */
export interface ActorResult {
  actor: ActorTax;
  slabPct: number;
  result: CashVsLoanResult;
  breakEven: number;
}

/**
 * Compute both buyers for the side-by-side comparison. Each buyer carries its OWN
 * slab (a slab-based actor resolves to it; a fixed-rate entity ignores it), so
 * `compareTwo(inp, "sal", "co", 30, 30)` races a salaried buyer at 30% against a
 * company at its auto 25.17%. The caller enforces A ≠ B in the UI.
 */
export function compareTwo(
  inp: Inputs,
  actorAId: string,
  actorBId: string,
  slabA: number,
  slabB: number,
): { a: ActorResult; b: ActorResult } {
  const build = (id: string, slab: number): ActorResult => {
    const actor = resolveActor(id, slab);
    const inputs: Inputs = { ...inp, slabPct: slab };
    return { actor, slabPct: slab, result: computeCashVsLoan(inputs, actor), breakEven: breakEvenReturn(inputs, actor) };
  };
  return { a: build(actorAId, slabA), b: build(actorBId, slabB) };
}
