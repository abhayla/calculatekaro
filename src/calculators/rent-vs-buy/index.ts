import { buildStandardResult, cashflowAt, timelinePoint } from "../core/cashflow-math";
import { defineCalculator } from "../core/schema-validation";
import { EQUITY_EXEMPT, EQUITY_LTCG_PCT } from "../core/tax-constants";
import type { BreakdownItem, Cashflow, GlobalAssumptions, InputSchema, InputValues, StandardResult } from "../core/types";
import { inrShort } from "../../lib/format";
import { BREAK_EVEN_SEARCH_YEARS, buyingAheadFromYear, simulate, type RentBuyParams } from "./paths";

const MONTHS_PER_YEAR = 12;
/** Long-term capital gain on a home sold after 23 Jul 2024: 12.5% without indexation (Finance (No. 2) Act 2024). */
const PROPERTY_LTCG_PCT = 12.5;

const schema: InputSchema = [
  {
    key: "path", label: "Path to model", type: "select", default: "buy",
    options: [{ value: "buy", label: "Buy the home with a loan" }, { value: "rent", label: "Rent it and invest the difference" }],
    help: "Both paths pay out the same cash every month. The result always shows both; add this card twice to chart them together.",
  },
  { key: "homePrice", label: "Home price", type: "amount", unit: "INR", default: 8_000_000, min: 0, max: 1_000_000_000 },
  { key: "downPaymentPct", label: "Down payment", type: "percent", unit: "%", default: 20, min: 0, max: 100 },
  { key: "loanRatePct", label: "Loan rate", type: "percent", unit: "% p.a.", default: 8.75, min: 0, max: 30 },
  { key: "monthlyRent", label: "Rent today, a month", type: "amount", unit: "INR", default: 25_000, min: 0, max: 100_000_000, help: "For the same or a similar home." },
  { key: "rentGrowthPct", label: "Rent rise a year", type: "percent", unit: "%", default: 7, min: 0, max: 30 },
  { key: "homeGrowthPct", label: "Home price rise a year", type: "percent", unit: "%", default: 5, min: -20, max: 30, help: "How long you stay is the horizon under Shared assumptions." },
  { key: "investReturnPct", label: "Return on invested savings", type: "percent", unit: "% p.a.", default: 12, min: -20, max: 30, advanced: true, help: "Equity mutual fund SIP; markets are not guaranteed." },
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

function equityTax(gain: number): number {
  return Math.max(0, gain - EQUITY_EXEMPT) * (EQUITY_LTCG_PCT / 100);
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
  const buyTax = Math.max(0, homeGain) * (PROPERTY_LTCG_PCT / 100) + equityTax(run.buySideCorpus - run.buySideInvested);
  const rentTax = equityTax(run.rentCorpus - run.rentInvested);
  const exitTax = buying ? buyTax : rentTax;

  const paid: Cashflow[] = run.outflow.flatMap((amount, m) =>
    amount > 0 ? [cashflowAt(globals, m, -amount, m === 0 ? (buying ? "Down payment, stamp duty and registration" : "Same upfront money, invested") : buying ? "EMI, upkeep and savings invested" : "Rent and savings invested")] : [],
  );
  const exitLabel = buying ? "Home sold, loan repaid, savings redeemed" : "Investments redeemed";
  const cashflows = [...paid, cashflowAt(globals, horizon, exit, exitLabel, "exit")];
  const afterTaxCashflows = [...paid, cashflowAt(globals, horizon, exit - exitTax, `${exitLabel} (after tax)`, "exit")];

  const lead = run.rentExit - run.buyExit;
  const verdict = Math.abs(lead) < 1
    ? `Renting and buying come out level after ${yearsText(horizon)}`
    : `${lead > 0 ? "Renting" : "Buying"} is ahead by ${inrShort(Math.abs(lead))} after ${yearsText(horizon)}`;
  const aheadFrom = buyingAheadFromYear(params);
  const inrItem = (key: string, label: string, value: number, note?: string): BreakdownItem => ({ key, label, value, format: "inr", ...(note ? { note } : {}) });
  const breakdown: BreakdownItem[] = [
    { key: "verdict", label: "Before tax", value: verdict, format: "text" },
    inrItem("buyExit", "Buy: cash after selling and repaying the loan", run.buyExit, "Home value less selling cost and loan balance, plus anything the buyer invested."),
    inrItem("rentExit", "Rent: invested savings", run.rentExit, "The buyer's upfront money and every monthly difference, invested."),
    { key: "buyingAheadFrom", label: "Buying is ahead if you stay", value: aheadFrom === undefined ? `Not within ${BREAK_EVEN_SEARCH_YEARS} years` : aheadFrom === 1 ? "1 year or more" : `${aheadFrom} years or more`, format: "text", note: "First whole year at which buying leaves more cash than renting, on these inputs." },
    inrItem("upfront", "Upfront money (both paths)", run.upfront),
    inrItem("emi", "EMI", run.emi),
    inrItem("firstMonthOutflow", "Paid in the first month (both paths)", run.outflow[1] ?? 0),
    ...(buying
      ? [inrItem("homeValue", "Home value at the end", run.homeValue), inrItem("loanBalance", "Loan still owed at the end", run.loanBalance), inrItem("interestPaid", "Loan interest paid", run.interestPaid)]
      : [inrItem("rentPaid", "Rent paid", run.rentPaid), inrItem("rentInvested", "Money invested", run.rentInvested)]),
    inrItem("exitTax", "Tax when you cash out (tax impact)", exitTax, buying ? "12.5% on the home's gain without indexation; reinvesting in another home can remove it." : "12.5% on equity gains above ₹1,25,000."),
  ];

  const warnings: string[] = [];
  if (params.loanTenureMonths > horizon && run.loanBalance > 0 && buying) warnings.push("The home is sold at the end of your stay and the remaining loan is repaid from the sale.");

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
