/**
 * Car ownership Total-Cost-of-Ownership engine (India, Tax Year 2026-27; rates unchanged from FY 2025-26).
 *
 * Computes the NET AFTER-TAX cost of owning AND running a car over a holding
 * horizon, per ACTOR (legal/tax status) × MODE (loan / cash / lease / …). The
 * differentiated value is the cross-actor asymmetry: the same car's real cost
 * differs by lakhs depending on who buys it and how (GST input-credit
 * eligibility, depreciation rate, interest/opex deductibility, perquisite).
 *
 * Formulas are ported verbatim from the G1-approved mockup
 * (docs/calc-1-car/mockup-v2.html); see docs/calc-1-car/VALUE-AND-USE-CASES.md
 * for the per-actor tax treatment and sources. Figures are planning estimates.
 *
 * Price basis: `price` is the ex-showroom price, which in India is
 * GST-INCLUSIVE. Embedded GST = price · gst/(1+gst) — recovered as input credit
 * only by hire/transport businesses and dealers; a dead cost for everyone else.
 */

export type Mode = "loan" | "cash" | "lease" | "presumptive" | "ctc" | "stock";

export interface ModeOption {
  key: Mode;
  label: string;
}

export interface ActorConfig {
  id: string;
  name: string;
  note: string;
  /** Non-standard economics: employer-provided car, or dealer inventory. */
  special?: "ctc" | "dealer";
  /** Presumptive scheme (44AD/44AE): income deemed, no separate deductions. */
  presumptive?: boolean;
  /** Income-tax depreciation rate (WDV); 0 if the actor cannot depreciate. */
  dep: number;
  deductsDep: boolean;
  deductsInt: boolean;
  deductsOpex: boolean;
  /** Business actor → depreciation/interest/opex apportioned by business-use %. */
  biz: boolean;
  /** Recovers embedded GST as input tax credit (hire/transport + dealer only). */
  gstItc: boolean;
  /**
   * How this actor's income is taxed — drives the per-actor effective tax rate:
   * - "slab"   → the editable personal slab (inp.slabPct): salaried, self-emp, HUF
   * - "corp"   → the editable corporate rate (inp.corpPct, 115BAA 25.17%): company, dealer
   * - "flat"   → a statutory flat rate carried on the actor (taxRatePct): LLP/firm 30%, hire 30%
   * - "exempt" → 0 (Trust/NGO)
   */
  taxBasis: "slab" | "corp" | "flat" | "exempt";
  /** Flat statutory rate (%) when taxBasis === "flat". */
  taxRatePct?: number;
  /**
   * Car-loan rate premium (percentage points) over the headline rate for this
   * actor's risk tier — banks price on risk, not entity: salaried = base (0);
   * self-employed/business carry ~0.5–1.5 pts; commercial loans are pricier.
   */
  loanRatePremiumPct?: number;
  /** Registers the car commercially (yellow board) → higher insurance + reg cost. */
  commercialReg?: boolean;
  modes: ModeOption[];
}

export interface Inputs {
  price: number;
  loan: number;
  ratePct: number;
  tenureMonths: number;
  years: number;
  slabPct: number;
  bizPct: number;
  fuelYr: number;
  maintYr1: number;
  insYr1: number;
  miscYr: number;
  gstPct: number;
  roadTaxPct: number;
  leasePct: number;
  corpPct: number;
  oppPct: number;
  resaleDropPct: number;
  perqMonthly: number;
  /** Commercial-registration insurance uplift (%) over private insurance. */
  commercialInsUpliftPct: number;
  /** One-time extra registration cost for a commercial (yellow-board) car, ₹. */
  commercialRegExtra: number;
  /** Per-actor income/corporate tax-rate overrides (%), keyed by actor id. */
  actorTaxPct?: Record<string, number>;
  /** Per-actor car-loan rate overrides (%), keyed by actor id. */
  actorRatePct?: Record<string, number>;
  /** Per-actor ex-showroom buy-price overrides (₹), keyed by actor id. Defaults to `price`. */
  actorPrice?: Record<string, number>;
  /** Per-actor loan-amount overrides (₹), keyed by actor id. Defaults to `loan`. */
  actorLoan?: Record<string, number>;
  /** Per-actor business-use % overrides, keyed by actor id (business actors only). Defaults to bizPct. */
  actorBizPct?: Record<string, number>;
  /** Car used ≥180 days in the acquisition year → full year-1 depreciation (else half-year). */
  firstYearFullDep: boolean;
}

