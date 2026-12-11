import { buildStandardResult, cashflowAt, timelinePoint } from "../core/cashflow-math";
import type { BreakdownItem, Cashflow, GlobalAssumptions, InputValues, StandardResult, TimelinePoint } from "../core/types";
import { runApartment, type ApartmentRun } from "./engine";
import { toParams } from "./params";

/** Days to turn a flat into cash: marketing, negotiation, registration. A planning figure, not a promise. */
const LIQUIDITY_DAYS = 180;

/** Monthly net (rent received less what you pay), plus the exit. With `taxed`, income tax and capital gains tax are taken out. */
function cashflowsOf(run: ApartmentRun, g: GlobalAssumptions, taxed: boolean): Cashflow[] {
  const flows: Cashflow[] = [];
  for (let m = 0; m <= run.horizon; m++) {
    const amount = run.A.net[m] - (taxed ? run.tax.incomeTaxByMonth[m] : 0);
    if (Math.abs(amount) < 0.005) continue;
    const label = m === 0 ? "Booking: own money, GST and stamp duty" : taxed ? "Rent received less EMI, instalments, maintenance and income tax" : "Rent received less EMI, instalments and maintenance";
    flows.push(cashflowAt(g, m, amount, label));
  }
  const exit = run.proceedsNet - (taxed ? run.tax.capitalGainsTax : 0);
  flows.push(cashflowAt(g, run.exitMonth, exit, run.buyBack ? "Builder buy-back after loan repayment" : "Sale after selling cost and loan repayment", "exit"));
  return flows;
}

/** Pre-tax value of what you hold: the flat's value less the loan, or the buy-back cash once it is received. */
function timelineOf(run: ApartmentRun, g: GlobalAssumptions): TimelinePoint[] {
  return run.A.val.map((value, m) =>
    timelinePoint(g, m, run.buyBack && m >= run.exitMonth ? run.proceedsNet : value - run.A.bal[m]),
  );
}

function warningsOf(run: ApartmentRun): string[] {
  const p = run.params;
  const w: string[] = [];
  if (run.possession > run.horizon) w.push(`Possession (month ${run.possession}) is after the ${run.horizon}-month horizon: the flat is valued at the amount paid so far, grown at the price growth, and no EMI has started.`);
  if (p.exitMode === "buyback" && Math.round(p.buyBackMonth) > run.horizon) w.push(`Buy-back month ${p.buyBackMonth} is after the horizon, so it is moved to month ${run.horizon}.`);
  if (p.rentPayout === "adjust" && p.payMode !== "instalments") w.push("Rent adjusted against instalments only applies to the builder-instalments payment mode; it is ignored here.");
  if (!p.rentGuaranteed) w.push("No rent guarantee is assumed: you let the flat yourself after possession, at market rent less empty months.");
  if (run.tax.lostHouseLoss > 0) w.push("Interest exceeds let-out rent in some years. The new tax regime does not allow that loss against other income, so it is not claimed.");
  return w;
}

function breakdownOf(run: ApartmentRun): BreakdownItem[] {
  const t = run.totals;
  const { incomeTaxOnRent, capitalGainsTax } = run.tax;
  const inr = (key: string, label: string, value: number, note?: string): BreakdownItem => ({ key, label, value, format: "inr", note });
  const items: BreakdownItem[] = [
    inr("price", "Base price", run.price),
    inr("gstAndStamp", "GST, stamp duty and registration", run.gst + run.stamp),
    inr("ownMoneyAtBooking", "Own money at booking", run.own0),
    inr("totalPaid", "Total you pay over the horizon", t.pay, "Booking, interest-only payments, instalments, EMIs and maintenance, before rent."),
    inr("totalRent", "Total rent received", t.rent, `Guaranteed ${Math.round(t.rentGuaranteed).toLocaleString("en-IN")} + market ${Math.round(t.rentMarket).toLocaleString("en-IN")} (₹).`),
    inr("moneyPutIn", "Money you put in", t.paidIn, "Months when you pay more than the rent you get."),
    inr("moneyTakenOut", "Money taken back along the way", t.backIn, "Months when rent is more than what you pay."),
    inr("netOutOfPocket", "Net out of your pocket after rent", t.pay - t.rent),
    inr("saleProceedsNet", "Sale or buy-back proceeds after selling cost", run.saleNet),
    inr("loanOutstandingAtExit", "Loan still owed at exit", run.loanRepaid),
    inr("gainPreTax", "Gain before tax", run.gainPreTax, "Total you get (rent and net sale cash) less total you pay."),
    inr("incomeTaxOnRent", "Income tax on rent", incomeTaxOnRent, "New regime slab plus 4% cess. Assured rent in full, let-out rent after 30% standard deduction and interest."),
    inr("capitalGainsTax", "Capital gains tax on the sale", capitalGainsTax, "12.5% plus cess on sale proceeds less total cost, no indexation."),
  ];
  if (run.loan > 0) {
    items.push(
      inr("loanAmount", "Loan amount", run.loan),
      inr("emi", "EMI after possession", run.emi),
      inr("preEmiInterest", "Interest-only payments before possession", t.preEmi),
    );
  }
  const first = run.A.net[Math.min(run.possession + 1, run.horizon)];
  items.push({ key: "monthlyAfterPossession", label: "Monthly net after possession (first month)", value: first, format: "inr", note: "Negative = you pay." });
  return items;
}

export function computeApartment(inputs: InputValues, g: GlobalAssumptions): StandardResult {
  const run = runApartment(toParams(inputs), g);
  return buildStandardResult({
    calculatorId: "apartment",
    globals: g,
    cashflows: cashflowsOf(run, g, false),
    afterTaxCashflows: cashflowsOf(run, g, true),
    timeline: timelineOf(run, g),
    liquidityDays: LIQUIDITY_DAYS,
    risk: "high",
    breakdown: breakdownOf(run),
    warnings: warningsOf(run),
  });
}
