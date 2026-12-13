import type { InputSchema, InputValues } from "../core/types";

export type PayMode = "loan" | "instalments" | "cash";
export type RentStart = "booking" | "possession";

/** Typed view of the validated inputs. The schema below is the only place keys are declared. */
export interface ApartmentParams {
  price: number;
  possessionMonths: number;
  delayMonths: number;
  maintenance: number;
  payMode: PayMode;
  loanAmount: number;
  loanRatePct: number;
  loanTenureYears: number;
  rentGuaranteed: boolean;
  rent: number;
  rentStart: RentStart;
  guaranteeYears: number;
  rentAfterPct: number;
  rentGrowthPct: number;
  exitPrice: number;
  takeHome: number;
}

export const apartmentSchema: InputSchema = [
  { key: "price", label: "Total price of the flat", type: "amount", unit: "INR", default: 5_600_000, min: 100_000, max: 1_000_000_000, help: "Everything you pay for the flat, including GST, stamp duty, registration and parking." },
  { key: "possessionMonths", label: "Possession after", type: "duration", unit: "months", default: 36, min: 1, max: 120 },
  { key: "maintenance", label: "Monthly maintenance", type: "amount", unit: "INR", default: 3_000, min: 0, max: 1_000_000, help: "Paid from possession. Include property tax. Grows with the workspace inflation rate." },
  {
    key: "payMode", label: "How you pay", type: "select", default: "loan",
    options: [{ value: "loan", label: "Loan" }, { value: "instalments", label: "Builder instalments" }, { value: "cash", label: "All cash at booking" }],
  },
  { key: "loanAmount", label: "Loan amount", type: "amount", unit: "INR", default: 4_000_000, min: 0, max: 1_000_000_000, help: "From your bank's sanction letter. The bank pays the builder in step with construction; you pay interest only on what has been paid out.", showWhen: { key: "payMode", equals: "loan" } },
  { key: "loanRatePct", label: "Loan interest rate", type: "percent", unit: "% p.a.", default: 8.75, min: 0, max: 25, showWhen: { key: "payMode", equals: "loan" } },
  { key: "loanTenureYears", label: "Loan tenure after possession", type: "duration", unit: "years", default: 20, min: 1, max: 30, showWhen: { key: "payMode", equals: "loan" } },
  { key: "rentGuaranteed", label: "Builder guarantees the rent", type: "toggle", default: false, help: "Tick only if it is in your registered agreement. Not assumed." },
  { key: "rent", label: "Rent per month", type: "amount", unit: "INR", default: 20_000, min: 0, max: 10_000_000, help: "The monthly rent you expect, guaranteed or not. Without a guarantee it starts after possession." },
  {
    key: "rentStart", label: "Rent starts", type: "select", default: "booking",
    options: [{ value: "booking", label: "From booking" }, { value: "possession", label: "After possession" }],
    help: "When the builder starts paying the guaranteed rent.", showWhen: { key: "rentGuaranteed", equals: true },
  },
  { key: "guaranteeYears", label: "Guarantee lasts", type: "duration", unit: "years", default: 15, min: 1, max: 30, help: "Counted from booking.", showWhen: { key: "rentGuaranteed", equals: true } },
  { key: "rentGrowthPct", label: "Rent increase per year", type: "percent", unit: "%", default: 0, min: 0, max: 20 },
  { key: "exitPrice", label: "Exit price", type: "amount", unit: "INR", default: 9_000_000, min: 0, max: 2_000_000_000, help: "What you get for the flat at the end of the horizon, whether you sell it or the builder buys it back." },
  { key: "takeHome", label: "Your monthly take-home pay (optional)", type: "amount", unit: "INR", default: 0, min: 0, max: 1_000_000_000, help: "After your other EMIs. Only used to show the EMI as a share of your pay. Leave 0 to skip.", advanced: true },
  { key: "delayMonths", label: "Possession delay", type: "duration", unit: "months", default: 0, min: 0, max: 120, hidden: true },
  { key: "rentAfterPct", label: "Rent after the guarantee, % of rent", type: "percent", unit: "%", default: 100, min: 0, max: 100, hidden: true },
];

export function toParams(v: InputValues): ApartmentParams {
  return v as unknown as ApartmentParams;
}