export interface ScenarioResult {
  acq: number;
  tcs: number;
  interest: number;
  opex: number;
  rental: number;
  depSaved: number;
  intSaved: number;
  opexSaved: number;
  itc: number;
  /** GST input credit on running costs (insurance + maintenance) for ITC actors. */
  itcOpex: number;
  tcsCredit: number;
  clawback: number;
  opp: number;
  resale: number;
  /** Commercial-registration delta (extra insurance + reg) for yellow-board actors. */
  commercial: number;
  net: number;
  /** Effective interest rate after the income-tax set-off (rate·(1−taxRate)). */
  effRatePct: number;
  hasLoan: boolean;
  note: string;
}

/** The 9 distinct India car-buyer actors and the acquisition modes each supports.
 *  (Self-employed & HUF are slash-merged — identical car-tax treatment.) */
export const ACTORS: ActorConfig[] = [
  { id: "sal", name: "Salaried — personal", note: "no tax benefit", dep: 0, deductsDep: false, deductsInt: false, deductsOpex: false, biz: false, gstItc: false, taxBasis: "slab", loanRatePremiumPct: 0, modes: [{ key: "loan", label: "Loan" }, { key: "cash", label: "Full cash" }, { key: "lease", label: "Lease" }] },
  { id: "ctc", name: "Salaried — employer / CTC car", note: "employer owns + runs it; you pay perquisite tax only", special: "ctc", dep: 0, deductsDep: false, deductsInt: false, deductsOpex: false, biz: false, gstItc: false, taxBasis: "slab", loanRatePremiumPct: 0, modes: [{ key: "ctc", label: "Employer-provided" }] },
  { id: "se", name: "Self-employed / HUF (business income)", note: "15% WDV; opex+interest deductible × biz-use; slab-rated", dep: 0.15, deductsDep: true, deductsInt: true, deductsOpex: true, biz: true, gstItc: false, taxBasis: "slab", loanRatePremiumPct: 1.0, modes: [{ key: "loan", label: "Loan" }, { key: "cash", label: "Full cash" }, { key: "lease", label: "Lease" }, { key: "presumptive", label: "Presumptive 44AD" }] },
  { id: "llp", name: "Partnership / LLP", note: "flat 30%; full deductions", dep: 0.15, deductsDep: true, deductsInt: true, deductsOpex: true, biz: true, gstItc: false, taxBasis: "flat", taxRatePct: 30, loanRatePremiumPct: 0.5, modes: [{ key: "loan", label: "Loan" }, { key: "cash", label: "Full cash" }, { key: "lease", label: "Lease" }] },
  { id: "co", name: "Company (Pvt Ltd)", note: "15% WDV · 25.17%", dep: 0.15, deductsDep: true, deductsInt: true, deductsOpex: true, biz: true, gstItc: false, taxBasis: "corp", loanRatePremiumPct: 0.5, modes: [{ key: "loan", label: "Loan" }, { key: "cash", label: "Full cash" }, { key: "lease", label: "Lease" }] },
  { id: "hire", name: "Hire / transport business", note: "30% depr + GST ITC on vehicle", dep: 0.3, deductsDep: true, deductsInt: true, deductsOpex: true, biz: true, gstItc: true, taxBasis: "flat", taxRatePct: 30, loanRatePremiumPct: 0.5, commercialReg: true, modes: [{ key: "loan", label: "Loan" }, { key: "cash", label: "Full cash" }, { key: "lease", label: "Lease" }] },
  { id: "driver", name: "Owner-driver (gig cab · 44AE)", note: "presumptive 44AE: deemed income, no separate deductions", presumptive: true, dep: 0, deductsDep: false, deductsInt: false, deductsOpex: false, biz: true, gstItc: false, taxBasis: "slab", loanRatePremiumPct: 1.5, commercialReg: true, modes: [{ key: "loan", label: "Loan" }, { key: "cash", label: "Full cash" }] },
  { id: "trust", name: "Trust / NGO (exempt)", note: "Sec 11(6); exempt → no rate arbitrage", dep: 0, deductsDep: false, deductsInt: false, deductsOpex: false, biz: false, gstItc: false, taxBasis: "exempt", loanRatePremiumPct: 0, modes: [{ key: "loan", label: "Loan" }, { key: "cash", label: "Full cash" }] },
  { id: "dealer", name: "Car dealer (inventory)", note: "stock; full GST ITC, no depreciation", special: "dealer", dep: 0, deductsDep: false, deductsInt: false, deductsOpex: false, biz: false, gstItc: true, taxBasis: "corp", loanRatePremiumPct: 0.5, modes: [{ key: "stock", label: "As stock" }] },
];

