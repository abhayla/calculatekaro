import type { ApartmentParams } from "./params";
import type { MonthlySeries } from "./engine";
import {
  CESS,
  HOUSE_PROPERTY_LOSS_SETOFF_LIMIT,
  HOUSE_PROPERTY_STD_DEDUCTION,
  PRE_CONSTRUCTION_INTEREST_YEARS,
  PROPERTY_LTCG_PCT,
} from "./tax-rules";

/** What the tax step needs from a run; kept structural so tax.ts does not depend on engine values. */
export interface TaxInput {
  params: ApartmentParams;
  horizon: number;
  cost: number;
  possession: number;
  exitMonth: number;
  saleNet: number;
  A: MonthlySeries;
}

export interface TaxOutcome {
  /** Income tax paid in the last month of each financial year (index = month), 0 elsewhere. */
  incomeTaxByMonth: number[];
  incomeTaxOnRent: number;
  capitalGainsTax: number;
  /** House-property loss the new regime does not let you use (reported, never silently dropped). */
  lostHouseLoss: number;
}

/** Indian financial year (April to March) of an ISO date: 2026 means Apr 2026 to Mar 2027. */
function financialYear(iso: string): number {
  const [y, m] = iso.split("-").map(Number);
  return m >= 4 ? y : y - 1;
}

/**
 * Tax on rent and on the sale, at the workspace slab plus cess.
 * Rent up to possession (the builder's assured payments) is taxed in full as other income.
 * Rent after possession is let-out house property: 30% standard deduction, loan interest after
 * possession and one fifth of pre-possession interest for five years are deducted, and a loss is lost.
 */
export function applyTax(run: TaxInput, slabPct: number, dates: string[]): TaxOutcome {
  const rate = (slabPct / 100) * (1 + CESS);
  const capitalGainsRate = (PROPERTY_LTCG_PCT / 100) * (1 + CESS);
  const { A, horizon } = run;
  const monthsByFy = new Map<number, number[]>();
  for (let m = 0; m <= horizon; m++) {
    const fy = financialYear(dates[m]);
    monthsByFy.set(fy, [...(monthsByFy.get(fy) ?? []), m]);
  }
  let preInterest = 0;
  for (let m = 0; m <= horizon; m++) preInterest += A.pre[m];
  const possessionFy = financialYear(dates[Math.min(run.possession, horizon)]);

  const incomeTaxByMonth = new Array<number>(horizon + 1).fill(0);
  let incomeTaxOnRent = 0;
  let lostHouseLoss = 0;
  for (const [fy, months] of monthsByFy) {
    let assured = 0, houseRent = 0, houseInterest = 0;
    for (const m of months) {
      if (m <= run.possession) assured += A.rentG[m];
      else {
        houseRent += A.rentG[m];
        houseInterest += A.emiInt[m];
      }
    }
    const k = fy - possessionFy;
    const preShare = k >= 0 && k < PRE_CONSTRUCTION_INTEREST_YEARS ? preInterest / PRE_CONSTRUCTION_INTEREST_YEARS : 0;
    const houseIncome = houseRent * (1 - HOUSE_PROPERTY_STD_DEDUCTION) - houseInterest - preShare;
    if (houseIncome < -HOUSE_PROPERTY_LOSS_SETOFF_LIMIT) lostHouseLoss += -houseIncome;
    const tax = rate * assured + (houseIncome > 0 ? rate * houseIncome : 0);
    incomeTaxByMonth[months[months.length - 1]] += tax;
    incomeTaxOnRent += tax;
  }
  const capitalGainsTax = capitalGainsRate * Math.max(0, run.saleNet - run.cost);
  return { incomeTaxByMonth, incomeTaxOnRent, capitalGainsTax, lostHouseLoss };
}
