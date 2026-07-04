/**
 * Cash-vs-Loan engine (opportunity-cost, India FY2025-26).
 *
 * Pure calculation core for calculator #3. For a large purchase it races the two
 * ways the SAME total money can be deployed while ending up owning the SAME asset:
 *
 *  - CASH path:  buy outright (₹0 EMI), then invest the EMI-sized amount monthly
 *                as a SIP for the tenure.
 *  - LOAN path:  pay the down-payment, invest the freed lump (price − down) at t0,
 *                and pay EMIs (nothing extra to invest).
 *
 * The asset value cancels, so the winner is whichever after-tax investment corpus
 * is larger. No React, no I/O — mirrors the pure-function + typed-interface
 * convention of car-finance.ts / ctc-tax.ts. Planning-grade, not tax advice.
 *
 * Tax/return facts are the FY2025-26 figures from docs/calc-3-cash-loan/DESIGN.md.
 */

export type AssetClass = "equity" | "debt" | "fd";

export interface Inputs {
  /** Optional purchase label — cosmetic/context only, never used in math. */
  label: string;
  /** The purchase amount (₹). */
  price: number;
  /** Down-payment as a % of price (0–100). */
  downPct: number;
  /** Loan interest rate (% p.a., reducing balance). */
  loanRatePct: number;
  /** Loan/investment horizon in years (floored to ≥1). */
  tenureYears: number;
  /** Asset class the freed cash is invested in — derives default return + gain-tax. */
  assetClass: AssetClass;
  /** Expected investment return (% p.a., editable override of the class default). */
  expectedReturnPct: number;
  /** Income-tax slab % — drives the gain-tax on Debt/FD. */
  slabPct: number;
}

/** Per-class default expected annual return (%), FY2025-26 planning figures. */
export const RETURN_DEFAULT: Record<AssetClass, number> = { equity: 12, debt: 7, fd: 6.5 };

/** Equity LTCG headline rate (%) and the annual exemption (₹) applied once at exit. */
export const EQUITY_LTCG_PCT = 12.5;
export const EQUITY_EXEMPT = 125_000;

export const DEFAULT_INPUTS: Inputs = {
  label: "",
  price: 2_000_000,
  downPct: 20,
  loanRatePct: 9,
  tenureYears: 5,
  assetClass: "equity",
  expectedReturnPct: 12,
  slabPct: 30,
};