/** This actor's tax rate (%) from its basis — the default before any user override. */
export function actorTaxBasisPct(actor: ActorConfig, inp: Inputs): number {
  switch (actor.taxBasis) {
    case "corp":
      return inp.corpPct;
    case "exempt":
      return 0;
    case "flat":
      return actor.taxRatePct ?? 30;
    case "slab":
    default:
      return inp.slabPct;
  }
}

/**
 * Per-actor effective income/corporate tax rate (fraction). Uses the user's
 * per-actor override if present, else the actor's tax basis.
 */
export function actorTaxRate(actor: ActorConfig, inp: Inputs): number {
  const override = inp.actorTaxPct?.[actor.id];
  return (override ?? actorTaxBasisPct(actor, inp)) / 100;
}

/** This actor's default loan rate (%) = headline rate + the actor's risk premium. */
export function actorLoanRateDefaultPct(actor: ActorConfig, inp: Inputs): number {
  return inp.ratePct + (actor.loanRatePremiumPct ?? 0);
}

/** Per-actor nominal car-loan rate (%). Uses the user's per-actor override if set. */
export function actorLoanRatePct(actor: ActorConfig, inp: Inputs): number {
  return inp.actorRatePct?.[actor.id] ?? actorLoanRateDefaultPct(actor, inp);
}

/** Per-actor ex-showroom buy price (₹). Uses the user's per-actor override if set, else the
 *  common price — so by default every buyer pays the SAME sticker (the honest finding). */
export function actorBuyPrice(actor: ActorConfig, inp: Inputs): number {
  const override = inp.actorPrice?.[actor.id];
  return override !== undefined && override > 0 ? override : inp.price;
}

/** Per-actor loan amount (₹). Uses the user's per-actor override if set, else the common loan. */
export function actorLoanAmount(actor: ActorConfig, inp: Inputs): number {
  const override = inp.actorLoan?.[actor.id];
  return override !== undefined && override >= 0 ? override : inp.loan;
}

/** Per-actor business-use fraction (0–1). 1 for non-business actors; business actors use their
 *  per-actor override if set, else the common bizPct default. */
export function actorBizFraction(actor: ActorConfig, inp: Inputs): number {
  if (!actor.biz) return 1;
  const override = inp.actorBizPct?.[actor.id];
  return (override !== undefined && override >= 0 ? override : inp.bizPct) / 100;
}

/** Standard amortized monthly EMI. Zero principal/months → 0; zero rate → straight-line. */
export function emi(principal: number, annualRatePct: number, months: number): number {
  if (principal <= 0 || months <= 0) return 0;
  const r = annualRatePct / 12 / 100;
  if (r === 0) return principal / months;
  const f = Math.pow(1 + r, months);
  return (principal * r * f) / (f - 1);
}

/** Per-year written-down-value depreciation on the reducing balance. Year 1 is half-rate
 *  UNLESS `fullFirstYear` (car used ≥180 days in the acquisition year → full rate, IT Act
 *  App-I 180-day rule). Returns the depreciation amount for each held year. */
export function wdvDepreciationSchedule(
  base: number,
  ratePct: number,
  years: number,
  fullFirstYear = false,
): number[] {
  const rate = ratePct / 100;
  let v = base;
  const out: number[] = [];
  for (let y = 1; y <= years; y++) {
    const yearRate = y === 1 && !fullFirstYear ? rate / 2 : rate;
    const d = v * yearRate;
    out.push(d);
    v -= d;
  }
  return out;
}

/** Total written-down-value depreciation over `years` (honors the 180-day year-1 rule). */
export function wdvDepreciationTotal(
  base: number,
  ratePct: number,
  years: number,
  fullFirstYear = false,
): number {
  return wdvDepreciationSchedule(base, ratePct, years, fullFirstYear).reduce((a, b) => a + b, 0);
}

/** Total maintenance over the hold (year-1 cost escalating 25%/yr). */
export function maintenanceTotal(inp: Inputs, years: number): number {
  let t = 0;
  for (let y = 1; y <= years; y++) t += inp.maintYr1 * Math.pow(1.25, y - 1);
  return t;
}

/**
 * Per-actor depreciation view for the UI: the capitalised base, the per-year WDV
 * amounts, the cumulative depreciation, and the tax SAVED on it (depreciation ×
 * the actor's tax rate). Non-depreciating actors return zeros. This is the same
 * base + rate computeScenario uses for the depreciation shield.
 */
