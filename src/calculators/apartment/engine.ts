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
  adj: number[];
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
  gst: number;
  stamp: number;
  cost: number;
  possession: number;
  loan: number;
  down: number;
  emi: number;
  own0: number;
  exitMonth: number;
  buyBack: boolean;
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
  const gst = (p.gstPct / 100) * price;
  const stamp = (p.stampPct / 100) * price;
  const cost = price + gst + stamp;
  const possession = Math.max(1, Math.round(p.possessionMonths + p.delayMonths));
  const loanOn = p.payMode === "loan";
  const instOn = p.payMode === "instalments";
  const down = loanOn ? (price * p.downPct) / 100 : 0;
  const loan = loanOn ? price - down : 0;
  const monthlyRate = p.loanRatePct / 100 / 12;
  const emiMonths = Math.max(1, Math.round(p.loanTenureYears * 12));
  const emi = emiFor(loan, monthlyRate, emiMonths);
  const buyBack = p.exitMode === "buyback";
  const exitMonth = buyBack ? clamp(Math.round(p.buyBackMonth), 1, H) : H;
  const growth = p.priceGrowthPct / 100;
  const sellCost = p.sellingCostPct / 100;
  const inflation = g.inflationPct / 100;
  const guaranteeMonths = p.rentGuaranteed ? Math.round(p.guaranteeYears * 12) : 0;
  const stop = Math.round(p.builderStopMonth);
  const occupied = 1 - clamp(p.emptyMonths, 0, 12) / 12;

  const A: MonthlySeries = {
    own: [], pre: [], inst: [], emi: [], emiInt: [], emiPrin: [], main: [], pay: [], rentG: [], guaranteed: [],
    adj: [], rec: [], net: [], bal: [], val: [], paidForFlat: [],
  };
  let balance = 0;
  for (let m = 0; m <= H; m++) {
    let own = 0, pre = 0, inst = 0, emiPaid = 0, main = 0, interest = 0, principal = 0;
    if (m <= exitMonth) {
      if (m === 0) {
        own = loanOn ? down + gst + stamp : instOn ? 0.1 * price + gst + stamp : cost;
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
      guaranteed =
        p.rentGuaranteed && m <= guaranteeMonths && !(stop > 0 && m >= stop) && !(p.rentPayout === "after" && m <= possession);
      if (guaranteed) rent = p.guaranteedRent * step;
      else if (m > possession) rent = p.marketRent * occupied * step;
    }
    let adj = 0;
    let received = rent;
    if (p.rentPayout === "adjust" && instOn && guaranteed && m <= possession) {
      adj = Math.min(inst, rent);
      inst -= adj;
      received = rent - adj;
    }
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
    A.adj.push(adj);
    A.rec.push(received);
    A.net.push(received - pay);
    A.bal.push(balance);
    A.paidForFlat.push(fraction * price);
    A.val.push(m <= exitMonth ? fraction * price * Math.pow(1 + growth, m / 12) : 0);
  }

  const saleNet = buyBack ? p.buyBackPrice : A.val[exitMonth] * (1 - sellCost);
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
    params: p, horizon: H, price, gst, stamp, cost, possession, loan, down, emi, own0: A.own[0], exitMonth, buyBack,
    saleNet, loanRepaid, proceedsNet, A, totals, gainPreTax,
  };
  const dates = Array.from({ length: H + 1 }, (_, m) => addMonthsIso(g.startDate, m));
  return { ...base, tax: applyTax(base, g.taxSlabPct, dates) };
}
