/**
 * Car purchase finance engine — Loan vs Full-payment, Person vs Company (India).
 *
 * Model (v1, documented & overridable):
 *  - EMI: standard reducing-balance amortization.
 *  - Depreciation: 15% WDV over the ownership horizon (= loan tenure in years),
 *    half-year rule optional. Ownership benefit → both COMPANY scenarios.
 *  - Interest tax shield: company business-expense deduction → COMPANY + LOAN only.
 *  - Opportunity cost: compound foregone return at oppCostRate on the UPFRONT capital
 *    tied up (full price for cash, down-payment for loan) over the horizon. The loan's
 *    financing cost is captured by the interest line, so opp-cost differs only on the
 *    upfront capital. (A full time-value/NPV mode can be added later.)
 *  - Net effective cost = nominal outflow − depreciation tax saved − interest tax saved
 *    + opportunity cost.
 */

export interface CarInputs {
  carPrice: number;
  loanAmount: number;
  annualRatePct: number;
  tenureMonths: number;
}

export interface Assumptions {
  corpTaxRatePct: number;
  depreciationRatePct: number;
  oppCostRatePct: number;
  halfYearDepreciation: boolean;
}

export interface ScenarioResult {
  downPayment: number;
  emi: number;
  totalInterest: number;
  depreciationTaxSaved: number;
  interestTaxSaved: number;
  opportunityCost: number;
  netEffectiveCost: number;
}

export interface ScenarioSet {
  personCash: ScenarioResult;
  personLoan: ScenarioResult;
  companyCash: ScenarioResult;
  companyLoan: ScenarioResult;
}

/** Standard amortized monthly EMI. Zero loan → 0; zero rate → straight-line. */
export function emi(principal: number, annualRatePct: number, months: number): number {
  if (principal <= 0 || months <= 0) return 0;
  const r = annualRatePct / 12 / 100;
  if (r === 0) return principal / months;
  const factor = Math.pow(1 + r, months);
  return (principal * r * factor) / (factor - 1);
}

/** Total written-down-value depreciation over `years`, optional half-year-1 rule. */
export function wdvDepreciationTotal(
  price: number,
  ratePct: number,
  years: number,
  halfYearFirst: boolean,
): number {
  const rate = ratePct / 100;
  let wdv = price;
  let total = 0;
  for (let y = 1; y <= years; y++) {
    const yearRate = y === 1 && halfYearFirst ? rate / 2 : rate;
    const dep = wdv * yearRate;
    total += dep;
    wdv -= dep;
  }
  return total;
}

export interface DepreciationYear {
  year: number;
  openingValue: number;
  depreciation: number;
  closingValue: number;
  /** Company-only tax benefit from that year's depreciation (individual = 0). */
  companyTaxSaved: number;
  cumulativeCompanyTaxSaved: number;
}

/**
 * Year-by-year written-down-value schedule: the car's book value as it depreciates,
 * and the COMPANY's tax benefit each year (an individual using the car personally
 * monetizes none of this — the depreciation is pure value loss for them).
 */
export function depreciationSchedule(
  price: number,
  ratePct: number,
  years: number,
  halfYearFirst: boolean,
  corpTaxRatePct: number,
): DepreciationYear[] {
  const rate = ratePct / 100;
  const taxRate = corpTaxRatePct / 100;
  const rows: DepreciationYear[] = [];
  let opening = price;
  let cumulative = 0;
  for (let year = 1; year <= years; year++) {
    const yearRate = year === 1 && halfYearFirst ? rate / 2 : rate;
    const depreciation = opening * yearRate;
    const closingValue = opening - depreciation;
    const companyTaxSaved = depreciation * taxRate;
    cumulative += companyTaxSaved;
    rows.push({
      year,
      openingValue: opening,
      depreciation,
      closingValue,
      companyTaxSaved,
      cumulativeCompanyTaxSaved: cumulative,
    });
    opening = closingValue;
  }
  return rows;
}

function scenario(
  inputs: CarInputs,
  a: Assumptions,
  isCompany: boolean,
  hasLoan: boolean,
): ScenarioResult {
  const years = Math.max(1, Math.ceil(inputs.tenureMonths / 12));
  const loan = hasLoan ? inputs.loanAmount : 0;
  const downPayment = inputs.carPrice - loan;

  const emiVal = hasLoan ? emi(loan, inputs.annualRatePct, inputs.tenureMonths) : 0;
  const totalPaid = emiVal * inputs.tenureMonths;
  const totalInterest = hasLoan ? Math.max(0, totalPaid - loan) : 0;

  const nominalOutflow = downPayment + (hasLoan ? totalPaid : 0);

  const depreciationTaxSaved = isCompany
    ? wdvDepreciationTotal(inputs.carPrice, a.depreciationRatePct, years, a.halfYearDepreciation) *
      (a.corpTaxRatePct / 100)
    : 0;

  const interestTaxSaved =
    isCompany && hasLoan ? totalInterest * (a.corpTaxRatePct / 100) : 0;

  const oppFactor = Math.pow(1 + a.oppCostRatePct / 100, years) - 1;
  const opportunityCost = downPayment * oppFactor;

  const netEffectiveCost =
    nominalOutflow - depreciationTaxSaved - interestTaxSaved + opportunityCost;

  return {
    downPayment,
    emi: emiVal,
    totalInterest,
    depreciationTaxSaved,
    interestTaxSaved,
    opportunityCost,
    netEffectiveCost,
  };
}

export function computeScenarios(inputs: CarInputs, a: Assumptions): ScenarioSet {
  return {
    personCash: scenario(inputs, a, false, false),
    personLoan: scenario(inputs, a, false, true),
    companyCash: scenario(inputs, a, true, false),
    companyLoan: scenario(inputs, a, true, true),
  };
}
