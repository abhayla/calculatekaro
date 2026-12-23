import { addMonthsIso, buildStandardResult, cashflowAt, timelinePoint } from "../core/cashflow-math";
import { defaultsFor, defineCalculator } from "../core/schema-validation";
import { EQUITY_EXEMPT, EQUITY_LTCG_PCT } from "../core/tax-constants";
import { InputValidationError, type BreakdownItem, type Cashflow, type GlobalAssumptions, type InputError, type InputSchema, type InputValues, type RowValue, type StandardResult } from "../core/types";
import { priceText, profitText, sharesText } from "./format";

const MAX_PURCHASES = 50;
const MAX_SHARES = 100_000_000;
const MAX_PRICE = 10_000_000;
const MAX_SHOWN_RATE_PCT = 1_000_000;
const DAYS_PER_YEAR = 365;
const MS_PER_DAY = 86_400_000;

const schema: InputSchema = [
  {
    key: "purchases", label: "Your purchases", type: "rows", maxRows: MAX_PURCHASES, addLabel: "+ Add another purchase", inline: true,
    help: "One row per purchase. Had a split or bonus? Use the share count and price after it. Fractions are fine, for example 2.5. Type 0 as the price for free or bonus shares. Include brokerage in the price if you like. Over 50 purchases? Type the older ones as one purchase.",
    columns: [
      { key: "shares", label: "Shares", type: "quantity", unit: "shares", default: null, optional: true, min: 0, max: MAX_SHARES },
      { key: "price", label: "Price per share", type: "amount", default: null, optional: true, min: 0, max: MAX_PRICE },
    ],
    default: [{ shares: 100, price: 250 }, { shares: 200, price: 275 }],
  },
  { key: "currentPrice", label: "Current price per share", type: "amount", unit: "INR", fractional: true, default: 300, optional: true, min: 0, max: MAX_PRICE, help: "What one share sells for today. Leave blank if you only want the average." },
  { key: "extraShares", label: "If you buy more: shares", type: "quantity", unit: "shares", default: null, optional: true, min: 0, max: MAX_SHARES, help: "Optional. See your new average if you buy more." },
  { key: "extraPrice", label: "If you buy more: price per share", type: "amount", unit: "INR", fractional: true, default: null, optional: true, min: 0, max: MAX_PRICE, help: "Leave blank to buy at the current price." },
];

const NO_PURCHASE_MESSAGE = "Type the shares and the price of at least one purchase.";
const EXTRA_PRICE_MESSAGE = "Type a price for the extra shares, or the current price above.";
const NO_PRICE_WARNING = "No current price typed, so your shares are shown at what you paid: no profit or loss.";

interface ExtraBuy {
  shares: number;
  price: number;
  newShares: number;
  newSpent: number;
  newAverage: number;
  /** Worth at the current price after buying more; null when there is no current price. */
  worth: number | null;
}

export interface Analysis {
  shares: number;
  spent: number;
  average: number;
  /** 1-based row numbers that were typed but cannot count (half filled, or 0 shares). */
  leftOut: number[];
  currentPrice: number | null;
  value: number;
  profit: number;
  extra: ExtraBuy | null;
}

const asNumber = (cell: string | number | null | undefined): number | null => (typeof cell === "number" && Number.isFinite(cell) ? cell : null);

function purchasesOf(inputs: InputValues): RowValue[] {
  const typed = { ...defaultsFor(schema), ...inputs };
  return Array.isArray(typed.purchases) ? (typed.purchases as RowValue[]) : [];
}

function extraBuyFor(typed: InputValues, shares: number, spent: number, currentPrice: number | null): ExtraBuy | null {
  const extraShares = asNumber(typed.extraShares as number | null);
  if (extraShares === null || extraShares <= 0) return null;
  const price = asNumber(typed.extraPrice as number | null) ?? currentPrice;
  if (price === null) return null;
  const newShares = shares + extraShares;
  const newSpent = spent + extraShares * price;
  return { shares: extraShares, price, newShares, newSpent, newAverage: newSpent / newShares, worth: currentPrice === null ? null : newShares * currentPrice };
}

/** The arithmetic of the page: which purchases count, the average, the value and the optional "buy more". */
export function analyse(inputs: InputValues): Analysis {
  const typed = { ...defaultsFor(schema), ...inputs };
  let shares = 0;
  let spent = 0;
  const leftOut: number[] = [];
  purchasesOf(inputs).forEach((row, index) => {
    const rowShares = asNumber(row.shares);
    const rowPrice = asNumber(row.price);
    if (rowShares !== null && rowShares > 0 && rowPrice !== null) {
      shares += rowShares;
      spent += rowShares * rowPrice;
    } else if (rowShares !== null || rowPrice !== null) {
      leftOut.push(index + 1);
    }
  });
  const currentPrice = asNumber(typed.currentPrice as number | null);
  const value = currentPrice === null ? spent : shares * currentPrice;
  return { shares, spent, average: shares > 0 ? spent / shares : 0, leftOut, currentPrice, value, profit: value - spent, extra: extraBuyFor(typed, shares, spent, currentPrice) };
}

/** The one-sentence answer. */
export function headlineFor(inputs: InputValues): string {
  const a = analyse(inputs);
  const base = `Your average price is ${priceText(a.average)} a share`;
  return a.extra ? `${base}, and ${priceText(a.extra.newAverage)} after buying ${sharesText(a.extra.shares)} more.` : `${base}.`;
}

