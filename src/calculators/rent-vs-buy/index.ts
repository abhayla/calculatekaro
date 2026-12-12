import { buildStandardResult, cashflowAt, timelinePoint } from "../core/cashflow-math";
import { defineCalculator } from "../core/schema-validation";
import { EQUITY_EXEMPT, EQUITY_LTCG_PCT } from "../core/tax-constants";
import type { BreakdownItem, Cashflow, GlobalAssumptions, InputSchema, InputValues, StandardResult } from "../core/types";
import { inrShort } from "../../lib/format";
import { BREAK_EVEN_SEARCH_YEARS, buyingLeadWindow, simulate, type BuyingLead, type RentBuyParams } from "./paths";

const MONTHS_PER_YEAR = 12;
/** Long-term capital gain on a home sold after 23 Jul 2024: 12.5% without indexation (Finance (No. 2) Act 2024). */
const PROPERTY_LTCG_PCT = 12.5;
/** A home sold within this many months is a short-term gain, taxed at the slab. */
const PROPERTY_LONG_TERM_MONTHS = 24;
/** Equity redeemed within this many months is a short-term gain: 20%, no exemption (Finance (No. 2) Act 2024). */
const EQUITY_LONG_TERM_MONTHS = 12;
const EQUITY_STCG_PCT = 20;
const MIN_HOME_PRICE = 100_000;

const schema: InputSchema = [
  {
    key: "path", label: "Path to model", type: "select", default: "buy",
    options: [{ value: "buy", label: "Buy the home with a loan" }, { value: "rent", label: "Rent it and invest the difference" }],
    help: "Both paths pay out the same cash every month. The result always shows both; add this card twice to chart them together.",
  },
  { key: "homePrice", label: "Home price", type: "amount", unit: "INR", default: 8_000_000, min: MIN_HOME_PRICE, max: 1_000_000_000 },
  { key: "downPaymentPct", label: "Down payment", type: "percent", unit: "%", default: 20, min: 0, max: 100 },
  { key: "loanRatePct", label: "Loan rate", type: "percent", unit: "% p.a.", default: 8.75, min: 0, max: 30 },
  { key: "monthlyRent", label: "Rent today, a month", type: "amount", unit: "INR", default: 25_000, min: 0, max: 100_000_000, help: "For the same or a similar home." },
  { key: "rentGrowthPct", label: "Rent rise a year", type: "percent", unit: "%", default: 7, min: 0, max: 30 },
  { key: "homeGrowthPct", label: "Home price rise a year", type: "percent", unit: "%", default: 5, min: -20, max: 30, help: "How long you stay is the horizon under Shared assumptions." },
  { key: "investReturnPct", label: "Return on invested savings", type: "percent", unit: "% p.a.", default: 12, min: -20, max: 30, help: "What the renter earns on the money not spent on the home (equity mutual fund). Not guaranteed, and it decides the answer: try 8% to 10% too." },
  { key: "loanTenureYears", label: "Loan tenure", type: "duration", unit: "years", default: 20, min: 1, max: 40, advanced: true },
  { key: "buyingCostPct", label: "Stamp duty and registration", type: "percent", unit: "%", default: 7, min: 0, max: 20, advanced: true },
  { key: "upkeepPct", label: "Owner's upkeep a year", type: "percent", unit: "%", default: 0.5, min: 0, max: 10, advanced: true, help: "Repairs and property tax that only an owner pays, as % of the home's value." },
  { key: "sellingCostPct", label: "Selling cost", type: "percent", unit: "%", default: 1, min: 0, max: 10, advanced: true, help: "Brokerage when you sell." },
];

function toParams(inputs: InputValues): RentBuyParams {
  return {
    homePrice: inputs.homePrice as number,
    downPaymentPct: inputs.downPaymentPct as number,
    loanRatePct: inputs.loanRatePct as number,
    loanTenureMonths: Math.round((inputs.loanTenureYears as number) * MONTHS_PER_YEAR),
    buyingCostPct: inputs.buyingCostPct as number,
    upkeepPct: inputs.upkeepPct as number,
    sellingCostPct: inputs.sellingCostPct as number,
    homeGrowthPct: inputs.homeGrowthPct as number,
    monthlyRent: inputs.monthlyRent as number,
    rentGrowthPct: inputs.rentGrowthPct as number,
    investReturnPct: inputs.investReturnPct as number,
  };
}

/** Tax on equity gains at redemption. Units bought in the last year are treated like the rest (small, and it keeps the model simple). */
function equityTax(gain: number, heldMonths: number): number {
  if (gain <= 0) return 0;
  if (heldMonths <= EQUITY_LONG_TERM_MONTHS) return gain * (EQUITY_STCG_PCT / 100);
  return Math.max(0, gain - EQUITY_EXEMPT) * (EQUITY_LTCG_PCT / 100);
}

function homeTax(gain: number, heldMonths: number, slabPct: number): number {
  if (gain <= 0) return 0;
  return gain * ((heldMonths < PROPERTY_LONG_TERM_MONTHS ? slabPct : PROPERTY_LTCG_PCT) / 100);
}

function leadText(lead: number, months: number): string {
  if (Math.abs(lead) < 1) return `Renting and buying come out level after ${yearsText(months)}`;
  return `${lead > 0 ? "Renting" : "Buying"} is ahead by ${inrShort(Math.abs(lead))} after ${yearsText(months)}`;
}

