import type { InputSchema, InputValues } from "../core/types";

export type PayMode = "loan" | "instalments" | "cash";
export type RentPayout = "cash" | "after" | "adjust";
export type ExitMode = "sell" | "buyback";

/** Typed view of the validated inputs. The schema below is the only place keys are declared. */
export interface ApartmentParams {
  price: number;
  gstPct: number;
  stampPct: number;
  possessionMonths: number;
  delayMonths: number;
  maintenance: number;
  payMode: PayMode;
  downPct: number;
  loanRatePct: number;
  loanTenureYears: number;
  rentGuaranteed: boolean;
  guaranteedRent: number;
  guaranteeYears: number;
  rentPayout: RentPayout;
  builderStopMonth: number;
  marketRent: number;
  emptyMonths: number;
  rentGrowthPct: number;
  priceGrowthPct: number;
  sellingCostPct: number;
  exitMode: ExitMode;
  buyBackMonth: number;
  buyBackPrice: number;
  monthlyIncome: number;
  otherEmis: number;
}

export const apartmentSchema: InputSchema = [
  { key: "price", label: "Base price", type: "amount", unit: "INR", default: 5_000_000, min: 100_000, max: 1_000_000_000, help: "Agreement price of the flat, before GST, stamp duty and registration." },
  { key: "gstPct", label: "GST", type: "percent", unit: "%", default: 5, min: 0, max: 28, help: "On an under-construction flat there is no input credit. Parking, legal and similar costs are assumed to be inside the price." },
  { key: "stampPct", label: "Stamp duty and registration", type: "percent", unit: "%", default: 7, min: 0, max: 15 },
  { key: "possessionMonths", label: "Possession after", type: "duration", unit: "months", default: 36, min: 1, max: 120 },
  { key: "delayMonths", label: "Possession delay", type: "duration", unit: "months", default: 0, min: 0, max: 120, help: "Risk: later than promised." },
  { key: "maintenance", label: "Monthly maintenance", type: "amount", unit: "INR", default: 3_000, min: 0, max: 1_000_000, help: "Paid from possession and grows with the workspace inflation rate." },
  {
    key: "payMode", label: "How you pay", type: "select", default: "loan",
    options: [{ value: "loan", label: "Loan" }, { value: "instalments", label: "Builder instalments" }, { value: "cash", label: "All cash at booking" }],
  },
  { key: "downPct", label: "Down payment", type: "percent", unit: "%", default: 20, min: 5, max: 100, help: "Loan only. The bank pays the builder in step with construction; you pay interest only on what has been paid out." },
  { key: "loanRatePct", label: "Loan interest rate", type: "percent", unit: "% p.a.", default: 8.75, min: 0, max: 25, help: "Loan only." },
  { key: "loanTenureYears", label: "Loan tenure after possession", type: "duration", unit: "years", default: 20, min: 1, max: 30, help: "Loan only." },
  { key: "rentGuaranteed", label: "Builder guarantees the rent", type: "toggle", default: false, help: "Tick only if it is in your registered agreement. Not assumed." },
  { key: "guaranteedRent", label: "Guaranteed rent per month", type: "amount", unit: "INR", default: 20_000, min: 0, max: 10_000_000, help: "Used only when the guarantee is ticked." },
  { key: "guaranteeYears", label: "Guarantee lasts", type: "duration", unit: "years", default: 15, min: 1, max: 30, help: "Counted from booking. Used only when the guarantee is ticked." },
  {
    key: "rentPayout", label: "When the guaranteed rent is paid", type: "select", default: "cash",
    options: [{ value: "cash", label: "To me every month from month 1" }, { value: "after", label: "Starts after possession" }, { value: "adjust", label: "Adjusted against my instalments (instalments only)" }],
    help: "Used only when the guarantee is ticked.",
  },
  { key: "builderStopMonth", label: "Builder stops paying from month", type: "duration", unit: "months", default: 0, min: 0, max: 360, help: "0 = never. Use it to test the risk. Only with the guarantee ticked." },
  { key: "marketRent", label: "Market rent per month", type: "amount", unit: "INR", default: 20_000, min: 0, max: 10_000_000, help: "Rent you expect once the flat is ready, when you find the tenant (no guarantee, guarantee over, or builder stopped)." },
  { key: "emptyMonths", label: "Months empty per year", type: "duration", unit: "months", default: 1, min: 0, max: 12, help: "Between tenants. Not applied to guaranteed rent." },
  { key: "rentGrowthPct", label: "Rent increase per year", type: "percent", unit: "%", default: 0, min: 0, max: 20 },
  { key: "priceGrowthPct", label: "Price growth per year", type: "percent", unit: "% p.a.", default: 5, min: -10, max: 30, help: "Applied to the amount paid so far while the flat is being built." },
  { key: "sellingCostPct", label: "Selling cost", type: "percent", unit: "%", default: 1, min: 0, max: 10 },
  {
    key: "exitMode", label: "Exit", type: "select", default: "sell",
    options: [{ value: "sell", label: "Sell at the end of the horizon" }, { value: "buyback", label: "Builder buys it back" }],
  },
  { key: "buyBackMonth", label: "Buy-back month", type: "duration", unit: "months", default: 120, min: 1, max: 360, help: "Used only with the buy-back exit." },
  { key: "buyBackPrice", label: "Buy-back price", type: "amount", unit: "INR", default: 5_000_000, min: 0, max: 2_000_000_000, help: "Used only with the buy-back exit." },
  { key: "monthlyIncome", label: "Your monthly income (optional)", type: "amount", unit: "INR", default: 0, min: 0, max: 1_000_000_000, help: "Only used for the affordability check. Leave 0 to skip it.", advanced: true },
  { key: "otherEmis", label: "Other EMIs you pay now", type: "amount", unit: "INR", default: 0, min: 0, max: 1_000_000_000, help: "Counted in the affordability check.", advanced: true },
];

export function toParams(v: InputValues): ApartmentParams {
  return v as unknown as ApartmentParams;
}