function listOf(numbers: number[]): string {
  if (numbers.length === 1) return String(numbers[0]);
  return `${numbers.slice(0, -1).join(", ")} and ${numbers[numbers.length - 1]}`;
}

function leftOutWarning(leftOut: number[]): string[] {
  if (leftOut.length === 0) return [];
  if (leftOut.length === 1) return [`Buy ${leftOut[0]} is left out: it needs shares above 0 and a price.`];
  return [`Buys ${listOf(leftOut)} are left out: each needs shares above 0 and a price.`];
}

function problemsWith(inputs: InputValues, a: Analysis): InputError[] {
  const typed = { ...defaultsFor(schema), ...inputs };
  const problems: InputError[] = [];
  if (!(a.shares > 0)) problems.push({ key: "purchases", message: NO_PURCHASE_MESSAGE });
  const extraShares = asNumber(typed.extraShares as number | null);
  if (extraShares !== null && extraShares > 0 && asNumber(typed.extraPrice as number | null) === null && a.currentPrice === null) problems.push({ key: "extraPrice", message: EXTRA_PRICE_MESSAGE });
  return problems;
}

/** Exact yearly rate of one amount in and one amount out, in percent, capped; −100 for a total loss; 0 when nothing was spent. */
function exactXirrPct(spent: number, received: number, startDate: string, endDate: string): number {
  if (!(spent > 0)) return 0;
  if (received <= 0) return -100;
  const days = (Date.parse(endDate) - Date.parse(startDate)) / MS_PER_DAY;
  return Math.min((Math.pow(received / spent, DAYS_PER_YEAR / days) - 1) * 100, MAX_SHOWN_RATE_PCT);
}

const longTermEquityTax = (value: number, spent: number): number => Math.max(0, value - spent - EQUITY_EXEMPT) * EQUITY_LTCG_PCT / 100;

function breakdownFor(a: Analysis): BreakdownItem[] {
  const hasPrice = a.currentPrice !== null;
  const items: BreakdownItem[] = [
    { key: "avgPrice", label: "Average price", value: priceText(a.average), format: "text" as const },
    { key: "totalShares", label: "Shares you hold", value: sharesText(a.shares), format: "text" as const },
    { key: "spent", label: "Money spent", value: a.spent, format: "inr" as const },
    { key: "value", label: "Value at the current price", value: hasPrice ? a.value : "not known", format: hasPrice ? ("inr" as const) : ("text" as const) },
    { key: "profit", label: "Profit or loss", value: hasPrice ? profitText(a.profit, a.spent) : "n/a (no current price)", format: "text" as const },
  ];
  if (a.extra) {
    const e = a.extra;
    items.push(
      { key: "avgAfterMore", label: "Average after buying more", value: priceText(e.newAverage), format: "text" as const },
      { key: "extraShares", label: "Extra shares", value: e.shares, format: "number" as const },
      { key: "extraPriceUsed", label: "Extra price used", value: e.price, format: "number" as const },
      { key: "afterMoreShares", label: "Shares after buying more", value: e.newShares, format: "number" as const },
      { key: "afterMoreSpent", label: "Money spent after buying more", value: e.newSpent, format: "number" as const },
    );
    if (e.worth !== null) items.push({ key: "afterMoreWorth", label: "Worth after buying more", value: e.worth, format: "number" as const });
  }
  items.push({
    key: "note", label: "How Compare reads this", format: "text" as const,
    value: "All your buys are counted as made on the start date and the shares are valued at the current price you typed, so the return is the gain over the comparison period. Charges are not deducted.",
  });
  return items;
}

function compute(inputs: InputValues, globals: GlobalAssumptions): StandardResult {
  const a = analyse(inputs);
  const problems = problemsWith(inputs, a);
  if (problems.length > 0) throw new InputValidationError("stock-average", problems);
  const horizon = globals.horizonMonths;
  const tax = longTermEquityTax(a.value, a.spent);
  const flows = (exit: number): Cashflow[] => [
    ...(a.spent > 0 ? [cashflowAt(globals, 0, -a.spent, "Your buys")] : []),
    cashflowAt(globals, horizon, exit, "Value at the current price", "exit"),
  ];
  const warnings = [...leftOutWarning(a.leftOut), ...(a.currentPrice === null ? [NO_PRICE_WARNING] : [])];
  const result = buildStandardResult({
    calculatorId: "stock-average",
    globals,
    cashflows: flows(a.value),
    afterTaxCashflows: flows(a.value - tax),
    timeline: Array.from({ length: horizon + 1 }, (_, m) => timelinePoint(globals, m, a.value)),
    liquidityDays: 1,
    risk: "high",
    warnings,
    breakdown: breakdownFor(a),
  });
  const endDate = addMonthsIso(globals.startDate, horizon);
  result.summary.xirrPct = exactXirrPct(a.spent, a.value, globals.startDate, endDate);
  result.afterTax.summary.xirrPct = exactXirrPct(a.spent, a.value - tax, globals.startDate, endDate);
  return result;
}

export default defineCalculator({
  manifest: {
    id: "stock-average", name: "Stock Average Price", category: "Investing", version: "1.0.0", icon: "📊", securitiesExposure: true,
    blurb: "What is my average buy price across all purchases?", defaultHorizonYears: 1,
  },
  schema,
  compute,
});