export function actorDepreciationSchedule(
  actor: ActorConfig,
  inp: Inputs,
  years: number,
): { base: number; perYear: number[]; total: number; taxSaved: number } {
  const h = Math.max(1, years);
  const presumptive = !!actor.presumptive;
  if (!actor.deductsDep || presumptive) return { base: 0, perYear: [], total: 0, taxSaved: 0 };
  const price = actorBuyPrice(actor, inp);
  const gstEmb = (price * (inp.gstPct / 100)) / (1 + inp.gstPct / 100);
  const buse = actorBizFraction(actor, inp);
  const base = (actor.gstItc ? price - gstEmb : price) * buse;
  const perYear = wdvDepreciationSchedule(base, actor.dep * 100, h, inp.firstYearFullDep);
  const total = perYear.reduce((a, b) => a + b, 0);
  return { base, perYear, total, taxSaved: total * actorTaxRate(actor, inp) };
}

/** Running cost for a single year (1-based): maintenance escalates 25%/yr, insurance declines 10%/yr (5-yr floor). */
export function opexYear(inp: Inputs, year: number): number {
  const maint = inp.maintYr1 * Math.pow(1.25, year - 1);
  const ins = inp.insYr1 * Math.pow(0.9, Math.min(year - 1, 5));
  return inp.fuelYr + maint + ins + inp.miscYr;
}

/** Total running cost across the holding period. */
export function opexTotal(inp: Inputs, years: number): number {
  let t = 0;
  for (let y = 1; y <= years; y++) t += opexYear(inp, y);
  return t;
}

const ZERO = {
  acq: 0, tcs: 0, interest: 0, opex: 0, rental: 0, depSaved: 0, intSaved: 0,
  opexSaved: 0, itc: 0, itcOpex: 0, tcsCredit: 0, clawback: 0, opp: 0, resale: 0, commercial: 0,
};

/** Total insurance paid over the hold (year-1 premium declining 10%/yr, 5-yr floor). */
export function insuranceTotal(inp: Inputs, years: number): number {
  let t = 0;
  for (let y = 1; y <= years; y++) t += inp.insYr1 * Math.pow(0.9, Math.min(y - 1, 5));
  return t;
}

/**
 * Net after-tax cost of owning a car for `holdYears`, for one actor × mode.
 * Lower is cheaper. See the module header for the price/GST basis.
 */
