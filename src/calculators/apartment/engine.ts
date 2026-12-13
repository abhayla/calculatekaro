import { addMonthsIso } from "../core/cashflow-math";
import type { GlobalAssumptions } from "../core/types";
import type { ApartmentParams } from "./params";
import { applyTax, type TaxOutcome } from "./tax";

/** Month-indexed series, length horizonMonths + 1. Payments are positive numbers; `net` is signed (+ = money back to you). */
export interface MonthlySeries {
  own: number[];
  pre: number[];
  inst: number[];
  emi: number[];
  emiInt: number[];
  emiPrin: number[];
  main: number[];
  pay: number[];
  rentG: number[];
  /** 1 where the month's rent is the builder's guaranteed rent, else 0. */
  guaranteed: number[];
  rec: number[];
  net: number[];
  bal: number[];
  val: number[];
  paidForFlat: number[];
}

export interface ApartmentTotals {
  pay: number;
  rent: number;
  rentGuaranteed: number;
  rentMarket: number;
  paidIn: number;
  backIn: number;
  preEmi: number;
  emi: number;
  maintenance: number;
  instalments: number;
  emiCount: number;
}

export interface ApartmentRun {
  params: ApartmentParams;
  horizon: number;
  price: number;
  cost: number;
  possession: number;
  loan: number;
  down: number;
  emi: number;
  own0: number;
  exitMonth: number;
  /** Yearly growth implied by the typed exit price against the total price, over the horizon. */
  impliedGrowthPct: number;
  saleNet: number;
  loanRepaid: number;
  proceedsNet: number;
  A: MonthlySeries;
  totals: ApartmentTotals;
  /** Pre-tax gain: Σ monthly net + net sale proceeds. */
  gainPreTax: number;
  tax: TaxOutcome;
}

const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

function emiFor(loan: number, monthlyRate: number, months: number): number {
  if (loan <= 0) return 0;
  if (monthlyRate <= 0) return loan / months;
  const f = Math.pow(1 + monthlyRate, months);
  return (loan * monthlyRate * f) / (f - 1);
}

