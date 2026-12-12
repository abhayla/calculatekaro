import { incomeTax, STANDARD_DEDUCTION, type TaxResult } from "../../lib/income-tax";
import { CAR_PERQUISITE_MONTHLY } from "../../lib/derive";
import { inr } from "../../lib/format";

const MONTHS_PER_YEAR = 12;
/** Employer and employee provident fund, each, as a share of basic pay. */
const PF_RATE = 0.12;
/** Statutory PF wage ceiling (₹ a month); many employers cap both contributions here. */
const PF_WAGE_CEILING_MONTHLY = 15_000;
/** Gratuity provision employers put inside CTC: 15 days of basic for each 26-day working month. */
const GRATUITY_RATE = 15 / 26 / MONTHS_PER_YEAR;
/** Highest employer NPS contribution (% of basic) deductible in the new regime. */
export const MAX_EMPLOYER_NPS_PCT = 14;
/** Employer PF + NPS above this in a year is taxed as a perquisite. */
export const EMPLOYER_RETIREMENT_CAP = 750_000;
/** Highest professional tax a state may levy in a year. */
export const MAX_PROFESSIONAL_TAX = 2_500;

export type PfMode = "basic" | "ceiling" | "none";

export interface SalaryParams {
  ctc: number;
  /** Basic pay as % of CTC. */
  basicPct: number;
  /** Employer NPS as % of basic (0 to 14). */
  employerNpsPct: number;
  /** Lease rental and running cost the employer pays for a leased car, ₹ a month (0 = no car). */
  carLeaseMonthly: number;
  /** Engine above 1.6 litres raises the taxable perquisite. */
  carAbove1600cc: boolean;
  pfMode: PfMode;
  gratuityInCtc: boolean;
  /** Professional tax, ₹ a year. */
  professionalTax: number;
}

export interface TakeHome {
  basic: number;
  employerPf: number;
  employeePf: number;
  gratuity: number;
  employerNps: number;
  carLease: number;
  /** Cash salary paid before deductions = CTC less what the employer pays elsewhere. */
  grossSalary: number;
  /** Taxable value of the leased car. */
  carPerquisite: number;
  /** Employer PF + NPS above ₹7.5 lakh, taxed as salary. */
  retirementExcess: number;
  standardDeduction: number;
  tax: TaxResult;
  /** Professional tax actually deducted, ₹ a year (capped at the statutory maximum). */
  professionalTax: number;
  /** In-hand salary for the year: gross less employee PF, professional tax and income tax. Zero when the inputs do not fit together. */
  takeHomeYear: number;
  takeHomeMonth: number;
  /** True when the employer-paid parts exceed the CTC (inputs do not fit together). */
  overAllocated: boolean;
}

function pfFor(basic: number, mode: PfMode): number {
  if (mode === "none") return 0;
  const wage = mode === "ceiling" ? Math.min(basic, PF_WAGE_CEILING_MONTHLY * MONTHS_PER_YEAR) : basic;
  return wage * PF_RATE;
}

/** CTC to in-hand salary for one year, new tax regime. */
export function takeHome(p: SalaryParams): TakeHome {
  const ctc = Math.max(0, p.ctc);
  const basic = ctc * (p.basicPct / 100);
  const employerPf = pfFor(basic, p.pfMode);
  const gratuity = p.gratuityInCtc ? basic * GRATUITY_RATE : 0;
  const employerNps = basic * (Math.min(Math.max(0, p.employerNpsPct), MAX_EMPLOYER_NPS_PCT) / 100);
  const carLease = Math.max(0, p.carLeaseMonthly) * MONTHS_PER_YEAR;
  const rawGross = ctc - employerPf - gratuity - employerNps - carLease;
  const grossSalary = Math.max(0, rawGross);
  const carPerquisite = carLease > 0 ? (p.carAbove1600cc ? CAR_PERQUISITE_MONTHLY.large : CAR_PERQUISITE_MONTHLY.small) * MONTHS_PER_YEAR : 0;
  const retirementExcess = Math.max(0, employerPf + employerNps - EMPLOYER_RETIREMENT_CAP);
  const overAllocated = rawGross < 0;
  const taxableBeforeDeduction = grossSalary + carPerquisite + retirementExcess;
  const tax = incomeTax(taxableBeforeDeduction, { salaried: true });
  // No cash salary is left to deduct from when the employer-paid parts already exceed the CTC.
  const employeePf = overAllocated ? 0 : employerPf;
  const professionalTax = overAllocated ? 0 : Math.min(Math.max(0, p.professionalTax), MAX_PROFESSIONAL_TAX, grossSalary);
  const takeHomeYear = overAllocated ? 0 : Math.max(0, grossSalary - employeePf - professionalTax - tax.totalTax);
  return {
    basic, employerPf, employeePf, gratuity, employerNps, carLease, grossSalary, carPerquisite, retirementExcess,
    standardDeduction: Math.min(STANDARD_DEDUCTION, taxableBeforeDeduction),
    tax, professionalTax, takeHomeYear, takeHomeMonth: takeHomeYear / MONTHS_PER_YEAR, overAllocated,
  };
}

interface TaxLever {
  key: "nps" | "car";
  title: string;
  /** Income tax saved in a year. */
  taxSaved: number;
  /** Change in in-hand salary for the year (negative: less cash, because money moves elsewhere). */
  takeHomeChange: number;
  /** Money moved out of cash salary into the benefit, ₹ a year. */
  moved: number;
  note: string;
}

/** Car lease amount used to illustrate the lever when the user has no leased car. */
const SAMPLE_CAR_LEASE_MONTHLY = 30_000;

/** What the two new-regime salary levers would do for this person; a lever already in full use is left out. */
export function taxLevers(p: SalaryParams): TaxLever[] {
  const now = takeHome(p);
  const levers: TaxLever[] = [];
  if (p.employerNpsPct < MAX_EMPLOYER_NPS_PCT) {
    const alt = takeHome({ ...p, employerNpsPct: MAX_EMPLOYER_NPS_PCT });
    levers.push({
      key: "nps", title: `Employer NPS at ${MAX_EMPLOYER_NPS_PCT}% of basic`,
      taxSaved: now.tax.totalTax - alt.tax.totalTax, takeHomeChange: alt.takeHomeYear - now.takeHomeYear, moved: alt.employerNps - now.employerNps,
      note: now.retirementExcess > 0 || alt.retirementExcess > 0
        ? `Employer PF and NPS above ${inr(EMPLOYER_RETIREMENT_CAP)} a year are taxed as salary, which limits this saving. The money is locked in NPS until retirement.`
        : "The money goes into your NPS account and is locked until retirement. Ask HR whether the company offers it.",
    });
  }
  if (p.carLeaseMonthly <= 0) {
    const alt = takeHome({ ...p, carLeaseMonthly: SAMPLE_CAR_LEASE_MONTHLY });
    levers.push({
      key: "car", title: `Employer car lease (example: ${inr(SAMPLE_CAR_LEASE_MONTHLY)} a month)`,
      taxSaved: now.tax.totalTax - alt.tax.totalTax, takeHomeChange: alt.takeHomeYear - now.takeHomeYear, moved: alt.carLease,
      note: "Worth it only if you would pay for a car anyway: the lease and running cost come out of salary before tax and you are taxed on a small fixed value.",
    });
  }
  return levers;
}