export function computeScenario(
  actor: ActorConfig,
  mode: Mode,
  inp: Inputs,
  holdYears: number,
): ScenarioResult {
  const h = Math.max(1, holdYears);
  const taxRate = actorTaxRate(actor, inp);
  const nominalRate = actorLoanRatePct(actor, inp);
  const price = actorBuyPrice(actor, inp); // per-actor buy-price override, else the common price
  const buse = actorBizFraction(actor, inp);
  const gstEmb = (price * (inp.gstPct / 100)) / (1 + inp.gstPct / 100);
  const roadTax = price * (inp.roadTaxPct / 100);
  const tcs = price > 1_000_000 ? price * 0.01 : 0; // Sec 206C(1F)
  const resale = price * Math.pow(1 - inp.resaleDropPct / 100, h);
  const base: ScenarioResult = {
    ...ZERO, net: 0, effRatePct: nominalRate, hasLoan: false, note: "",
  };
  // Commercial (yellow-board) registration costs more to insure + register.
  const commercial = actor.commercialReg
    ? inp.commercialRegExtra + insuranceTotal(inp, h) * (inp.commercialInsUpliftPct / 100)
    : 0;

  // Employer-provided / CTC car: the company buys + runs it; the employee is
  // taxed only on a nominal perquisite. No purchase outflow for the employee.
  if (actor.special === "ctc") {
    const net = inp.perqMonthly * 12 * h * taxRate;
    return { ...base, net, note: "perquisite tax only — employer bears price + running costs" };
  }

  // Dealer: the car is stock-in-trade. Full GST input credit; no road tax
  // (the eventual buyer registers it); no depreciation.
  if (actor.special === "dealer") {
    const itc = gstEmb;
    const opp = price * (Math.pow(1 + inp.oppPct / 100, h) - 1);
    const net = price - itc - resale + opp;
    return { ...base, acq: price, itc, opp, resale, net, note: "inventory — full GST ITC, resold" };
  }

  // Lease: no purchase, no loan, no depreciation, no resale, no capital tied up.
  // A business lessee deducts the full rental; a personal lessee deducts nothing.
  // The commercial-registration delta is intentionally NOT applied: the lessor
  // owns and registers the vehicle, not the lessee.
  if (mode === "lease") {
    const rental = price * (inp.leasePct / 100) * h;
    const opex = opexTotal(inp, h);
    const opexSaved = actor.deductsOpex ? (rental + opex) * buse * taxRate : 0;
    const net = rental + opex - opexSaved;
    return {
      ...base, rental, opex, opexSaved, net,
      note: actor.deductsOpex
        ? "lease — rental fully deductible, no capital tied up"
        : "lease — rental not deductible (personal)",
    };
  }

  const presumptive = mode === "presumptive" || !!actor.presumptive;
  const hasLoan = mode === "loan";
  // Clamp: a car loan cannot exceed the price (else down-payment and the
  // opportunity cost on deployed capital go negative — a phantom gain).
  const loan = hasLoan ? Math.min(Math.max(0, actorLoanAmount(actor, inp)), price) : 0;
  const down = price - loan;
  // Floor tenure at 1 month (a cleared/zero tenure field must not divide by zero → NaN).
  const tenure = Math.max(1, inp.tenureMonths);
  const emiVal = hasLoan ? emi(loan, nominalRate, tenure) : 0;
  const monthsHeld = Math.min(h * 12, tenure);
  const paidHeld = emiVal * monthsHeld;
  const principalPaid = hasLoan ? (loan * monthsHeld) / tenure : 0;
  const interest = Math.max(0, paidHeld - principalPaid);
  const acq = price + roadTax; // ex-showroom (GST inside) + road tax
  const opex = opexTotal(inp, h);

  const deductsDep = actor.deductsDep && !presumptive;
  const deductsInt = actor.deductsInt && !presumptive;
  const deductsOpex = actor.deductsOpex && !presumptive;
  const itc = actor.gstItc ? gstEmb : 0;
  // ITC actors also recover the 18% GST embedded in insurance + maintenance (planning estimate).
  const itcOpex = actor.gstItc
    ? (maintenanceTotal(inp, h) + insuranceTotal(inp, h)) * (18 / 118)
    : 0;
  // ITC recovered → depreciate the ex-GST base; else the GST-inclusive price is capitalised.
  const depBase = (actor.gstItc ? price - gstEmb : price) * buse;
  const totalDep = deductsDep ? wdvDepreciationTotal(depBase, actor.dep * 100, h, inp.firstYearFullDep) : 0;
  const depSaved = totalDep * taxRate;
  const intSaved = deductsInt ? interest * buse * taxRate : 0;
  // Income-tax opex shield is on opex NET of any GST recovered as ITC (else the GST
  // portion of insurance+maintenance would be relieved twice — ITC + income-tax deduction).
  const opexSaved = deductsOpex ? (opex - itcOpex + roadTax) * buse * taxRate : 0;
  // TCS is adjustable against income tax on the return, so it nets out for any
  // taxpayer who files. Simplification: an income-tax-exempt Trust/NGO may not
  // recover it — modeled as a wash here (flagged in the in-app disclaimer).
  const tcsCredit = tcs;
  const closingWDV = deductsDep ? depBase - totalDep : 0;
  const clawback = deductsDep ? Math.max(0, resale - closingWDV) * taxRate : 0; // Sec 50
  const capitalDeployed = (hasLoan ? down : price) + roadTax + tcs;
  const opp = capitalDeployed * (Math.pow(1 + inp.oppPct / 100, h) - 1);

  const net =
    acq + tcs + interest + opex - depSaved - intSaved - opexSaved - itc - itcOpex - tcsCredit + clawback + opp - resale + commercial;

  return {
    acq, tcs, interest, opex, rental: 0, depSaved, intSaved, opexSaved, itc, itcOpex,
    tcsCredit, clawback, opp, resale, commercial, net,
    effRatePct: deductsInt ? nominalRate * (1 - taxRate) : nominalRate,
    hasLoan,
    note: presumptive ? "presumptive — depreciation/interest deemed included" : "",
  };
}

/** Default inputs matching the G1 mockup. */
export const DEFAULT_INPUTS: Inputs = {
  price: 2_000_000, loan: 1_500_000, ratePct: 9.5, tenureMonths: 72, years: 6,
  slabPct: 30, bizPct: 100, fuelYr: 90_000, maintYr1: 10_000, insYr1: 40_000,
  miscYr: 12_000, gstPct: 40, roadTaxPct: 10, leasePct: 28, corpPct: 25.17,
  oppPct: 8, resaleDropPct: 15, perqMonthly: 5_000,
  commercialInsUpliftPct: 35, commercialRegExtra: 15_000,
  actorTaxPct: {}, actorRatePct: {}, actorPrice: {}, actorLoan: {}, actorBizPct: {},
  firstYearFullDep: false,
};