function leadWindowText({ fromYear, toYear }: BuyingLead): string {
  if (fromYear === undefined || toYear === undefined) return `Not within ${BREAK_EVEN_SEARCH_YEARS} years`;
  if (toYear >= BREAK_EVEN_SEARCH_YEARS) return fromYear === 1 ? "1 year or more" : `${fromYear} years or more`;
  return fromYear === toYear ? `Only around year ${fromYear}` : `Only between ${fromYear} and ${toYear} years`;
}

function yearsText(months: number): string {
  const years = months / MONTHS_PER_YEAR;
  return `${Number.isInteger(years) ? years : years.toFixed(1)} year${years === 1 ? "" : "s"}`;
}

function compute(inputs: InputValues, globals: GlobalAssumptions): StandardResult {
  const params = toParams(inputs);
  const horizon = globals.horizonMonths;
  const run = simulate(params, horizon);
  const buying = inputs.path !== "rent";
  const netWorth = buying ? run.buyNetWorth : run.rentNetWorth;
  const exit = buying ? run.buyExit : run.rentExit;

  const homeGain = run.homeValue - run.sellingCost - params.homePrice * (1 + params.buyingCostPct / 100);
  const buyTax = homeTax(homeGain, horizon, globals.taxSlabPct) + equityTax(run.buySideCorpus - run.buySideInvested, horizon);
  const rentTax = equityTax(run.rentCorpus - run.rentInvested, horizon);
  const exitTax = buying ? buyTax : rentTax;

  const paid: Cashflow[] = run.outflow.flatMap((amount, m) =>
    amount > 0 ? [cashflowAt(globals, m, -amount, m === 0 ? (buying ? "Down payment, stamp duty and registration" : "Same upfront money, invested") : buying ? "EMI, upkeep and savings invested" : "Rent and savings invested")] : [],
  );
  const underwater = buying && exit < 0;
  const exitLabel = underwater ? "Paid to close the loan after the sale" : buying ? "Home sold, loan repaid, savings redeemed" : "Investments redeemed";
  const cashflows = [...paid, cashflowAt(globals, horizon, exit, exitLabel, "exit")];
  const afterTaxCashflows = [...paid, cashflowAt(globals, horizon, exit - exitTax, `${exitLabel} (after tax)`, "exit")];

  const returnNote = `With investments earning ${params.investReturnPct}% a year, which is not guaranteed.`;
  const inrItem = (key: string, label: string, value: number, note?: string): BreakdownItem => ({ key, label, value, format: "inr", ...(note ? { note } : {}) });
  const breakdown: BreakdownItem[] = [
    { key: "verdict", label: "Before tax", value: leadText(run.rentExit - run.buyExit, horizon), format: "text", note: returnNote },
    { key: "verdictAfterTax", label: "After tax", value: leadText(run.rentExit - rentTax - (run.buyExit - buyTax), horizon), format: "text", note: returnNote },
    inrItem("buyExit", "Buy: cash after selling and repaying the loan", run.buyExit, "Home value less selling cost and loan balance, plus anything the buyer invested."),
    inrItem("rentExit", "Rent: invested savings", run.rentExit, "The buyer's upfront money and every monthly difference, invested."),
    { key: "buyingAheadFrom", label: `Buying is ahead if you stay (at ${params.investReturnPct}% investment return)`, value: leadWindowText(buyingLeadWindow(params)), format: "text", note: "Whole years of stay, before tax, at which buying leaves more cash than renting. The lead can flip back once the loan is repaid." },
    inrItem("upfront", "Upfront money (both paths)", run.upfront),
    inrItem("emi", "EMI", run.emi),
    inrItem("firstMonthOutflow", "Paid in the first month (both paths)", run.outflow[1] ?? 0),
    ...(buying
      ? [inrItem("homeValue", "Home value at the end", run.homeValue), inrItem("loanBalance", "Loan still owed at the end", run.loanBalance), inrItem("interestPaid", "Loan interest paid", run.interestPaid)]
      : [inrItem("rentPaid", "Rent paid", run.rentPaid), inrItem("rentInvested", "Money invested", run.rentInvested)]),
    inrItem("exitTax", "Tax when you cash out (tax impact)", exitTax, buying ? "12.5% on the home's gain without indexation (slab rate if sold within 2 years); reinvesting in another home can remove it." : "12.5% on equity gains above ₹1,25,000 (20% if redeemed within a year)."),
  ];

  const warnings: string[] = [];
  if (underwater) warnings.push(`The sale does not cover the loan: you pay ${inrShort(-exit)} more to close it.`);
  else if (params.loanTenureMonths > horizon && run.loanBalance > 0 && buying) warnings.push("The home is sold at the end of your stay and the remaining loan is repaid from the sale.");

  return buildStandardResult({
    calculatorId: "rent-vs-buy",
    globals,
    cashflows,
    afterTaxCashflows,
    timeline: netWorth.map((value, m) => timelinePoint(globals, m, value)),
    liquidityDays: buying ? 90 : 3,
    risk: buying ? "medium" : "high",
    warnings,
    breakdown,
  });
}

export default defineCalculator({
  manifest: { id: "rent-vs-buy", name: "Rent vs Buy", category: "Property", version: "1.0.0", icon: "🏡", blurb: "Should I rent or buy my home?" },
  schema,
  compute,
});