/** Result of a full cash-vs-loan comparison on one input set. */
export interface CashVsLoanResult {
  months: number;
  /** Effective tenure in years after flooring to ≥1 (the horizon the report shows). */
  tenureYears: number;
  /** Down-payment amount (₹) = price × downPct, clamped to [0, price]. */
  down: number;
  /** Loan principal (₹) = price − down = the lump the loan path invests. */
  loanPrincipal: number;
  /** Monthly EMI (₹). */
  emi: number;
  /** Total interest paid over the tenure (₹). */
  totalInterest: number;
  /** Gross (pre-tax) corpus of each path (₹). */
  corpusCashGross: number;
  corpusLoanGross: number;
  /** Gain-tax charged on each path's gains (₹). */
  taxCash: number;
  taxLoan: number;
  /** After-tax corpus of each path (₹). */
  corpusCashNet: number;
  corpusLoanNet: number;
  /** Total contributions into each path (₹) — for the gain calculation/reporting. */
  contributedCash: number;
  contributedLoan: number;
  /** Loan after-tax corpus − cash after-tax corpus (₹). Positive ⇒ loan wins. */
  deltaAfterTax: number;
  /** deltaAfterTax as a % of price (0 when price is 0). Signed like the delta. */
  deltaPctOfPrice: number;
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

/** Headline marginal gain-tax rate (%) for an asset class (equity LTCG vs slab). */
export function gainTaxPct(assetClass: AssetClass, slabPct: number): number {
  return assetClass === "equity" ? EQUITY_LTCG_PCT : slabPct;
}

/**
 * Gain-tax (₹) on a total gain for an asset class.
 *  - Equity: LTCG 12.5% on gains ABOVE the ₹1.25L exemption (applied once at exit —
 *    the documented v1 simplification in DESIGN §4).
 *  - Debt / FD: taxed at the user's slab %.
 * A non-positive gain is never taxed.
 */
export function gainTax(gain: number, assetClass: AssetClass, slabPct: number): number {
  if (gain <= 0) return 0;
  if (assetClass === "equity") {
    const taxable = Math.max(0, gain - EQUITY_EXEMPT);
    return finite(taxable * (EQUITY_LTCG_PCT / 100));
  }
  return finite(gain * (slabPct / 100));
}

/** After-tax corpus + contribution for a gross corpus (helper, keeps compute DRY). */
function netCorpus(gross: number, contributed: number, assetClass: AssetClass, slabPct: number) {
  const tax = gainTax(gross - contributed, assetClass, slabPct);
  return { net: finite(gross - tax), tax };
}

/**
 * Compute the full cash-vs-loan comparison for one input set.
 *
 * Both paths deploy the same total money and own the same asset, so the winner is
 * the larger after-tax investment corpus. All derived numbers are guarded finite
 * (no NaN/Infinity) and every quantity is clamped to a sane domain (downPct 0–100,
 * tenure ≥1, principal ≥0) per DESIGN §2 edge/guard rules.
 */
export function computeCashVsLoan(inp: Inputs): CashVsLoanResult {
  const tenureYears = Math.max(1, Math.round(inp.tenureYears));
  const months = tenureYears * 12;
  const price = Math.max(0, inp.price);
  const downPct = Math.min(100, Math.max(0, inp.downPct));
  const loanRatePct = clampPct(inp.loanRatePct);
  const returnPct = clampPct(inp.expectedReturnPct);
  const down = price * (downPct / 100);
  const loanPrincipal = Math.max(0, price - down);

  const emiAmt = emi(loanPrincipal, loanRatePct, months);
  const totalInterest = Math.max(0, emiAmt * months - loanPrincipal);

  // CASH path: no EMI, invests the EMI-sized amount monthly (SIP).
  const contributedCash = emiAmt * months;
  const corpusCashGross = fvSip(emiAmt, returnPct, months);
  const cash = netCorpus(corpusCashGross, contributedCash, inp.assetClass, inp.slabPct);

  // LOAN path: invests the freed lump (price − down) at t0, pays EMIs.
  const contributedLoan = loanPrincipal;
  const corpusLoanGross = fvLump(loanPrincipal, returnPct, months);
  const loan = netCorpus(corpusLoanGross, contributedLoan, inp.assetClass, inp.slabPct);

  const deltaAfterTax = finite(loan.net - cash.net);
  const deltaPctOfPrice = price > 0 ? finite((deltaAfterTax / price) * 100) : 0;
  const winner: "cash" | "loan" = deltaAfterTax > 0 ? "loan" : "cash";

  return {
    months,
    tenureYears,
    down: finite(down),
    loanPrincipal: finite(loanPrincipal),
    emi: finite(emiAmt),
    totalInterest: finite(totalInterest),
    corpusCashGross: finite(corpusCashGross),
    corpusLoanGross: finite(corpusLoanGross),
    taxCash: finite(cash.tax),
    taxLoan: finite(loan.tax),
    corpusCashNet: finite(cash.net),
    corpusLoanNet: finite(loan.net),
    contributedCash: finite(contributedCash),
    contributedLoan: finite(contributedLoan),
    deltaAfterTax,
    deltaPctOfPrice,
    winner,
  };
}

/** One row of the corpus-over-time chart/table: after-tax corpus of each path at year y. */
export interface CorpusYear {
  year: number;
  cash: number;
  loan: number;
  /** loan − cash after-tax corpus at this year (running delta). */
  delta: number;
}

/**
 * After-tax corpus of each path at the end of each year 1..tenure, for the chart
 * and year-by-year table. The EMI is fixed at the full-tenure amount; each year
 * grows the SIP (cash) and the lump (loan) to that point and applies gain-tax on
 * the gain so-far — consistent with the headline (which is the final year).
 */
export function corpusByYear(inp: Inputs): CorpusYear[] {
  const tenure = Math.max(1, Math.round(inp.tenureYears));
  const totalMonths = tenure * 12;
  const price = Math.max(0, inp.price);
  const downPct = Math.min(100, Math.max(0, inp.downPct));
  const loanPrincipal = Math.max(0, price - price * (downPct / 100));
  const returnPct = clampPct(inp.expectedReturnPct);
  const emiAmt = emi(loanPrincipal, clampPct(inp.loanRatePct), totalMonths);

  const rows: CorpusYear[] = [];
  for (let y = 1; y <= tenure; y++) {
    const m = y * 12;
    const cashGross = fvSip(emiAmt, returnPct, m);
    const loanGross = fvLump(loanPrincipal, returnPct, m);
    const cash = netCorpus(cashGross, emiAmt * m, inp.assetClass, inp.slabPct).net;
    const loan = netCorpus(loanGross, loanPrincipal, inp.assetClass, inp.slabPct).net;
    rows.push({ year: y, cash: finite(cash), loan: finite(loan), delta: finite(loan - cash) });
  }
  return rows;
}

/**
 * Expected-return %, solved numerically, at which the two paths tie (the standout
 * "break-even" insight). At 0% return cash always wins (delta < 0); at a high
 * return the loan's lump-sum head start wins (delta > 0), so a root exists in
 * (0, 100) — found by bisection. Returns NaN if no sign change (e.g. 100% down,
 * where both paths are degenerate and the delta never changes sign).
 */
export function breakEvenReturn(inp: Inputs): number {
  const f = (r: number): number => computeCashVsLoan({ ...inp, expectedReturnPct: r }).deltaAfterTax;
  let lo = 0;
  let hi = 100;
  const flo = f(lo);
  const fhi = f(hi);
  if (!Number.isFinite(flo) || !Number.isFinite(fhi)) return NaN;
  // Degenerate case (e.g. 100% down): the delta is 0 for every return, so there
  // is no real break-even. Return NaN rather than a misleading 0%.
  if (flo === 0 && fhi === 0) return NaN;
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
