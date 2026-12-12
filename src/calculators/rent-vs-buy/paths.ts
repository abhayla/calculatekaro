/**
 * Rent vs Buy on equal cash: both paths pay the same money every month. Whoever has the cheaper
 * month invests the difference, and the renter invests the buyer's upfront money. Pure, framework-free.
 */
import { monthlyRateFromAnnualPct } from "../core/cashflow-math";
import { emiFor } from "../core/loan-math";

const MONTHS_PER_YEAR = 12;
/** Longest stay searched for the point where buying pulls ahead. */
export const BREAK_EVEN_SEARCH_YEARS = 30;

export interface RentBuyParams {
  homePrice: number;
  downPaymentPct: number;
  loanRatePct: number;
  loanTenureMonths: number;
  /** Stamp duty + registration, % of price, paid upfront and never recovered. */
  buyingCostPct: number;
  /** Owner-only yearly costs (repairs, property tax), % of the home's current value. */
  upkeepPct: number;
  /** Brokerage and other selling costs, % of the sale price. */
  sellingCostPct: number;
  homeGrowthPct: number;
  monthlyRent: number;
  rentGrowthPct: number;
  /** Effective yearly return on the invested difference. */
  investReturnPct: number;
}

export interface PathSeries {
  /** Money paid in month m (index 0 = upfront). Identical for both paths. */
  outflow: number[];
  /** Buyer: home value − loan balance + invested savings. Pre-selling-cost, pre-tax. */
  buyNetWorth: number[];
  /** Renter: invested corpus. Pre-tax. */
  rentNetWorth: number[];
}

export interface RentBuyResult extends PathSeries {
  months: number;
  emi: number;
  upfront: number;
  loanAmount: number;
  homeValue: number;
  loanBalance: number;
  sellingCost: number;
  /** Buyer's side investments (months when rent would have cost more than owning). */
  buySideCorpus: number;
  buySideInvested: number;
  rentCorpus: number;
  rentInvested: number;
  rentPaid: number;
  interestPaid: number;
  /** Cash in hand at the end, before tax: home sold, loan repaid, investments redeemed. */
  buyExit: number;
  rentExit: number;
}

export function simulate(p: RentBuyParams, months: number): RentBuyResult {
  const horizon = Math.max(0, Math.round(months));
  const downPayment = (p.homePrice * p.downPaymentPct) / 100;
  const loanAmount = Math.max(0, p.homePrice - downPayment);
  const upfront = downPayment + (p.homePrice * p.buyingCostPct) / 100;
  const emi = emiFor(loanAmount, p.loanRatePct, p.loanTenureMonths);
  const loanRate = p.loanRatePct / 100 / MONTHS_PER_YEAR;
  const investRate = monthlyRateFromAnnualPct(p.investReturnPct);
  const homeValueAt = (m: number): number => p.homePrice * Math.pow(1 + p.homeGrowthPct / 100, m / MONTHS_PER_YEAR);

  const outflow = [upfront];
  const buyNetWorth = [p.homePrice - loanAmount];
  const rentNetWorth = [upfront];
  let balance = loanAmount;
  let buySideCorpus = 0;
  let buySideInvested = 0;
  let rentCorpus = upfront;
  let rentInvested = upfront;
  let rentPaid = 0;
  let interestPaid = 0;

  for (let m = 1; m <= horizon; m++) {
    const yearIndex = Math.floor((m - 1) / MONTHS_PER_YEAR);
    const interest = balance * loanRate;
    const emiPaid = balance > 0 ? Math.min(balance + interest, emi) : 0;
    balance = Math.max(0, balance + interest - emiPaid);
    interestPaid += emiPaid > 0 ? interest : 0;
    const upkeep = (homeValueAt(yearIndex * MONTHS_PER_YEAR) * p.upkeepPct) / 100 / MONTHS_PER_YEAR;
    const buyCost = emiPaid + upkeep;
    const rent = p.monthlyRent * Math.pow(1 + p.rentGrowthPct / 100, yearIndex);
    const budget = Math.max(buyCost, rent);

    buySideCorpus = buySideCorpus * (1 + investRate) + (budget - buyCost);
    buySideInvested += budget - buyCost;
    rentCorpus = rentCorpus * (1 + investRate) + (budget - rent);
    rentInvested += budget - rent;
    rentPaid += rent;

    outflow.push(budget);
    buyNetWorth.push(homeValueAt(m) - balance + buySideCorpus);
    rentNetWorth.push(rentCorpus);
  }

  const homeValue = homeValueAt(horizon);
  const sellingCost = (homeValue * p.sellingCostPct) / 100;
  return {
    months: horizon, emi, upfront, loanAmount, outflow, buyNetWorth, rentNetWorth,
    homeValue, loanBalance: balance, sellingCost,
    buySideCorpus, buySideInvested, rentCorpus, rentInvested, rentPaid, interestPaid,
    buyExit: homeValue - sellingCost - balance + buySideCorpus,
    rentExit: rentCorpus,
  };
}

export interface BuyingLead {
  /** First whole year of stay at which buying leaves more cash than renting; undefined if never within the search. */
  fromYear?: number;
  /** Last year of that first unbroken run. Equal to BREAK_EVEN_SEARCH_YEARS when buying is still ahead at the end of the search. */
  toYear?: number;
}

/** The first unbroken run of years in which buying is ahead. The lead can flip back once the EMI ends, so both ends are reported. */
export function buyingLeadWindow(p: RentBuyParams): BuyingLead {
  let fromYear: number | undefined;
  let toYear: number | undefined;
  for (let year = 1; year <= BREAK_EVEN_SEARCH_YEARS; year++) {
    const r = simulate(p, year * MONTHS_PER_YEAR);
    const ahead = r.buyExit > r.rentExit;
    if (ahead && fromYear === undefined) fromYear = year;
    if (ahead && fromYear !== undefined) toYear = year;
    if (!ahead && fromYear !== undefined) break;
  }
  return { fromYear, toYear };
}