/** Pure monthly engine. No input validation here: `defineCalculator` validates before compute(). */
export function runApartment(p: ApartmentParams, g: GlobalAssumptions): ApartmentRun {
  const H = g.horizonMonths;
  const price = p.price;
  const cost = price;
  const possession = Math.max(1, Math.round(p.possessionMonths + p.delayMonths));
  const loanOn = p.payMode === "loan";
  const instOn = p.payMode === "instalments";
  const loan = loanOn ? clamp(p.loanAmount, 0, price) : 0;
  const down = loanOn ? price - loan : 0;
  const monthlyRate = p.loanRatePct / 100 / 12;
  const emiMonths = Math.max(1, Math.round(p.loanTenureYears * 12));
  const emi = emiFor(loan, monthlyRate, emiMonths);
  const exitMonth = H;
  const inflation = g.inflationPct / 100;
  const guaranteeMonths = p.rentGuaranteed ? Math.round(p.guaranteeYears * 12) : 0;
  const afterGuarantee = p.rentAfterPct / 100;

  const A: MonthlySeries = {
    own: [], pre: [], inst: [], emi: [], emiInt: [], emiPrin: [], main: [], pay: [], rentG: [], guaranteed: [],
    rec: [], net: [], bal: [], val: [], paidForFlat: [],
  };
  let balance = 0;
  for (let m = 0; m <= H; m++) {
    let own = 0, pre = 0, inst = 0, emiPaid = 0, main = 0, interest = 0, principal = 0;
    if (m <= exitMonth) {
      if (m === 0) {
        own = loanOn ? down : instOn ? 0.1 * price : cost;
        balance = 0;
      } else if (m <= possession) {
        if (loanOn) {
          balance = (loan * m) / possession;
          pre = balance * monthlyRate;
        }
        if (instOn) inst = (0.9 * price) / possession;
      } else {
        if (loanOn && balance > 0.5 && m - possession <= emiMonths) {
          interest = balance * monthlyRate;
          principal = Math.min(balance, emi - interest);
          balance -= principal;
          emiPaid = interest + principal;
        }
        main = p.maintenance * Math.pow(1 + inflation, Math.floor((m - possession - 1) / 12));
      }
    } else balance = 0;

    let rent = 0;
    let guaranteed = false;
    if (m >= 1 && m <= exitMonth) {
      const step = Math.pow(1 + p.rentGrowthPct / 100, Math.floor((m - 1) / 12));
      guaranteed = p.rentGuaranteed && m <= guaranteeMonths && !(p.rentStart === "possession" && m <= possession);
      if (guaranteed) rent = p.rent * step;
      else if (m > possession) rent = p.rent * (p.rentGuaranteed ? afterGuarantee : 1) * step;
    }
    const received = rent;
    const pay = own + pre + inst + emiPaid + main;
    const fraction = instOn
      ? (0.1 * price + (0.9 * price * Math.min(m, possession)) / possession) / price
      : loanOn
        ? (down + (loan * Math.min(m, possession)) / possession) / price
        : 1;

    A.own.push(own);
    A.pre.push(pre);
    A.inst.push(inst);
    A.emi.push(emiPaid);
    A.emiInt.push(interest);
    A.emiPrin.push(principal);
    A.main.push(main);
    A.pay.push(pay);
    A.rentG.push(rent);
    A.guaranteed.push(guaranteed ? 1 : 0);
    A.rec.push(received);
    A.net.push(received - pay);
    A.bal.push(balance);
    A.paidForFlat.push(fraction * price);
    A.val.push(0);
  }
  // The flat's value climbs from what has been paid to the typed exit price, at one steady yearly rate.
  const paidAtExit = A.paidForFlat[exitMonth];
  const monthlyGrowth = paidAtExit > 0 && p.exitPrice > 0 ? Math.pow(p.exitPrice / paidAtExit, 1 / exitMonth) : 1;
  for (let m = 0; m <= exitMonth; m++) A.val[m] = p.exitPrice > 0 ? A.paidForFlat[m] * Math.pow(monthlyGrowth, m) : 0;
  const impliedGrowthPct = (Math.pow(Math.max(p.exitPrice, 0) / price, 12 / exitMonth) - 1) * 100;

  const saleNet = p.exitPrice;
  const loanRepaid = A.bal[exitMonth];
  const proceedsNet = saleNet - loanRepaid;
  const totals: ApartmentTotals = {
    pay: 0, rent: 0, rentGuaranteed: 0, rentMarket: 0, paidIn: 0, backIn: 0, preEmi: 0, emi: 0, maintenance: 0, instalments: 0, emiCount: 0,
  };
  for (let m = 0; m <= H; m++) {
    totals.pay += A.pay[m];
    totals.rent += A.rentG[m];
    if (A.guaranteed[m]) totals.rentGuaranteed += A.rentG[m];
    else totals.rentMarket += A.rentG[m];
    totals.paidIn += Math.max(0, -A.net[m]);
    totals.backIn += Math.max(0, A.net[m]);
    totals.preEmi += A.pre[m];
    totals.emi += A.emi[m];
    totals.maintenance += A.main[m];
    totals.instalments += A.inst[m];
    if (A.emi[m] > 0) totals.emiCount++;
  }
  const gainPreTax = A.net.reduce((a, b) => a + b, 0) + proceedsNet;
  const base = {
    params: p, horizon: H, price, cost, possession, loan, down, emi, own0: A.own[0], exitMonth, impliedGrowthPct,
    saleNet, loanRepaid, proceedsNet, A, totals, gainPreTax,
  };
  const dates = Array.from({ length: H + 1 }, (_, m) => addMonthsIso(g.startDate, m));
  return { ...base, tax: applyTax(base, g.taxSlabPct, dates) };
}
